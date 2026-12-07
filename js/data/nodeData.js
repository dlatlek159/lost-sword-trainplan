import { characters } from './characters.js?v=20261207-3';
import { getNodeMaterials } from './materialData.js?v=20261207-3';
import { smallNodeOptions, classSkills } from './trainingData.js?v=20261207-3';

// advantage는 유리한 상대입니다. 반대 방향은 역상성이며 신성은 항상 중립입니다.
export const elements = {
  electric: { name: '전격', advantage: 'water' },
  water: { name: '빙결', advantage: 'fire' },
  fire: { name: '화염', advantage: 'nature' },
  nature: { name: '자연', advantage: 'radiance' },
  radiance: { name: '광휘', advantage: 'chaos' },
  chaos: { name: '혼돈', advantage: 'electric' },
  divinity: { name: '신성', advantage: null, neutral: true },
};
export const roles = {
  knight: { name: '기사' },
  healer: { name: '힐러' },
  mage: { name: '마법사' },
  shooter: { name: '사수' },
};
export const globalOptions = {
  electric: ['공격력 증가 3%', '공격력 75', '공격력 증가 5%', '공격력 125'],
  water: [
    '방어력 증가 3%',
    '상태 이상 저항 증가 0.5%',
    '방어력 증가 5%',
    '상태 이상 저항 증가 1%',
  ],
  fire: ['공격력 증가 3%', '추가 피해 0.5%', '공격력 증가 5%', '추가 피해 1%'],
  nature: [
    '생명력 증가 3%',
    '치유량 증가 0.5%',
    '생명력 증가 5%',
    '치유량 증가 1%',
  ],
  radiance: ['방어력 증가 3%', '피해 감소 0.5%', '방어력 증가 5%', '피해 감소 1%'],
  chaos: [
    '생명력 증가 3%',
    '피해 감소 무시 0.5%',
    '생명력 증가 5%',
    '피해 감소 무시 1%',
  ],
};

function parseEffect(option, character) {
  const element = elements[character.element];
  const target = elements[element.advantage]?.name;
  const resolved = option.replace(
    '(상성 대상)',
    target ? `${target} 대상` : '상성 대상 미정',
  );
  const match = resolved.match(/^(.*?)\s*(\d+(?:\.\d+)?)(%)?$/);
  if (!match) return null;
  const stat = match[1]
    .trim()
    .replace(/ 증가$/, (suffix) =>
      match[1].includes('피해 증가') ? suffix : '',
    )
    .replace('공격속도', '공격 속도');
  return { stat, amount: Number(match[2]), unit: match[3] ?? '' };
}

function statNode(id, option, character, scope, x, y, kind, extra = {}) {
  const effect = parseEffect(option, character);
  const name = effect
    ? `${effect.stat}${/증가|감소|무시/.test(effect.stat) ? '' : ' 증가'}`
    : '부여 스탯 미정';
  const value = effect
    ? `${effect.amount}${effect.unit}`
    : '캐릭터별 설정 필요';
  return {
    id,
    name,
    value,
    x,
    y,
    kind,
    scope,
    materials: '',
    infoTitle: `${name}${effect ? ` ${value}` : ''}`,
    description: effect
      ? `${effect.stat} 수치가 ${value} 증가합니다.`
      : '첨부 자료에 캐릭터별 수치가 없어 아직 설정하지 않았습니다.',
    effects: effect ? [effect] : [],
    ...extra,
  };
}

const stageNames = [
  '명함',
  '★ 1성',
  '★ 2성',
  '★ 3성',
  '★ 4성',
  '★ 5성',
  '각성',
];
const mergeNames = [
  '1성 · 전역 스탯',
  '2성 · 직업 스킬',
  '3성 · 전역 스탯',
  '4성 · 직업 스킬',
  '5성 · 전역 스탯',
  '각성 · 직업 스킬',
  '각성 · 전역 스탯',
];

export function createCharacterTree(character) {
  const isHoly = character.element === 'divinity';
  const variant =
    character.role === 'healer' ? 'healer' : isHoly ? 'divinity' : 'standard';
  const nodes = [
    {
      id: 'start',
      name: character.name,
      value: '',
      kind: '시작',
      x: 50,
      y: 195,
      hub: true,
      scope: 'personal',
      effects: [],
      materials: '',
      infoTitle: character.name,
      description: '노드를 선택해 수련 효과와 설명을 확인하세요.',
    },
  ];
  const edges = [];
  // 파일의 (행, 열) 좌표를 그대로 적용합니다. 매 구간은 3행 × 3열입니다.
  for (let stage = 0; stage < 7; stage++) {
    const previous = stage === 0 ? 'start' : `merge-${stage}`;
    const top = 440 + stage * 580;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const id = `stage-${stage}-${row}-${col}`;
        const option = smallNodeOptions[variant][stage][row * 3 + col];
        const node = statNode(
          id,
          option,
          character,
          'personal',
          [17, 50, 83][col],
          top + row * 135,
          `${stageNames[stage]} · (${row},${col})`,
          {
            stage,
            row,
            col,
            progressLabel: `${stageNames[stage]} (${row},${col})`,
          },
        );
        // 신성 힐러의 상성 피해 감소 수치는 제공되지 않았습니다.
        if (
          isHoly &&
          character.role === 'healer' &&
          option.includes('상성 대상')
        ) {
          node.effects = [];
          node.name = '피해 감소 미정';
          node.value = '신성 힐러 자료 필요';
          node.infoTitle = node.name;
          node.description =
            '신성에는 상성 대상이 없으며, 신성 힐러용 대체 수치는 아직 제공되지 않았습니다.';
        }
        nodes.push(node);
        edges.push([
          row === 0 ? previous : `stage-${stage}-${row - 1}-${col}`,
          id,
        ]);
      }
    }
    const number = stage + 1;
    const id = `merge-${number}`;
    if (number % 2 === 1) {
      const option =
        (character.globalMergeOptions ?? globalOptions[character.element])?.[
          stage / 2
        ] ?? '미정';
      nodes.push(
        statNode(
          id,
          option,
          character,
          'global',
          50,
          top + 415,
          mergeNames[number - 1],
          {
            hub: true,
            mergeNumber: number,
          },
        ),
      );
    } else {
      const skill = classSkills[character.role][number / 2 - 1];
      nodes.push({
        id,
        name: skill.name,
        value: '클래스 수련 스킬',
        infoTitle: skill.name,
        description: skill.description,
        skillLevel: skill.level,
        effects: [],
        materials: '',
        scope: 'skill',
        kind: mergeNames[number - 1],
        hub: true,
        mergeNumber: number,
        x: 50,
        y: top + 415,
      });
    }
    for (let col = 0; col < 3; col++)
      edges.push([`stage-${stage}-2-${col}`, id]);
  }
  for (const node of nodes) node.materials = getNodeMaterials(character, node);
  return { height: 4430, initialNodeId: 'start', nodes, edges };
}
export const nodeData = Object.fromEntries(
  characters.map((character) => [character.id, createCharacterTree(character)]),
);
