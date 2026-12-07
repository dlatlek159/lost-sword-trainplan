import { nodeData } from "../data/nodeData.js?v=20261207-3";

export const TRAINING_STORAGE_KEY = "character-archive.training.v1";

// 트리 정의는 실행 중 불변입니다. 정적 분류와 선행 관계만 재사용합니다.
const metadata = new Map();
function getMetadata(characterId) {
  if (metadata.has(characterId)) return metadata.get(characterId);
  const tree = nodeData[characterId];
  const nodes = tree?.nodes ?? [];
  const small = Array.from({ length: 7 }, (_, stage) => nodes.filter((node) => node.stage === stage));
  const stages = Array.from({ length: 7 }, (_, index) => nodes.filter((node) => {
    if (index === 0) return node.stage === 0 || node.mergeNumber === 1 || node.stage === 1;
    if (index < 5) return node.mergeNumber === index + 1 || node.stage === index + 1;
    if (index === 5) return node.mergeNumber === 6 || node.stage === 6;
    return node.mergeNumber === 7;
  }));
  const parents = new Map(nodes.map((node) => [node.id, []]));
  for (const [from, to] of tree?.edges ?? []) parents.get(to).push(from);
  const result = { small, stages, parents, global: nodes.filter((node) => node.scope === 'global') };
  if (tree) metadata.set(characterId, result);
  return result;
}
const emptyActive = new Set(['start']);
function readActive(characterId) {
  return activeByCharacter.get(characterId) ?? emptyActive;
}
let globalLines = null;

// 알 수 없는 ID는 제외하고 선행 노드가 없는 활성 상태는 제거합니다.
export function normalizeTrainingState(value) {
  const result = {};
  for (const [id, tree] of Object.entries(nodeData)) {
    const valid = new Set(tree.nodes.map((node) => node.id));
    const active = new Set(Array.isArray(value?.[id]) ? value[id].filter((node) => valid.has(node)) : []);
    active.add(tree.initialNodeId);
    let changed;
    do {
      changed = false;
      for (const [parent, child] of tree.edges) {
        if (active.has(child) && !active.has(parent)) {
          active.delete(child);
          changed = true;
        }
      }
    } while (changed);
    result[id] = [...active];
  }
  return result;
}
function restoreTraining() {
  try {
    return normalizeTrainingState(JSON.parse(localStorage.getItem(TRAINING_STORAGE_KEY)));
  } catch {
    return normalizeTrainingState({});
  }
}
const activeByCharacter = new Map(
  Object.entries(restoreTraining()).map(([id, nodes]) => [id, new Set(nodes)]),
);
export function getTrainingState() {
  return Object.fromEntries([...activeByCharacter].map(([id, nodes]) => [id, [...nodes]]));
}
function saveTraining() {
  try {
    localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(getTrainingState()));
  } catch {
    // 저장소를 사용할 수 없어도 현재 화면의 조작과 JSON 백업은 유지합니다.
  }
}
export function replaceTrainingState(value) {
  const normalized = normalizeTrainingState(value);
  globalLines = null;
  activeByCharacter.clear();
  for (const [id, nodes] of Object.entries(normalized)) activeByCharacter.set(id, new Set(nodes));
  saveTraining();
  trainingListeners.forEach((listener) => listener());
}
const trainingListeners = new Set();
export function isTrainingComplete(characterId) {
  return readActive(characterId).has("merge-7");
}
export function subscribeTraining(listener) {
  trainingListeners.add(listener);
  return () => trainingListeners.delete(listener);
}
export function getActiveNodeIds(characterId) {
  return new Set(activeByCharacter.get(characterId) ?? ["start"]);
}
export function setActiveNodeIds(characterId, ids) {
  if (!Object.hasOwn(nodeData, characterId)) return;
  const next = new Set(ids);
  const previous = readActive(characterId);
  if (next.size === previous.size && [...next].every((id) => previous.has(id))) return;
  activeByCharacter.set(characterId, next);
  globalLines = null;
  saveTraining();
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
  const format = (effects, signed) =>
    sumEffects(effects).map(
      ({ stat, amount, unit }) => `${stat} ${signed && amount >= 0 ? "+" : ""}${amount}${unit}`,
    );
  if (!globalLines) {
    const effects = [];
    for (const id of Object.keys(nodeData)) {
      const active = readActive(id);
      for (const node of getMetadata(id).global) {
        if (active.has(node.id)) effects.push(...node.effects);
      }
    }
    globalLines = format(effects, false);
  }
  const personal = [];
  let skill = null;
  const active = readActive(characterId);
  for (const node of nodeData[characterId]?.nodes ?? []) {
    if (!active.has(node.id)) continue;
    if (node.scope === "personal") personal.push(...node.effects);
    if (node.scope === "skill" && (!skill || node.skillLevel > skill.skillLevel)) skill = node;
  }
  const sections = [
    { title: "[추가된 전역 스탯]", lines: [...globalLines] },
    { title: "[캐릭터 고유 증가 스탯]", lines: format(personal, true) },
  ];
  if (skill) sections.push({ title: "[클래스 수련 스킬]", lines: [skill.name] });
  return sections;
}

// 진행 단계 → 행 → 열 순으로 가장 높은 활성 노드를 표시합니다.
export function getTrainingProgressLabel(characterId) {
  const tree = nodeData[characterId];
  const active = readActive(characterId);
  if (!tree) return "수련 x";
  if (active.has("merge-7")) return "각성 완료";
  for (let index = tree.nodes.length - 1; index >= 0; index--) {
    const node = tree.nodes[index];
    if (node.id !== tree.initialNodeId && active.has(node.id)) {
      return node.progressLabel ?? node.kind;
    }
  }
  return "수련 x";
}

// 마지막 전역 스탯까지 아직 활성화하지 않은 노드의 재화만 합산합니다.
export function getRemainingTrainingMaterials(characterId) {
  const tree = nodeData[characterId];
  if (!tree) return [];
  const active = readActive(characterId);
  return sumNodeMaterials(tree.nodes.filter((node) => !active.has(node.id)));
}

function sumNodeMaterials(nodes) {
  const totals = new Map();
  for (const node of nodes) {
    for (const material of node.materials ?? []) {
      const total = totals.get(material.id) ?? { ...material, count: 0 };
      total.count += material.count;
      totals.set(material.id, total);
    }
  }
  const rank = (id) => id === 'Soul' ? 0 : id === 'RareSoul' ? 1 : id.startsWith('TrainingStone_') ? 2 : id === 'SkillPage' ? 3 : 4;
  return [...totals.values()].filter((material) => material.count > 0)
    .sort((a, b) => rank(a.id) - rank(b.id));
}

// 각 별은 해당 ★ 성급의 소노드 구간 끝에서 완성됩니다.
// 1성은 명함 + 합류 1 + ★1성(19개), 2~5성은 앞 합류 + 해당 소노드(각 10개).
// 각성 수련은 합류 6 + 각성 소노드(10개), 전역 스탯은 합류 7(1개). 시작 초상화는 제외합니다.
export function getTrainingProgress(characterId) {
  const active = readActive(characterId);
  const info = getMetadata(characterId);
  const stages = info.stages.map((nodes, index) => {
    const count = nodes.filter((node) => active.has(node.id)).length;
    return {
      label: index < 5 ? `${index + 1}성 수련` : index === 5 ? '각성 수련' : '각성 전역 스탯',
      active: count,
      total: nodes.length,
      ratio: nodes.length ? count / nodes.length : 0,
      complete: nodes.length > 0 && count === nodes.length,
    };
  });
  // 툴팁에서는 명함 9개를 1성에서 분리해 중복 집계 없이 표시합니다.
  const baseNodes = info.small[0];
  const baseCount = baseNodes.filter((node) => active.has(node.id)).length;
  const base = {
    label: '명함', active: baseCount, total: baseNodes.length,
    complete: baseNodes.length > 0 && baseCount === baseNodes.length,
  };
  const firstCount = stages[0].active - baseCount;
  const firstTotal = stages[0].total - baseNodes.length;
  const details = [base, {
    ...stages[0], active: firstCount, total: firstTotal,
    ratio: firstTotal ? firstCount / firstTotal : 0,
    complete: firstTotal > 0 && firstCount === firstTotal,
  }, ...stages.slice(1)];
  const normalComplete = stages.slice(0, 5).every((stage) => stage.complete);
  const awakeningTotal = stages.slice(5).reduce((sum, stage) => sum + stage.total, 0);
  const awakeningActive = stages.slice(5).reduce((sum, stage) => sum + stage.active, 0);
  const awakeningRatio = normalComplete && awakeningTotal ? awakeningActive / awakeningTotal : 0;
  return {
    stages,
    details,
    active: stages.reduce((sum, stage) => sum + stage.active, 0),
    total: stages.reduce((sum, stage) => sum + stage.total, 0),
    awakeningRatio,
    complete: isTrainingComplete(characterId),
    stars: stages.slice(0, 5).map((stage, index) => ({
      normal: stage.ratio,
      awakening: Math.max(0, Math.min(1, awakeningRatio * 5 - index)),
    })),
  };
}

// 툴팁은 현재 소노드 구간과 가장 가까운 미완료 전역 합류만 요약합니다.
export function getTrainingTooltipSummary(characterId) {
  const tree = nodeData[characterId];
  if (!tree) return null;
  const active = readActive(characterId);
  const info = getMetadata(characterId);
  let stage = 6;
  for (let index = 0; index <= 6; index++) {
    const small = info.small[index];
    if (small.some((node) => !active.has(node.id)) ||
        (index > 0 && !active.has(`merge-${index}`))) {
      stage = index;
      break;
    }
  }
  const small = info.small[stage];
  const checkpoint = (number) => ({
    label: `${number >= 6 ? '각성' : `${number}성`} ${number % 2 ? '전역 스탯' : '스킬'}`,
    complete: active.has(`merge-${number}`),
  });
  const target = info.global.find((node) => !active.has(node.id));
  let nextGlobal = null;
  if (target) {
    const parents = info.parents;
    const required = new Set();
    const visit = (id) => {
      if (required.has(id)) return;
      required.add(id);
      for (const parent of parents.get(id) ?? []) visit(parent);
    };
    visit(target.id);
    const remaining = tree.nodes.filter((node) =>
      required.has(node.id) && node.id !== tree.initialNodeId && !active.has(node.id));
    nextGlobal = {
      label: checkpoint(target.mergeNumber).label,
      remaining: remaining.length,
      materials: sumNodeMaterials(remaining),
    };
  }
  return {
    label: stage === 0 ? '명함 수련' : stage === 6 ? '각성 수련' : `${stage}성 수련`,
    active: small.filter((node) => active.has(node.id)).length,
    total: small.length,
    checkpoints: stage === 0 ? [] : stage === 6 ? [checkpoint(6), checkpoint(7)] : [checkpoint(stage)],
    nextGlobal,
  };
}
