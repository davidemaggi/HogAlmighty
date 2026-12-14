import Box2DFactory from 'box2d3-wasm/compat';
import type { Box2DModule } from 'box2d3-wasm';
import { createLogger } from '../util/logger';
import type { BodyDesc, BodyHandle, BodyState, HitEvent, PhysicsWorld, ShapeDesc } from './types';

type B2 = Box2DModule;
type BodyId = ReturnType<B2['b2CreateBody']>;

const log = createLogger('physics');

let modulePromise: Promise<B2> | null = null;

/**
 * Load the Box2D wasm module once. We always use the `compat` build (no threads/SIMD):
 * same code path in browser and Node, and no cross-origin-isolation requirements.
 */
export function loadBox2D(): Promise<B2> {
  modulePromise ??= (Box2DFactory() as Promise<B2>).catch((err: unknown) => {
    modulePromise = null;
    log.error('Failed to load Box2D wasm', err);
    throw err;
  });
  return modulePromise;
}

export interface Box2DWorldOptions {
  pixelsPerMeter?: number;
  /** px/s² */
  gravity?: { x: number; y: number };
  /** m/s; impacts slower than this produce no hit event. */
  hitEventThreshold?: number;
}

export class Box2DWorld implements PhysicsWorld {
  readonly pixelsPerMeter: number;
  private readonly worldId: ReturnType<B2['b2CreateWorld']>;
  private readonly bodies = new Map<BodyHandle, BodyId>();
  private nextHandle = 1;
  private readonly hits: HitEvent[] = [];
  private readonly scratch: number;
  private heapPages = -1;
  private f64: Float64Array = new Float64Array(0);
  private destroyed = false;

  constructor(
    private readonly b2: B2,
    opts: Box2DWorldOptions = {},
  ) {
    this.pixelsPerMeter = opts.pixelsPerMeter ?? 50;
    const def = b2.b2DefaultWorldDef();
    const g = opts.gravity ?? { x: 0, y: 500 };
    def.gravity.Set(g.x / this.pixelsPerMeter, g.y / this.pixelsPerMeter);
    def.hitEventThreshold = opts.hitEventThreshold ?? 0.5;
    def.workerCount = 1;
    this.worldId = b2.b2CreateWorld(def);
    def.delete();
    this.scratch = b2.b2Scratch_GetPointer();
  }

  private toM(px: number): number {
    return px / this.pixelsPerMeter;
  }

  private bodyId(handle: BodyHandle): BodyId {
    const id = this.bodies.get(handle);
    if (!id) throw new Error(`Unknown physics body handle ${handle}`);
    return id;
  }

  private heap(): Float64Array {
    const pages = this.b2.b2Heap_GetPageCount();
    if (pages !== this.heapPages) {
      this.heapPages = pages;
      this.b2.b2Heap_RefreshViews();
      this.f64 = new Float64Array(this.b2.HEAPU8.buffer);
    }
    return this.f64;
  }

  createBody(desc: BodyDesc): BodyHandle {
    const b2 = this.b2;
    const bd = b2.b2DefaultBodyDef();
    bd.type = desc.kind === 'static' ? b2.b2BodyType.b2_staticBody : b2.b2BodyType.b2_dynamicBody;
    bd.position.Set(this.toM(desc.x), this.toM(desc.y));
    const angle = desc.angle ?? 0;
    bd.rotation.c = Math.cos(angle);
    bd.rotation.s = Math.sin(angle);
    bd.isBullet = desc.bullet ?? false;
    bd.gravityScale = desc.gravityScale ?? 1;
    bd.angularDamping = desc.angularDamping ?? 0.1;
    bd.linearDamping = desc.linearDamping ?? 0;
    bd.userData = desc.userData;
    const bodyId = b2.b2CreateBody(this.worldId, bd);
    bd.delete();

    const sd = b2.b2DefaultShapeDef();
    sd.density = desc.density ?? 1;
    sd.material.friction = desc.friction ?? 0.6;
    sd.material.restitution = desc.restitution ?? 0;
    sd.enableHitEvents = desc.hitEvents ?? true;
    sd.userData = desc.userData;
    try {
      this.attachShape(bodyId, sd, desc.shape);
    } catch (err) {
      b2.b2DestroyBody(bodyId);
      throw err;
    } finally {
      sd.delete();
    }

    const handle = this.nextHandle++;
    this.bodies.set(handle, bodyId);
    return handle;
  }

  private attachShape(bodyId: BodyId, sd: ReturnType<B2['b2DefaultShapeDef']>, shape: ShapeDesc): void {
    const b2 = this.b2;
    switch (shape.type) {
      case 'box': {
        const poly = b2.b2MakeBox(this.toM(shape.width / 2), this.toM(shape.height / 2));
        b2.b2CreatePolygonShape(bodyId, sd, poly);
        poly.delete();
        return;
      }
      case 'circle': {
        const c = new b2.b2Circle();
        c.center.Set(0, 0);
        c.radius = this.toM(shape.radius);
        b2.b2CreateCircleShape(bodyId, sd, c);
        c.delete();
        return;
      }
      case 'capsule': {
        const r = this.toM(Math.min(shape.width, shape.height) / 2);
        const half = Math.max(0.001, this.toM(shape.height / 2) - r);
        const cap = new b2.b2Capsule();
        cap.center1.Set(0, -half);
        cap.center2.Set(0, half);
        cap.radius = r;
        b2.b2CreateCapsuleShape(bodyId, sd, cap);
        cap.delete();
        return;
      }
      case 'polygon': {
        const pts = shape.points.map((p) => ({ x: this.toM(p.x), y: this.toM(p.y) }));
        const hull = b2.b2ComputeHull(pts);
        if (hull.count < 3 || !b2.b2ValidateHull(hull)) {
          hull.delete();
          throw new Error('Invalid convex polygon for physics body');
        }
        const poly = b2.b2MakePolygon(hull, 0);
        b2.b2CreatePolygonShape(bodyId, sd, poly);
        poly.delete();
        hull.delete();
        return;
      }
    }
  }

  destroyBody(handle: BodyHandle): void {
    const id = this.bodies.get(handle);
    if (!id) return;
    this.bodies.delete(handle);
    if (this.b2.b2Body_IsValid(id)) this.b2.b2DestroyBody(id);
  }

  hasBody(handle: BodyHandle): boolean {
    return this.bodies.has(handle);
  }

  getState(handle: BodyHandle, out: BodyState = blankState()): BodyState {
    this.b2.b2Body_GetStateInto(this.bodyId(handle), this.scratch);
    const h = this.heap();
    const k = this.scratch >> 3;
    const ppm = this.pixelsPerMeter;
    out.x = h[k]! * ppm;
    out.y = h[k + 1]! * ppm;
    out.angle = Math.atan2(h[k + 3]!, h[k + 2]!);
    out.vx = h[k + 4]! * ppm;
    out.vy = h[k + 5]! * ppm;
    out.angularVelocity = h[k + 6]!;
    out.awake = h[k + 7]! !== 0;
    return out;
  }

  getMass(handle: BodyHandle): number {
    return this.b2.b2Body_GetMass(this.bodyId(handle));
  }

  setVelocity(handle: BodyHandle, vx: number, vy: number): void {
    this.b2.b2Body_SetLinearVelocityXY(this.bodyId(handle), this.toM(vx), this.toM(vy));
  }

  applyImpulse(handle: BodyHandle, ix: number, iy: number): void {
    this.b2.b2Body_ApplyLinearImpulseToCenterXY(this.bodyId(handle), ix, iy, true);
  }

  setGravity(gx: number, gy: number): void {
    this.b2.b2World_SetGravityXY(this.worldId, this.toM(gx), this.toM(gy));
  }

  explode(x: number, y: number, radius: number, impulsePerLength: number): void {
    const def = this.b2.b2DefaultExplosionDef();
    def.position.Set(this.toM(x), this.toM(y));
    def.radius = this.toM(radius);
    def.falloff = this.toM(radius) * 0.5;
    def.impulsePerLength = impulsePerLength;
    this.b2.b2World_Explode(this.worldId, def);
    def.delete();
  }

  step(dt: number, subSteps: number): void {
    if (this.destroyed) throw new Error('step() on destroyed physics world');
    this.b2.b2World_Step(this.worldId, dt, subSteps);
    this.collectHits();
  }

  private collectHits(): void {
    this.hits.length = 0;
    const b2 = this.b2;
    const events = b2.b2World_GetContactEvents(this.worldId);
    try {
      for (let i = 0; i < events.hitCount; i++) {
        const e = events.GetHitEvent(i);
        try {
          const a = b2.b2Shape_IsValid(e.shapeIdA) ? b2.b2Shape_GetUserData(e.shapeIdA) : 0;
          const b = b2.b2Shape_IsValid(e.shapeIdB) ? b2.b2Shape_GetUserData(e.shapeIdB) : 0;
          this.hits.push({
            a,
            b,
            approachSpeed: e.approachSpeed,
            x: e.point.x * this.pixelsPerMeter,
            y: e.point.y * this.pixelsPerMeter,
          });
        } finally {
          e.delete();
        }
      }
    } finally {
      events.delete();
    }
  }

  hitEvents(): readonly HitEvent[] {
    return this.hits;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.bodies.clear();
    this.b2.b2DestroyWorld(this.worldId);
  }
}

export function blankState(): BodyState {
  return { x: 0, y: 0, angle: 0, vx: 0, vy: 0, angularVelocity: 0, awake: false };
}

export async function createBox2DWorld(opts?: Box2DWorldOptions): Promise<Box2DWorld> {
  return new Box2DWorld(await loadBox2D(), opts);
}
