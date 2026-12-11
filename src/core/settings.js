import { QUALITY } from '../config.js';

const KEY = 'midnight-manor-v1';
const DEFAULTS = {
  quality: 'auto',
  intensity: 'normal',
  level: 'medium',
  playerName: '',
  reduceFlash: false,
  volume: 0.9,
  sensitivity: 1,
  warned: false,
  highScores: [],
  runnerBest: 0,
  recentSpots: [],
  lastGhost: '',
  lastLoop: false,
  touchStick: true,
  touchUse: true,
  touchTorch: true,
  touchShoot: true,
  touchBreath: true,
  touchAlpha: 1,
};

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings = load();

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* private mode: keep playing without saving */
  }
}

export function detectQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  if (!isTouchDevice()) return cores >= 4 ? 'high' : 'medium';
  if (cores >= 8 && mem >= 6) return 'medium';
  return 'low';
}

/** The active quality tier. `autoTier` may be lowered at runtime if frames drop. */
let autoTier = detectQuality();
export const tierName = () => (settings.quality === 'auto' ? autoTier : settings.quality);
export const quality = () => QUALITY[tierName()];
export function lowerAutoTier() {
  if (settings.quality !== 'auto') return false;
  if (autoTier === 'high') autoTier = 'medium';
  else if (autoTier === 'medium') autoTier = 'low';
  else return false;
  return true;
}

export function addHighScore(score, won) {
  settings.highScores.push({ score, won, date: new Date().toISOString().slice(0, 10) });
  settings.highScores.sort((a, b) => b.score - a.score);
  settings.highScores.length = Math.min(settings.highScores.length, 5);
  saveSettings();
}
