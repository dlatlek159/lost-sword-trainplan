import { createTrainingProgress } from './trainingProgress.js?v=20261207-3';
import { characters } from '../data/characters.js?v=20261207-3';
import { createCharacterPortrait } from './characterPortrait.js?v=20261207-3';
import {
  getPriorityIds,
  addPriority,
  removePriority,
  movePriority,
  subscribePriority,
} from '../state/priorityState.js?v=20261207-3';
import { isTrainingComplete } from '../state/trainingState.js?v=20261207-3';

const DRAG_TYPE = 'application/x-character-priority';
const byId = new Map(characters.map((character) => [character.id, character]));
let controller = null;

// 카드의 링크 클릭과 드래그를 분리합니다. 카드 내부 이미지는 별도 드래그하지 않습니다.
export function bindPriorityDragSource(
  element,
  characterId,
  origin = 'catalog',
) {
  let suppressClickUntil = 0;
  element.draggable = true;
  element.addEventListener('dragstart', (event) => {
    if (!controller?.isOpen()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(DRAG_TYPE, characterId);
    event.dataTransfer.setData('application/x-priority-origin', origin);
    event.dataTransfer.effectAllowed = 'copyMove';
    suppressClickUntil = Date.now() + 500;
    controller.setDragging(true);
  });
  element.addEventListener('dragend', () => {
    suppressClickUntil = Date.now() + 250;
    controller?.setDragging(false);
  });
  element.addEventListener('click', (event) => {
    if (Date.now() < suppressClickUntil) event.preventDefault();
  });
  element.querySelectorAll('img').forEach((image) => {
    image.draggable = false;
  });
}

export function setPriorityPageVisible(visible) {
  controller?.setPageVisible(visible);
}

export function initPriorityPanel({ workspace, host, toggle }) {
  let opened = false;
  let pageVisible = true;
  let suppressNavigationUntil = 0;
  let reordering = false;
  const pausedTitles = new Map();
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
  const list = host.querySelector('.priority-list');
  const empty = host.querySelector('.priority-empty');
  const dropzone = host.querySelector('.priority-dropzone');

  function pauseRowHints() {
    list.classList.add('hints-paused');
    list.querySelectorAll('[title]').forEach((element) => {
      if (!pausedTitles.has(element)) pausedTitles.set(element, element.title);
      element.removeAttribute('title');
    });
  }
  function resumeRowHints() {
    if (reordering) return;
    pausedTitles.forEach((title, element) => {
      if (element.isConnected) element.title = title;
    });
    pausedTitles.clear();
    list.classList.remove('hints-paused');
  }
  function finishReorder() {
    reordering = false;
    suppressNavigationUntil = Date.now() + 250;
    setDragging(false);
    if (list.contains(document.activeElement) && document.activeElement.matches('.priority-handle')) {
      document.activeElement.blur();
    }
  }
  // 드롭 위치에 남은 마우스로는 힌트를 재표시하지 않고 다음 포인터 조작을 기다립니다.
  list.addEventListener('pointermove', () => {
    if (Date.now() >= suppressNavigationUntil) resumeRowHints();
  });
  list.addEventListener('pointerleave', resumeRowHints);
  list.addEventListener('keydown', resumeRowHints);

  // 상세는 가로 배치에서 프로필·트리 상단, 세로 배치에서 프로필 상단에 맞춥니다.
  const main = workspace.querySelector('main');
  const panel = host.querySelector('.priority-panel');
  let alignmentFrame = 0;
  function alignPanel() {
    alignmentFrame = 0;
    if (!opened || !pageVisible || window.innerWidth <= 700) return;
    const anchor = main.querySelector(
      '#home:not([hidden]) #grid, #detail:not([hidden]) .detail-layout',
    );
    if (!anchor) return;
    const panelMargin = parseFloat(getComputedStyle(panel).marginTop) || 0;
    const offset = Math.max(
      0,
      anchor.getBoundingClientRect().top -
        workspace.getBoundingClientRect().top -
        panelMargin,
    );
    const value = `${offset}px`;
    if (host.style.getPropertyValue('--priority-start-offset') !== value) {
      host.style.setProperty('--priority-start-offset', value);
    }
  }
  function scheduleAlignment() {
    if (!alignmentFrame) alignmentFrame = requestAnimationFrame(alignPanel);
  }
  const layoutObserver = new ResizeObserver(scheduleAlignment);
  layoutObserver.observe(main);
  const contentObserver = new MutationObserver(scheduleAlignment);
  contentObserver.observe(main, { childList: true, subtree: true });
  window.addEventListener('resize', scheduleAlignment);

  function setOpen(value) {
    opened = value;
    const visible = opened && pageVisible;
    workspace.classList.toggle('priority-open', visible);
    host.inert = !visible;
    host.setAttribute('aria-hidden', String(!visible));
    toggle.setAttribute('aria-expanded', String(visible));
    if (!visible) setDragging(false);
    scheduleAlignment();
  }
  function setDragging(value) {
    host.classList.toggle('is-dragging', value);
    if (!value) {
      dropzone.classList.remove('is-over');
      list
        .querySelectorAll('.drop-before,.drop-after')
        .forEach((item) => item.classList.remove('drop-before', 'drop-after'));
    }
  }
  function actionButton(action, label, text, disabled = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.textContent = text;
    button.disabled = disabled;
    return button;
  }
  const rowsById = new Map();
  function render() {
    const focused = list.contains(document.activeElement)
      ? document.activeElement
      : null;
    const focusId = focused?.closest('[data-priority-id]')?.dataset.priorityId;
    const focusAction = focused?.dataset.action;
    const ids = getPriorityIds();
    const rows = ids.map((id, index) => {
      const existing = rowsById.get(id);
      if (existing) return existing;
      const character = byId.get(id);
      const item = document.createElement('li');
      item.className = 'priority-item';
      item.dataset.priorityId = id;
      const complete = isTrainingComplete(id);
      item.classList.toggle('is-complete', complete);

      const handle = actionButton(
        'handle',
        `${character.name} 드래그하여 순서 변경`,
        '⠿',
      );
      handle.className = 'priority-handle';
      bindPriorityDragSource(handle, id, 'list');
      const rank = document.createElement('span');
      rank.className = 'priority-rank';
      rank.textContent = complete ? '' : `${index + 1}순위`;
      const portrait = createCharacterPortrait(
        character,
        characters.indexOf(character),
        { tagName: 'a' },
      );
      portrait.classList.add('priority-portrait');
      portrait.querySelectorAll('img').forEach((image) => {
        image.draggable = false;
      });
      const info = document.createElement('div');
      info.className = 'priority-info';
      const name = document.createElement('a');
      name.className = 'priority-name';
      name.textContent = character.name;
      for (const link of [portrait, name]) {
        link.classList.add('priority-detail-link');
        link.href = `#${encodeURIComponent(id)}`;
        link.draggable = false;
        link.title = `${character.name}의 상세페이지로 이동`;
        link.setAttribute('aria-label', `${character.name}로 이동`);
      }
      info.append(name, createTrainingProgress(character));
      const actions = document.createElement('div');
      actions.className = 'priority-actions';
      actions.append(
        actionButton('remove', `우선순위에서 ${character.name} 삭제`, '×'),
      );
      item.append(handle, rank, portrait, info, actions);
      rowsById.set(id, item);
      return item;
    });
    const retained = new Set(ids);
    for (const [id, row] of rowsById) {
      if (!retained.has(id)) {
        row.remove();
        rowsById.delete(id);
      }
    }
    rows.forEach((row, index) => {
      const complete = isTrainingComplete(ids[index]);
      row.classList.toggle('is-complete', complete);
      const rank = row.querySelector('.priority-rank');
      const label = complete ? '' : `${index + 1}순위`;
      if (rank.textContent !== label) rank.textContent = label;
      if (list.children[index] !== row)
        list.insertBefore(row, list.children[index] ?? null);
    });
    empty.hidden = ids.length > 0;
    toggle.textContent = `우선순위 ${ids.length}`;
    if (focusId && focusAction && !reordering) {
      const row = [...list.children].find(
        (item) => item.dataset.priorityId === focusId,
      );
      const target = row?.querySelector(`[data-action="${focusAction}"]`);
      (target && !target.disabled
        ? target
        : (row?.querySelector('[data-action="handle"]') ??
          host.querySelector('.priority-close'))
      ).focus();
    }
  }

  toggle.addEventListener('click', () => setOpen(!opened));
  host.querySelector('.priority-close').addEventListener('click', () => {
    setOpen(false);
    toggle.focus();
  });
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      toggle.focus();
    }
  });
  // 이미지와 이름의 기본 링크 이동만 허용하고, 드래그 직후의 클릭은 막습니다.
  list.addEventListener(
    'click',
    (event) => {
      if (!event.target.closest('.priority-detail-link')) return;
      if (Date.now() < suppressNavigationUntil) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    },
    true,
  );
  list.addEventListener('dragstart', () => {
    reordering = true;
    suppressNavigationUntil = Infinity;
    pauseRowHints();
    if (list.contains(document.activeElement)) document.activeElement.blur();
  });
  list.addEventListener('dragend', () => {
    finishReorder();
  });
  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    const row = button?.closest('[data-priority-id]');
    if (!row) return;
    const id = row.dataset.priorityId;
    if (button.dataset.action === 'remove') {
      removePriority(id);
    }
  });

  function dropPosition(event) {
    const row = event.target.closest('[data-priority-id]');
    if (!row) return { row: null, after: true };
    const rect = row.getBoundingClientRect();
    return { row, after: event.clientY >= rect.top + rect.height / 2 };
  }
  dropzone.addEventListener('dragover', (event) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragging(true);
    dropzone.classList.add('is-over');
    list
      .querySelectorAll('.drop-before,.drop-after')
      .forEach((item) => item.classList.remove('drop-before', 'drop-after'));
    const { row, after } = dropPosition(event);
    row?.classList.add(after ? 'drop-after' : 'drop-before');
  });
  dropzone.addEventListener('dragleave', (event) => {
    if (!dropzone.contains(event.relatedTarget)) setDragging(false);
  });
  dropzone.addEventListener('drop', (event) => {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    if (!byId.has(id)) return;
    suppressNavigationUntil = Date.now() + 250;
    event.preventDefault();
    const { row, after } = dropPosition(event);
    const targetId = row?.dataset.priorityId;
    const existing = getPriorityIds();
    if (
      existing.includes(id) &&
      event.dataTransfer.getData('application/x-priority-origin') !== 'list'
    ) {
      setDragging(false);

      return;
    }
    if (!existing.includes(id)) {
      addPriority(id);
    }
    if (targetId !== id) {
      const remaining = getPriorityIds().filter((value) => value !== id);
      const position = targetId
        ? remaining.indexOf(targetId) + Number(after)
        : remaining.length;
      movePriority(id, position);
    }
    finishReorder();
  });
  const unsubscribePriority = subscribePriority(render);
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
      layoutObserver.disconnect();
      contentObserver.disconnect();
      window.removeEventListener('resize', scheduleAlignment);
      cancelAnimationFrame(alignmentFrame);
      unsubscribePriority();
      pausedTitles.clear();
      rowsById.clear();
    },
  };
  return controller;
}
