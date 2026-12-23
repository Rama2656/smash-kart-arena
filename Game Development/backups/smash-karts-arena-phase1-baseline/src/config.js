export const ARENA_HALF_SIZE = 74;
export const PLATFORM_HALF_SIZE = 13;
export const PLATFORM_HEIGHT = 3.2;

export const MATCH_DURATION_SECONDS = 180; // 3-minute match
export const RESPAWN_DELAY_SECONDS = 1.6;
export const INVULN_DURATION_SECONDS = 2.0;

export const KART_CONFIG = {
  radius: 1.65,
  maxHealth: 100,
  accel: 46,
  reverseAccel: 28,
  maxSpeed: 34,
  maxReverseSpeed: 15,
  boostSpeedBonus: 16,
  groundDrag: 2.4,
  airDrag: 0.35,
  gravity: 34,
  turnSpeed: 2.15,
  driftTurnMultiplier: 1.18,
  driftChargeRate: 0.95,
  driftChargeThreshold: 0.65,
  driftMiniBoostDuration: 1.2,
  boostPadDuration: 1.45,
};

export const WEAPON_TYPES = {
  HOMING_ROCKET: {
    id: 'HOMING_ROCKET',
    name: 'Homing Rocket',
    icon: '🚀',
    hint: 'Locks onto enemies ahead!',
    color: 0xff4d4d,
  },
  TRIPLE_MG: {
    id: 'TRIPLE_MG',
    name: 'Triple Machine Gun',
    icon: '🔫',
    hint: 'Rapid 3-round high-velocity burst!',
    color: 0xfacc15,
  },
  SPIKY_MINE: {
    id: 'SPIKY_MINE',
    name: 'Spiky Mine',
    icon: '💣',
    hint: 'Drops an armed proximity mine behind!',
    color: 0xc084fc,
  },
  SHIELD_BUBBLE: {
    id: 'SHIELD_BUBBLE',
    name: 'Shield Bubble',
    icon: '🛡️',
    hint: '6s invulnerability + ramming knockback!',
    color: 0x38bdf8,
  },
};

export const WEAPON_LIST = Object.values(WEAPON_TYPES);

export const BOT_ROSTER = [
  { id: 'bot-1', name: 'TurboRex', color: 0xef4444, hatColor: 0xfacc15, hatStyle: 'crown' },
  { id: 'bot-2', name: 'PixelFox', color: 0xf97316, hatColor: 0xffffff, hatStyle: 'ears' },
  { id: 'bot-3', name: 'BlazeBot', color: 0xa855f7, hatColor: 0x38bdf8, hatStyle: 'antenna' },
  { id: 'bot-4', name: 'NeonViper', color: 0x22c55e, hatColor: 0x0f172a, hatStyle: 'cap' },
  { id: 'bot-5', name: 'AstroAce', color: 0xec4899, hatColor: 0xfef08a, hatStyle: 'cone' },
];
