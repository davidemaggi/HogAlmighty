import type Phaser from 'phaser';
import {
  anchorOffset,
  blockTextureChain,
  characterTextureChain,
  pickTexture,
  type CharacterArt,
} from '../assets';
import type { BlockDef } from '../core/data/schemas';
import { blockVisual, characterVisual, type Entity } from '../core/sim/entities';
import { blockPlaceholder, characterPlaceholder } from './placeholders';
import { services } from './services';

const FALLBACK_ART: Omit<CharacterArt, 'id'> = {
  width: 48,
  height: 48,
  anchor: { x: 0.5, y: 0.5 },
  hint: { shape: 'circle', radius: 22 },
  states: [],
};

export function characterArt(id: string): CharacterArt {
  return services().manifest.characters.get(id) ?? { id, ...FALLBACK_ART };
}

/** Resolve (and if needed, draw) the texture for a character state. */
export function characterTexture(scene: Phaser.Scene, id: string, state: string): string {
  const chain = characterTextureChain(id, state);
  const key = pickTexture(chain, (k) => scene.textures.exists(k));
  return scene.textures.exists(key) ? key : characterPlaceholder(scene, key, characterArt(id), state);
}

export function blockTexture(scene: Phaser.Scene, def: BlockDef, state: string): string {
  const chain = blockTextureChain(def.id, state);
  const key = pickTexture(chain, (k) => scene.textures.exists(k));
  if (scene.textures.exists(key)) return key;
  return blockPlaceholder(scene, key, def, services().registry.materials.get(def.material), state);
}

/** Size an image and pin the art's anchor to the matching point of the (rotated) hitbox centred at x, y. */
export function placeCharacter(
  img: Phaser.GameObjects.Image,
  art: CharacterArt,
  x: number,
  y: number,
  angle = 0,
): void {
  const o = anchorOffset(art);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  img
    .setDisplaySize(art.width, art.height)
    .setOrigin(art.anchor.x, art.anchor.y)
    .setPosition(x + o.x * c - o.y * s, y + o.x * s + o.y * c)
    .setRotation(angle);
}

/** Keeps one sprite per live entity in sync with the simulation. */
export class EntityViews {
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();

  constructor(private readonly scene: Phaser.Scene) {}

  sync(entities: Iterable<Entity>): void {
    const seen = new Set<number>();
    for (const e of entities) {
      if (!e.alive && e.kind !== 'enemy') continue;
      seen.add(e.id);
      let sprite = this.sprites.get(e.id);
      const texture = this.textureOf(e);
      if (!sprite) {
        sprite = this.scene.add.image(e.x, e.y, texture).setDepth(e.kind === 'pig' ? 20 : 10);
        this.size(sprite, e);
        this.sprites.set(e.id, sprite);
      } else if (sprite.texture.key !== texture) {
        sprite.setTexture(texture);
        this.size(sprite, e);
      }
      if (e.kind === 'block') sprite.setPosition(e.x, e.y).setRotation(e.angle);
      else placeCharacter(sprite, characterArt(e.characterId), e.x, e.y, e.angle);
    }
    for (const [id, sprite] of this.sprites) {
      if (!seen.has(id)) {
        this.fadeOut(sprite);
        this.sprites.delete(id);
      }
    }
  }

  private textureOf(e: Entity): string {
    if (e.kind === 'block') return blockTexture(this.scene, e.def, blockVisual(e));
    return characterTexture(this.scene, e.characterId, characterVisual(e));
  }

  private size(sprite: Phaser.GameObjects.Image, e: Entity): void {
    if (e.kind === 'block') {
      sprite.setDisplaySize(e.def.widthPx, e.def.heightPx);
    } else {
      const art = characterArt(e.characterId);
      sprite.setDisplaySize(art.width, art.height).setOrigin(art.anchor.x, art.anchor.y);
    }
  }

  private fadeOut(sprite: Phaser.GameObjects.Image): void {
    this.scene.tweens.add({
      targets: sprite,
      alpha: 0,
      scale: sprite.scale * 0.6,
      duration: 260,
      onComplete: () => sprite.destroy(),
    });
  }

  destroy(): void {
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
  }
}
