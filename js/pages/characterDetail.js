import { createTrainingProgress } from '../components/trainingProgress.js?v=20261202-1';
import { renderMaterialList } from '../components/materialList.js?v=20261202-1';
import { characters } from '../data/characters.js?v=20261202-1';
import { nodeData } from '../data/nodeData.js?v=20261202-1';
import { filterGroups } from '../data/filterOptions.js?v=20261202-1';
import { createCharacterPortrait } from '../components/characterPortrait.js?v=20261202-1';
import { renderNodeTree } from '../components/nodeTree.js?v=20261202-1';
import {
  getActiveNodeIds,
  setActiveNodeIds,
  getTrainingSummary,
  getRemainingTrainingMaterials,
} from '../state/trainingState.js?v=20261202-1';

export function renderCharacterDetail(container, characterId) {
  const character = characters.find((item) => item.id === characterId);
  const treeData = nodeData[characterId];

  container.innerHTML = `
    <a class="back" href="#">‹ 캐릭터 목록</a>
    <div class="detail-heading">
      <p class="eyebrow">CHARACTER / OPTION TREE</p>
      <h1 tabindex="-1" id="detail-title"></h1>
    </div>
    <div class="detail-layout">
      <aside class="profile" id="profile">
        <h2></h2>
        <div class="badges"></div>
        <section class="info remaining-materials" aria-labelledby="remaining-materials-title">
          <h3 id="remaining-materials-title">수련 완료까지</h3>
          <p id="remaining-materials" aria-live="polite"></p>
        </section>
        <div class="info" aria-live="polite">
          <h3 id="option-title"></h3>
          <p id="option-description"></p>
          <br>
          <small id="option-kind"></small>
        </div>
      </aside>
      <section class="tree-panel" aria-label="캐릭터 옵션 트리">
        <header class="tree-header">
          <h2>성장 옵션</h2>
          <span>노드를 다시 누르면 해당 노드와 하위 경로가 비활성화됩니다.</span>
        </header>
        <div class="tree-scroll"><div class="tree" id="tree"></div></div>
        <p class="tree-note">홀수 합류 스탯은 모든 캐릭터에게 공유됩니다. 초상화에서 전역·개인 효과를 확인하세요. 수련 상태는 이 브라우저에 자동 저장됩니다.</p>
      </section>
    </div>
  `;

  container.querySelector('#detail-title').textContent =
    `${character.name} · 옵션 트리`;
  const profile = container.querySelector('#profile');
  profile.prepend(
    createCharacterPortrait(character, characters.indexOf(character)),
  );
  profile.querySelector('h2').textContent = character.name;

  const element = filterGroups
    .find((group) => group.key === 'element')
    .options.find((option) => option.value === character.element);
  const role = filterGroups
    .find((group) => group.key === 'role')
    .options.find((option) => option.value === character.role);
  const badges = [
    {
      image: element.image,
      label: `${element.label} 속성`,
      text: element.label,
    },
    { image: role.image, label: role.label, text: role.label },
    { text: `★ ${character.stars}성` },
  ];
  profile.querySelector('.badges').replaceChildren(
    ...badges.map(({ image, label, text }) => {
      const badge = document.createElement('span');
      badge.className = 'badge';
      if (image) {
        const icon = document.createElement('img');
        icon.src = image;
        icon.alt = text ? '' : label;
        icon.width = 16;
        icon.height = 16;
        badge.title = label;
        badge.append(icon);
      }
      if (text) badge.append(document.createTextNode(text));
      return badge;
    }),
  );

  const trainingBadge = document.createElement('span');
  trainingBadge.className = 'profile-training';
  trainingBadge.append(document.createTextNode('수련 '), createTrainingProgress(character));
  profile.querySelector('.badges').append(trainingBadge);

  const description = {
    kind: profile.querySelector('#option-kind'),
    title: profile.querySelector('#option-title'),
    text: profile.querySelector('#option-description'),
  };

  function updateRemainingMaterials() {
    const materials = getRemainingTrainingMaterials(characterId);
    const target = profile.querySelector('#remaining-materials');
    renderMaterialList(target, materials, '재화 : ');
    if (!materials.length)
      target.append(document.createTextNode('없음 (수련 완료)'));
  }
  updateRemainingMaterials();

  renderNodeTree(container.querySelector('#tree'), treeData, {
    initialActiveNodeIds: getActiveNodeIds(characterId),
    onStateChange: (ids) => {
      setActiveNodeIds(characterId, ids);
      updateRemainingMaterials();
    },
    getSummary: () => getTrainingSummary(characterId),
    startContent: createCharacterPortrait(
      character,
      characters.indexOf(character),
      {
        tagName: 'span',
      },
    ),
    startLabel: `${character.name} 시작 노드 · 활성 효과 합계`,
    // 트리는 선택한 데이터만 전달하고, 페이지가 설명 영역을 갱신합니다.
    onSelect(node) {
      const isPortrait = node.id === treeData.initialNodeId;
      description.kind.hidden = isPortrait;
      description.title.hidden = isPortrait;
      renderMaterialList(description.kind, node.materials ?? [], '재화 : ');
      description.title.textContent = node.infoTitle ?? node.name;
      description.text.textContent = node.description;
    },
  });
}
