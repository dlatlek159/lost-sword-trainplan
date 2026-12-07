// images/training/아이콘 분류.txt 기준. 파일명의 armorIgonore 철자를 그대로 사용합니다.
const statIcons = [
  [/추가\s*피해|공격력\s*증폭/, 'additionalDMG'],
  [/피해\s*감소\s*무시/, 'armorIgonore'],
  [/공격\s*속도/, 'attackSpeed'],
  [/치명타\s*저항/, 'criticalResistance'],
  [/치명타\s*확률/, 'criticalChance'],
  [/치명타\s*피해/, 'criticalDMG'],
  [/상태\s*이상\s*저항/, 'statusEffectResistance'],
  [/받는\s*치유/, 'healingReceived'],
  [/치유량/, 'healing'],
  [/공격력|대상\s*피해\s*증가/, 'increaseATK'],
  [/피해\s*감소/, 'dmgReduction'],
  [/방어력/, 'increaseDEF'],
  [/생명력/, 'increaseHP'],
];

export function getTrainingIcon(node) {
  const icon =
    node.scope === 'skill'
      ? 'classSkill'
      : statIcons.find(([pattern]) =>
          pattern.test(node.effects?.[0]?.stat || node.name),
        )?.[1];
  return icon ? `./images/training/${icon}.webp` : null;
}
