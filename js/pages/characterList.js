import { getTrainingProgressLabel, subscribeTraining } from "../state/trainingState.js?v=20261127-4";
import { characters } from "../data/characters.js?v=20261127-4";
import { createCharacterPortrait } from "../components/characterPortrait.js?v=20261127-4";
import { filterGroups } from "../data/filterOptions.js?v=20261127-4";
import { renderCharacterFilters } from "../components/characterFilters.js?v=20261127-4";
import { addPriority, removePriority, getPriorityIds, subscribePriority } from "../state/priorityState.js?v=20261127-4";
import { bindPriorityDragSource } from "../components/priorityPanel.js?v=20261127-4";

// 상세 화면을 방문했다 돌아와도 선택한 필터를 유지합니다.
const selectedFilters = { role: new Set(), element: new Set() };

function updatePriorityIcon(button) {
  const added = button.classList.contains("is-registered");
  button.textContent = added ? (button.matches(":hover, :focus-visible") ? "×" : "✓") : "+";
}

function syncPriorityButtons() {
  const ids = new Set(getPriorityIds());
  document.querySelectorAll("[data-add-priority]").forEach((button) => {
    const added = ids.has(button.dataset.addPriority);
    button.classList.toggle("is-registered", added);
    button.setAttribute("aria-pressed", String(added));
    updatePriorityIcon(button);
    button.setAttribute(
      "aria-label",
      `${button.dataset.characterName} ${added ? "우선순위에서 제거" : "우선순위에 추가"}`,
    );
    button.title = button.getAttribute("aria-label");
  });
}
subscribePriority(syncPriorityButtons);
subscribeTraining(() => {
  document.querySelectorAll("[data-training-progress]").forEach((label) => {
    label.textContent = getTrainingProgressLabel(label.dataset.trainingProgress);
  });
});

export function renderCharacterList(container) {
  renderCharacterFilters(
    container.querySelector("#character-filters"),
    filterGroups,
    selectedFilters,
    () => renderCards(container),
  );
  renderCards(container);
}

function renderCards(container) {
  const visibleCharacters = characters.filter((character) =>
    Object.entries(selectedFilters).every(
      ([key, values]) => values.size === 0 || values.has(character[key]),
    ),
  );
  const cards = visibleCharacters.map((character) => {
    const wrapper = document.createElement("div");
    wrapper.className = "character-card";
    const card = document.createElement("a");
    card.className = "character";
    card.href = `#${encodeURIComponent(character.id)}`;
    card.setAttribute("aria-label", `${character.name} 옵션 트리`);

    const caption = document.createElement("div");
    caption.className = "character-name";
    const name = document.createElement("span");
    name.textContent = character.name;
    const action = document.createElement("span");
    action.className = "character-training-progress";
    action.dataset.trainingProgress = character.id;
    action.textContent = getTrainingProgressLabel(character.id);
    caption.append(name, action);

    card.append(createCharacterPortrait(character, characters.indexOf(character)), caption);
    bindPriorityDragSource(card, character.id);
    const add = document.createElement("button");
    add.type = "button";
    add.className = "priority-add";
    add.dataset.addPriority = character.id;
    add.dataset.characterName = character.name;
    add.addEventListener("click", () => {
      if (getPriorityIds().includes(character.id)) removePriority(character.id);
      else addPriority(character.id);
    });
    for (const event of ["mouseenter", "mouseleave", "focus", "blur"]) {
      add.addEventListener(event, () => updatePriorityIcon(add));
    }
    wrapper.append(card, add);
    return wrapper;
  });

  container.querySelector("#grid").replaceChildren(...cards);
  syncPriorityButtons();
  const hasFilter = Object.values(selectedFilters).some((values) => values.size > 0);
  container.querySelector("#count").textContent = hasFilter
    ? `${cards.length}명 / 전체 ${characters.length}명`
    : `전체 ${characters.length}`;
  container.querySelector("#filter-empty").hidden = cards.length > 0;
}
