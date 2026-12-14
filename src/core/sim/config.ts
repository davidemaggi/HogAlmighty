/** Tunable rules shared by the simulation, trajectory preview and validator. */
export interface SimConfig {
  /** Fixed simulation step, seconds. */
  dt: number;
  subSteps: number;
  pixelsPerMeter: number;
  /** px/s² (y down). */
  gravity: { x: number; y: number };
  /** Max drag distance from the slingshot anchor, px. */
  maxPull: number;
  /** Drags shorter than this cancel the shot, px. */
  minPull: number;
  /** Launch speed at full pull, px/s. */
  maxLaunchSpeed: number;
  /** Seconds at level start during which impacts deal no damage (structures settle). */
  settleGrace: number;
  /** After a blow, a block ignores further contacts for this long (one crash = one blow). */
  blowCooldown: number;
  /** Explosion damage that equals one blow on a block. */
  explosionDamagePerBlow: number;
  /** A turn ends once every body is slower than these for `restTime` seconds… */
  restLinearSpeed: number;
  restAngularSpeed: number;
  restTime: number;
  /** …or after this many seconds in flight, whichever first. */
  maxTurnTime: number;
  /** Seconds after a launch before the next pig can be launched, even if things are still moving. */
  reloadTime: number;
  /** Once every enemy is down, the level ends after this many seconds even if debris is still moving. */
  winSettleTime: number;
  /** Bonus per unused pig on victory. */
  unusedPigBonus: number;
  /** Below the bounds by this margin, bodies are considered lost. */
  outOfBoundsMargin: number;
}

export const DEFAULT_SIM_CONFIG: Readonly<SimConfig> = {
  dt: 1 / 60,
  subSteps: 4,
  pixelsPerMeter: 50,
  gravity: { x: 0, y: 500 },
  maxPull: 140,
  minPull: 20,
  maxLaunchSpeed: 1250,
  settleGrace: 1,
  blowCooldown: 0.15,
  explosionDamagePerBlow: 25,
  restLinearSpeed: 12,
  restAngularSpeed: 0.2,
  restTime: 0.75,
  maxTurnTime: 14,
  reloadTime: 0.8,
  winSettleTime: 1.5,
  unusedPigBonus: 10_000,
  outOfBoundsMargin: 200,
};
