import { THRESHOLDS, SENSOR_RANGE } from './constants.js';

/** Klasifikasi pembacaan jarak ultrasonik → status slot. */
export function classifyDistance(cm, kind = 'car', fault = false) {
  if (fault || cm == null || Number.isNaN(cm)) return 'FAULT';
  if (cm < SENSOR_RANGE.min || cm > SENSOR_RANGE.max) return 'FAULT';
  const t = THRESHOLDS[kind] || THRESHOLDS.car;
  if (cm > t.partial) return 'EMPTY';
  if (cm > t.ideal) return 'PARTIAL';
  if (cm >= t.caution) return 'OCCUPIED';
  if (cm >= t.tooClose) return 'CAUTION';
  return 'TOO_CLOSE';
}

export const OCCUPIED_STATES = new Set(['PARTIAL', 'OCCUPIED', 'CAUTION', 'TOO_CLOSE']);

export function isOccupiedStatus(status) {
  return OCCUPIED_STATES.has(status);
}

/** Jarak "parkir rapi" acak untuk simulasi kedatangan. */
export function randomParkedDistance(kind = 'car') {
  return kind === 'moto' ? Math.round(30 + Math.random() * 50) : Math.round(45 + Math.random() * 70);
}

export function emptyDistance(kind = 'car') {
  return kind === 'moto' ? 210 : 260;
}
