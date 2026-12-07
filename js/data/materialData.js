// 성급별 요구 재화 자료. 배열 순서는 구간 1~7 / 합류 1~7입니다.
const costsByStars = {
  3: { soul: [2, 2, 5, 5, 7, 7, 7], merge: [1, 20, 1, 40, 1, 60, 1] },
  4: { soul: [3, 3, 7, 7, 10, 10, 12], merge: [1, 40, 1, 80, 2, 120, 2] },
  5: { soul: [5, 5, 12, 12, 17, 17, 18], merge: [1, 60, 2, 120, 3, 180, 4] },
};

const stones = {
  electric: ['Shock', '전격'],
  water: ['Water', '빙결'],
  fire: ['Fire', '화염'],
  nature: ['Nature', '자연'],
  radiance: ['Radiance', '광휘'],
  chaos: ['Chaos', '혼돈'],
  divinity: ['Divinity', '신성'],
};

function material(id, name, count) {
  return { id, name, count, image: `./images/resources/${id}.webp` };
}

export function getNodeMaterials(character, node) {
  if (node.id === 'start') return [];
  const costs = costsByStars[character.stars];
  if (!costs) return [];

  if (node.mergeNumber) {
    const count = costs.merge[node.mergeNumber - 1];
    return [
      node.mergeNumber % 2 === 1
        ? material('RareSoul', '레어 소울', count)
        : material('SkillPage', '스킬 페이지', count),
    ];
  }

  const count = costs.soul[node.stage];
  if (!count) return [];
  if (node.col !== 2) return [material('Soul', '소울', count)];
  const stone = stones[character.element];
  return stone
    ? [material(`TrainingStone_${stone[0]}`, `${stone[1]} 수련석`, count * 2)]
    : [];
}
