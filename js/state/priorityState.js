import { isTrainingComplete, subscribeTraining } from "./trainingState.js?v=20261202-4";
import { characters } from "../data/characters.js?v=20261202-4";

export const PRIORITY_STORAGE_KEY = "character-archive.priority.v1";
const validIds = new Set(characters.map((character) => character.id));
const listeners = new Set();

function sanitize(value) {
  return Array.isArray(value) ? [...new Set(value.filter((id) => validIds.has(id)))] : [];
}
function restore() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(PRIORITY_STORAGE_KEY)));
  } catch {
    return [];
  }
}
// 같은 수련 상태 안에서는 사용자가 정한 상대 순서를 유지합니다.
function completedLast(ids) {
  return [...ids.filter((id) => !isTrainingComplete(id)), ...ids.filter(isTrainingComplete)];
}
let priorityIds = completedLast(restore());

function save() {
  try {
    localStorage.setItem(PRIORITY_STORAGE_KEY, JSON.stringify(priorityIds));
  } catch {
    // 저장소가 차단되거나 가득 찬 경우에도 현재 화면에서 목록을 사용할 수 있습니다.
  }
}
save();

function publish() {
  priorityIds = completedLast(priorityIds);
  save();
  listeners.forEach((listener) => listener(getPriorityIds()));
}
export function getPriorityIds() {
  return [...priorityIds];
}
export function addPriority(id) {
  if (!validIds.has(id) || priorityIds.includes(id)) return false;
  priorityIds.push(id);
  publish();
  return true;
}
export function removePriority(id) {
  if (!priorityIds.includes(id)) return false;
  priorityIds = priorityIds.filter((value) => value !== id);
  publish();
  return true;
}
export function movePriority(id, targetIndex) {
  const currentIndex = priorityIds.indexOf(id);
  if (currentIndex < 0 || !Number.isInteger(targetIndex)) return false;
  const index = Math.max(0, Math.min(targetIndex, priorityIds.length - 1));
  if (currentIndex === index) return false;
  priorityIds.splice(currentIndex, 1);
  priorityIds.splice(index, 0, id);
  publish();
  return true;
}
export function subscribePriority(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function replacePriorityIds(ids) {
  priorityIds = sanitize(ids);
  publish();
}

// 수련 완료/취소 즉시 순서를 반영하고 자동 저장합니다.
subscribeTraining(publish);
