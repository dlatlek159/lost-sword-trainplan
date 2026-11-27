import { characters } from "../data/characters.js?v=20261127-4";
import { createCharacterPortrait } from "./characterPortrait.js?v=20261127-4";
import {
  getPriorityIds,
  addPriority,
  removePriority,
  movePriority,
  subscribePriority,
} from "../state/priorityState.js?v=20261127-4";
import { isTrainingComplete, subscribeTraining } from "../state/trainingState.js?v=20261127-4";

const DRAG_TYPE = "application/x-character-priority";
const byId = new Map(characters.map((character) => [character.id, character]));
let controller = null;

// 카드의 링크 클릭과 드래그를 분리합니다. 카드 내부 이미지는 별도 드래그하지 않습니다.
export function bindPriorityDragSource(element, characterId, origin = "catalog") {
  let suppressClickUntil = 0;
  element.draggable = true;
  element.addEventListener("dragstart", (event) => {
    if (!controller?.isOpen()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(DRAG_TYPE, characterId);
    event.dataTransfer.setData("application/x-priority-origin", origin);
    event.dataTransfer.effectAllowed = "copyMove";
    suppressClickUntil = Date.now() + 500;
    controller.setDragging(true);
  });
  element.addEventListener("dragend", () => {
    suppressClickUntil = Date.now() + 250;
    controller?.setDragging(false);
  });
  element.addEventListener("click", (event) => {
    if (Date.now() < suppressClickUntil) event.preventDefault();
  });
  element.querySelectorAll("img").forEach((image) => {
    image.draggable = false;
  });
}

export function setPriorityPageVisible(visible) {
  controller?.setPageVisible(visible);
}

export function initPriorityPanel({ workspace, host, toggle }) {
  let opened = false;
  let pageVisible = true;
  host.innerHTML = `
    <section class="priority-panel" aria-labelledby="priority-title">
      <header class="priority-heading">
        <h2 id="priority-title">우선순위 리스트</h2>
        <button type="button" class="priority-close" aria-label="우선순위 리스트 닫기">×</button>
      </header>
      <p class="priority-help">캐릭터를 끌어 놓거나 카드의 + 버튼으로 추가하세요.</p>
      <div class="priority-dropzone" aria-label="캐릭터 놓기 영역">
        <p class="priority-empty">아직 등록한 캐릭터가 없습니다.</p>
        <ol class="priority-list"></ol>
      </div>
    </section>`;
  const list = host.querySelector(".priority-list");
  const empty = host.querySelector(".priority-empty");
  const dropzone = host.querySelector(".priority-dropzone");

  function setOpen(value) {
    opened = value;
    const visible = opened && pageVisible;
    workspace.classList.toggle("priority-open", visible);
    host.inert = !visible;
    host.setAttribute("aria-hidden", String(!visible));
    toggle.setAttribute("aria-expanded", String(visible));
    if (!visible) setDragging(false);
  }
  function setDragging(value) {
    host.classList.toggle("is-dragging", value);
    if (!value) {
      dropzone.classList.remove("is-over");
      list
        .querySelectorAll(".drop-before,.drop-after")
        .forEach((item) => item.classList.remove("drop-before", "drop-after"));
    }
  }
  function actionButton(action, label, text, disabled = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.textContent = text;
    button.disabled = disabled;
    return button;
  }
  function render() {
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    const focusId = focused?.closest("[data-priority-id]")?.dataset.priorityId;
    const focusAction = focused?.dataset.action;
    const ids = getPriorityIds();
    const rows = ids.map((id, index) => {
      const character = byId.get(id);
      const item = document.createElement("li");
      item.className = "priority-item";
      item.dataset.priorityId = id;
      const complete = isTrainingComplete(id);
      item.classList.toggle("is-complete", complete);

      const handle = actionButton(
        "handle",
        `${character.name} 드래그하여 순서 변경`,
        "⠿",
      );
      handle.className = "priority-handle";
      bindPriorityDragSource(handle, id, "list");
      const rank = document.createElement("span");
      rank.className = "priority-rank";
      rank.textContent = complete ? "" : `${index + 1}순위`;
      const portrait = createCharacterPortrait(character, characters.indexOf(character));
      portrait.classList.add("priority-portrait");
      const info = document.createElement("div");
      info.className = "priority-info";
      const name = document.createElement("span");
      name.className = "priority-name";
      name.textContent = character.name;
      const badge = document.createElement("span");
      badge.className = "priority-complete";
      badge.textContent = complete ? "✓ 수련 완료" : "수련 미완료";
      info.append(name, badge);
      const actions = document.createElement("div");
      actions.className = "priority-actions";
      actions.append(
        actionButton("remove", `${character.name} 우선순위에서 삭제`, "×"),
      );
      item.append(handle, rank, portrait, info, actions);
      return item;
    });
    list.replaceChildren(...rows);
    empty.hidden = ids.length > 0;
    toggle.textContent = `우선순위 ${ids.length}`;
    if (focusId && focusAction) {
      const row = [...list.children].find((item) => item.dataset.priorityId === focusId);
      const target = row?.querySelector(`[data-action="${focusAction}"]`);
      (target && !target.disabled
        ? target
        : (row?.querySelector('[data-action="handle"]') ?? host.querySelector(".priority-close"))
      ).focus();
    }
  }

  toggle.addEventListener("click", () => setOpen(!opened));
  host.querySelector(".priority-close").addEventListener("click", () => {
    setOpen(false);
    toggle.focus();
  });
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      toggle.focus();
    }
  });
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    const row = button?.closest("[data-priority-id]");
    if (!row) return;
    const id = row.dataset.priorityId;
    if (button.dataset.action === "remove") {
      removePriority(id);

    }
  });

  function dropPosition(event) {
    const row = event.target.closest("[data-priority-id]");
    if (!row) return { row: null, after: true };
    const rect = row.getBoundingClientRect();
    return { row, after: event.clientY >= rect.top + rect.height / 2 };
  }
  dropzone.addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragging(true);
    dropzone.classList.add("is-over");
    list
      .querySelectorAll(".drop-before,.drop-after")
      .forEach((item) => item.classList.remove("drop-before", "drop-after"));
    const { row, after } = dropPosition(event);
    row?.classList.add(after ? "drop-after" : "drop-before");
  });
  dropzone.addEventListener("dragleave", (event) => {
    if (!dropzone.contains(event.relatedTarget)) setDragging(false);
  });
  dropzone.addEventListener("drop", (event) => {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    if (!byId.has(id)) return;
    event.preventDefault();
    const { row, after } = dropPosition(event);
    const targetId = row?.dataset.priorityId;
    const existing = getPriorityIds();
    if (
      existing.includes(id) &&
      event.dataTransfer.getData("application/x-priority-origin") !== "list"
    ) {
      setDragging(false);

      return;
    }
    if (!existing.includes(id)) {
      addPriority(id);

    }
    if (targetId !== id) {
      const remaining = getPriorityIds().filter((value) => value !== id);
      const position = targetId ? remaining.indexOf(targetId) + Number(after) : remaining.length;
      movePriority(id, position);
    }
    setDragging(false);

  });
  const unsubscribePriority = subscribePriority(render);
  const unsubscribeTraining = subscribeTraining(render);
  render();
  setOpen(false);
  controller = {
    isOpen: () => opened && pageVisible,
    setDragging,
    setPageVisible(visible) {
      pageVisible = visible;
      toggle.hidden = !visible;
      setOpen(opened);
    },
    destroy() {
      unsubscribePriority();
      unsubscribeTraining();
    },
  };
  return controller;
}
