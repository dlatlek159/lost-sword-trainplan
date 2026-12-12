import { characters } from '../data/characters.js?v=20261207-3';

export const TRANSCENDENCE_STORAGE_KEY = 'character-archive.transcendence.v1';
const validIds = new Set(characters.map(({ id }) => id));
const listeners = new Set();

function normalize(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([id, level]) =>
    validIds.has(id) && Number.isInteger(level) && level > 0 && level <= 6));
}

function restore() {
  try { return normalize(JSON.parse(localStorage.getItem(TRANSCENDENCE_STORAGE_KEY))); }
  catch { return {}; }
}

let levels = restore();

export function getTranscendenceLevel(characterId) {
  return Object.hasOwn(levels, characterId) ? levels[characterId] : 0;
}

export function getTranscendenceState() {
  return { ...levels };
}

function publish(characterId) {
  try { localStorage.setItem(TRANSCENDENCE_STORAGE_KEY, JSON.stringify(levels)); }
  catch { /* 저장소 사용 불가 시에도 화면과 JSON 백업은 사용할 수 있습니다. */ }
  listeners.forEach((listener) => listener(characterId));
}

export function setTranscendenceLevel(characterId, level) {
  if (!validIds.has(characterId) || !Number.isInteger(level) || level < 0 || level > 6) return;
  if (getTranscendenceLevel(characterId) === level) return;
  if (level === 0) delete levels[characterId];
  else levels[characterId] = level;
  publish(characterId);
}

export function replaceTranscendenceState(value) {
  levels = normalize(value);
  publish();
}

export function subscribeTranscendence(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
