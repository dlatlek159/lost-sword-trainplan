import {
  isTrainingComplete,
  subscribeTraining,
} from '../state/trainingState.js?v=20261207-3';
import { createTrainingProgress } from '../components/trainingProgress.js?v=20261207-3';
import { characters } from '../data/characters.js?v=20261207-3';
import { createCharacterPortrait } from '../components/characterPortrait.js?v=20261212-4';
import { filterGroups } from '../data/filterOptions.js?v=20261207-3';
import { renderCharacterFilters } from '../components/characterFilters.js?v=20261207-3';
import {
  addPriority,
  removePriority,
  getPriorityIds,
  subscribePriority,
} from '../state/priorityState.js?v=20261207-3';
import { bindPriorityDragSource } from '../components/priorityPanel.js?v=20261212-4';

// 상세 화면을 방문했다 돌아와도 선택한 필터를 유지합니다.
const selectedFilters = { role: new Set(), element: new Set() };

function syncPriorityButtons() {
  const ids = new Set(getPriorityIds());
  document.querySelectorAll('[data-add-priority]').forEach((button) => {
    const added = ids.has(button.dataset.addPriority);
    button.classList.toggle('is-registered', added);
    button.setAttribute('aria-pressed', String(added));
    button.setAttribute(
      'aria-label',
      added
        ? `우선순위에서 ${button.dataset.characterName} 제거`
        : `우선순위에 ${button.dataset.characterName} 추가`,
    );
    button.title = button.getAttribute('aria-label');
  });
}
subscribePriority(syncPriorityButtons);
const completion = new Map(characters.map(({ id }) => [id, isTrainingComplete(id)]));
subscribeTraining((characterId) => {
  if (characterId) {
    const complete = isTrainingComplete(characterId);
    if (completion.get(characterId) === complete) return;
    completion.set(characterId, complete);
  } else {
    characters.forEach(({ id }) => completion.set(id, isTrainingComplete(id)));
  }
  const home = document.getElementById('home');
  if (home && !home.hidden) renderCards(home);
});

export function renderCharacterList(container) {
  renderCharacterFilters(
    container.querySelector('#character-filters'),
    filterGroups,
    selectedFilters,
    () => renderCards(container),
  );
  renderCards(container);
}

// 한 자리 월·일도 허용하며, 실제 존재하는 날짜만 정렬에 사용합니다.
function releaseDateKey(value) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return '';
  const normalized = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  const date = new Date(`${normalized}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === normalized
    ? normalized
    : '';
}

const releaseDates = new WeakMap();
function cachedReleaseDate(character) {
  if (!releaseDates.has(character)) releaseDates.set(character, releaseDateKey(character.releaseDate));
  return releaseDates.get(character);
}

// 성급 내림차순 → 같은 성급에서 미완료 우선 → 출시일 내림차순 → ID 알파벳순.
export function compareCharacters(a, b) {
  const starDifference = b.stars - a.stars;
  if (starDifference !== 0) return starDifference;
  const completionDifference =
    Number(isTrainingComplete(a.id)) - Number(isTrainingComplete(b.id));
  if (completionDifference !== 0) return completionDifference;
  const aDate = cachedReleaseDate(a);
  const bDate = cachedReleaseDate(b);
  if (aDate !== bDate) return aDate > bDate ? -1 : 1;
  return (
    a.id.localeCompare(b.id, 'en', { sensitivity: 'base' }) ||
    a.id.localeCompare(b.id, 'en')
  );
}

function renderCards(container) {
  const grid = container.querySelector('#grid');
  const existing = new Map([...grid.children].map((card) => [card.dataset.characterId, card]));
  const visibleCharacters = characters.filter((character) =>
    Object.entries(selectedFilters).every(
      ([key, values]) => values.size === 0 || values.has(character[key]),
    ),
  );
  visibleCharacters.sort(compareCharacters);
  const cards = visibleCharacters.map((character) => {
    if (existing.has(character.id)) return existing.get(character.id);
    const wrapper = document.createElement('div');
    wrapper.dataset.characterId = character.id;
    wrapper.className = 'character-card';
    const card = document.createElement('a');
    card.className = 'character';
    card.href = `#${encodeURIComponent(character.id)}`;
    card.setAttribute('aria-label', `${character.name} 옵션 트리`);

    const caption = document.createElement('div');
    caption.className = 'character-name';
    const name = document.createElement('a');
    name.className = 'character-name-link';
    name.href = card.href;
    name.title = character.name;
    bindPriorityDragSource(name, character.id);
    name.textContent = character.name;
    caption.append(name, createTrainingProgress(character));

    card.append(
      createCharacterPortrait(character, characters.indexOf(character), { showTranscendence: true }),
    );
    bindPriorityDragSource(card, character.id);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'priority-add';
    add.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus preview-icon" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;
    add.dataset.addPriority = character.id;
    add.dataset.characterName = character.name;
    add.addEventListener('click', () => {
      if (getPriorityIds().includes(character.id)) removePriority(character.id);
      else addPriority(character.id);
    });
    wrapper.append(card, caption, add);
    return wrapper;
  });

  const retained = new Set(cards);
  for (const card of existing.values()) if (!retained.has(card)) card.remove();
  cards.forEach((card, index) => {
    if (grid.children[index] !== card) grid.insertBefore(card, grid.children[index] ?? null);
  });
  syncPriorityButtons();
  const hasFilter = Object.values(selectedFilters).some(
    (values) => values.size > 0,
  );
  container.querySelector('#count').textContent = hasFilter
    ? `${cards.length}명 / 전체 ${characters.length}명`
    : `전체 ${characters.length}`;
  container.querySelector('#filter-empty').hidden = cards.length > 0;
}
