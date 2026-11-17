import { nodeData } from "../data/nodeData.js?v=20261117-5";

// 캐릭터 화면을 오가도 공유 효과를 유지합니다. 새로고침하면 초기화됩니다.
const activeByCharacter = new Map();
const trainingListeners = new Set();
export function isTrainingComplete(characterId) {
  return getActiveNodeIds(characterId).has("merge-6");
}
export function subscribeTraining(listener) {
  trainingListeners.add(listener);
  return () => trainingListeners.delete(listener);
}
export function getActiveNodeIds(characterId) {
  return new Set(activeByCharacter.get(characterId) ?? ["start"]);
}
export function setActiveNodeIds(characterId, ids) {
  activeByCharacter.set(characterId, new Set(ids));
  trainingListeners.forEach((listener) => listener(characterId));
}
function statOrder(stat) {
  if (stat === "공격력") return 0;
  if (stat === "생명력") return 1;
  if (stat === "방어력") return 2;
  if (stat.endsWith("대상 피해 증가") || stat === "상성 대상 미정 피해 증가") return 3;
  if (stat.endsWith("대상 피해 감소") || stat === "상성 대상 미정 피해 감소") return 4;
  return 5;
}
export function sumEffects(effects) {
  const totals = new Map();
  for (const effect of effects) {
    const key = JSON.stringify([effect.stat, effect.unit]);
    const total = totals.get(key) ?? { ...effect, amount: 0 };
    total.amount += effect.amount;
    totals.set(key, total);
  }
  return [...totals.values()]
    .map((effect) => ({ ...effect, amount: Number(effect.amount.toFixed(6)) }))
    .sort(
      (a, b) =>
        Number(Boolean(a.unit)) - Number(Boolean(b.unit)) || statOrder(a.stat) - statOrder(b.stat),
    );
}
export function getTrainingSummary(characterId) {
  const global = [],
    personal = [];
  let skill = null;
  for (const [id, tree] of Object.entries(nodeData)) {
    const active = getActiveNodeIds(id);
    for (const node of tree.nodes) {
      if (!active.has(node.id)) continue;
      if (node.scope === "global") global.push(...node.effects);
      if (id !== characterId) continue;
      if (node.scope === "personal") personal.push(...node.effects);
      if (node.scope === "skill" && (!skill || node.skillLevel > skill.skillLevel)) skill = node;
    }
  }
  const format = (effects, signed) =>
    sumEffects(effects).map(
      ({ stat, amount, unit }) => `${stat} ${signed && amount >= 0 ? "+" : ""}${amount}${unit}`,
    );
  const sections = [
    { title: "[추가된 전역 스탯]", lines: format(global, false) },
    { title: "[캐릭터 고유 증가 스탯]", lines: format(personal, true) },
  ];
  if (skill) sections.push({ title: "[클래스 수련 스킬]", lines: [skill.name] });
  return sections;
}
