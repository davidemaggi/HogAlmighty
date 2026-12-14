/**
 * Engine-agnostic physics facade. Positions/velocities are in pixels (y down),
 * masses in kg and impulses in N·s (SI), so damage maths is independent of the pixel scale.
 */
export type BodyHandle = number;

export type ShapeDesc =
  | { type: 'box'; width: number; height: number }
  | { type: 'circle'; radius: number }
  /** Vertical capsule: total width × total height. */
  | { type: 'capsule'; width: number; height: number }
  /** Convex polygon, local coordinates in px, max 8 points. */
  | { type: 'polygon'; points: ReadonlyArray<{ x: number; y: number }> };

export interface BodyDesc {
  kind: 'static' | 'dynamic';
  x: number;
  y: number;
  angle?: number;
  shape: ShapeDesc;
  density?: number;
  friction?: number;
  restitution?: number;
  /** Entity id reported in hit events (0 = world/terrain). */
  userData: number;
  bullet?: boolean;
  gravityScale?: number;
  /** Report impacts involving this body. */
  hitEvents?: boolean;
  angularDamping?: number;
  linearDamping?: number;
}

export interface BodyState {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  angularVelocity: number;
  awake: boolean;
}

export interface HitEvent {
  /** userData of the two bodies involved. */
  a: number;
  b: number;
  /** Closing speed along the contact normal, in m/s. */
  approachSpeed: number;
  x: number;
  y: number;
}

export interface PhysicsWorld {
  readonly pixelsPerMeter: number;
  createBody(desc: BodyDesc): BodyHandle;
  destroyBody(handle: BodyHandle): void;
  hasBody(handle: BodyHandle): boolean;
  getState(handle: BodyHandle, out?: BodyState): BodyState;
  /** kg; 0 for static bodies. */
  getMass(handle: BodyHandle): number;
  setVelocity(handle: BodyHandle, vx: number, vy: number): void;
  /** Impulse in N·s applied at the centre of mass. */
  applyImpulse(handle: BodyHandle, ix: number, iy: number): void;
  setGravity(gx: number, gy: number): void;
  /** Radial impulse; `impulsePerLength` in N·s per metre of exposed perimeter (Box2D semantics). */
  explode(x: number, y: number, radius: number, impulsePerLength: number): void;
  step(dt: number, subSteps: number): void;
  /** Impacts recorded during the last step. */
  hitEvents(): readonly HitEvent[];
  destroy(): void;
}
