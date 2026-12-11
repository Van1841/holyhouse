/** Every tunable number in the game lives here. */
export const CONFIG = {
  player: {
    radius: 0.34,
    eyeHeight: 1.62,
    walkSpeed: 2.5,
    runSpeed: 4.1,
    accel: 14,
    mouseSensitivity: 0.0022,
    touchSensitivity: 0.0052,
    breathSeconds: 6, // how long the player can hold their breath
    suffocate: 3.5, // seconds past empty before you pass out for good
    breathRecover: 0.45, // stamina seconds regained per second
    interactDistance: 2.5,
  },
  flashlight: {
    drainPerSecond: 0.36, // percent (100% lasts ~4.5 min)
    flickerBelow: 20,
    intensity: 95,
    distance: 24,
    angle: 0.52,
    batteryPickup: 45,
  },
  candle: {
    meltPerSecond: 0.24, // percent of wax (100% lasts ~7 min)
    intensity: 5.5,
    distance: 7.5,
    waxPickup: 35,
  },
  power: {
    outageEvery: [30, 70],
    outageLasts: [10, 25],
    flickerWarning: 2.2,
  },
  ghost: {
    patrolSpeed: 1.75,
    investigateSpeed: 2.7,
    sightRange: 10,
    litSightRange: 14,
    hearWalk: 5,
    hearRun: 11,
    catchDistance: 0.95,
    keyAggression: 0.04,
    blackoutAggression: 0.08,
    blindAggression: 0.1,
    firstSpawnMinDistance: 11,
  },
  scares: {
    bigCooldown: 22,
    ambientEvery: [11, 24],
    intensity: {
      low: { cooldown: 1.6, volume: 0.6, shake: 0.5, flash: 0.55 },
      normal: { cooldown: 1.0, volume: 1.0, shake: 1.0, flash: 1.0 },
      extreme: { cooldown: 0.62, volume: 1.2, shake: 1.55, flash: 1.0 },
    },
  },
  doll: { moveEvery: [2.5, 6], hearRange: 9 },
  loop: { target: 4, forwardAt: 20, backAt: -7, anomalyAt: 12, anomalyChance: 0.58 },
  weather: { lightningEvery: [9, 24] },
  score: { key: 1000, timeBudget: 900, perSecondLeft: 3, perBattery: 6, perWax: 6, anomaly: 150, scare: 60, escape: 2500 },
  runner: { speed: 7.5, maxSpeed: 15, accel: 0.12, burnPerSecond: 3.2, waxPickup: 14, hitCost: 22 },
};

/**
 * The three nights. `boarded` lists doorways nailed shut with planks, which makes
 * the house smaller. Player walks at 2.5 m/s and runs at 4.1.
 */
export const LEVELS = {
  basic: {
    label: 'Basic', tag: 'A small night. Half the house is boarded up.',
    keys: 2, shut: 0, bullets: 2, needPower: false, loop: false, boarded: ['kids', 'master', 'dining', 'loopdoor'],
    chaseSpeed: 3.0, noticeTime: 1.7, chaseTime: 8, encounter: 90, wakeAfter: 150, drain: 0.7,
  },
  medium: {
    label: 'Medium', tag: 'Three keys, the cellar, and failing power.',
    keys: 3, shut: 1, bullets: 3, needPower: true, loop: false, boarded: ['master', 'loopdoor'],
    chaseSpeed: 3.4, noticeTime: 1.3, chaseTime: 11, encounter: 70, wakeAfter: 100, drain: 1,
  },
  advanced: {
    label: 'Advanced', tag: 'Every room is open. She is faster than your fear.',
    keys: 3, shut: 3, bullets: 5, needPower: true, loop: true, boarded: [],
    chaseSpeed: 3.75, noticeTime: 1.0, chaseTime: 15, encounter: 50, wakeAfter: 65, drain: 1.35,
  },
};

export const QUALITY = {
  high: { label: 'High', pixelRatio: 1.0, shadows: true, shadowSize: 1024, bloom: 0.62, lights: 6, particles: 1.0, mirror: 512 },
  medium: { label: 'Medium', pixelRatio: 0.85, shadows: true, shadowSize: 512, bloom: 0.42, lights: 4, particles: 0.6, mirror: 256 },
  low: { label: 'Low', pixelRatio: 0.7, shadows: false, shadowSize: 256, bloom: 0, lights: 3, particles: 0.35, mirror: 0 },
};
