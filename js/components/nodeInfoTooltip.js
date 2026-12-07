import {
  getActiveNodeIds,
  subscribeTraining,
} from '../state/trainingState.js?v=20261207-3';
import { renderMaterialList } from './materialList.js?v=20261207-3';

let tooltip;
let anchor = null;
let refresh = () => {};
let detach = () => {};
let dismissTimer;

function cancelDismiss() {
  clearTimeout(dismissTimer);
  dismissTimer = null;
}

function scheduleDismiss() {
  cancelDismiss();
  const leaving = anchor;
  dismissTimer = setTimeout(() => {
    dismissTimer = null;
    // 이전 노드의 이탈 예약이 새 노드의 설명을 닫지 않도록 합니다.
    if (anchor !== leaving) return;
    if (anchor?.matches(':hover') || tooltip?.matches(':hover')) return;
    hide();
  }, 120);
}

function hide() {
  cancelDismiss();
  anchor?.removeAttribute('aria-describedby');
  anchor = null;
  if (tooltip) tooltip.hidden = true;
}

// 같은 설명 항목의 숫자만 비교하며 문구가 다른 항목은 색상을 표시하지 않습니다.
export function renderComparedDescription(
  container,
  description,
  baseline = '',
) {
  const previous = baseline.split('\n');
  container.replaceChildren();
  description.split('\n').forEach((line, index) => {
    if (index) container.append(document.createTextNode('\n'));
    const oldLine = previous[index] ?? '';
    const sameField =
      line.replace(/\d+(?:\.\d+)?/g, '#') ===
      oldLine.replace(/\d+(?:\.\d+)?/g, '#');
    const oldNumbers = [...oldLine.matchAll(/\d+(?:\.\d+)?/g)].map((match) =>
      Number(match[0]),
    );
    let offset = 0;
    let numberIndex = 0;
    for (const match of line.matchAll(/\d+(?:\.\d+)?/g)) {
      container.append(
        document.createTextNode(line.slice(offset, match.index)),
      );
      const old = oldNumbers[numberIndex++];
      const value = Number(match[0]);
      if (sameField && old !== undefined && value !== old) {
        const span = document.createElement('span');
        span.className =
          value > old ? 'skill-value-increase' : 'skill-value-decrease';
        span.textContent = match[0];
        span.title = `현재 활성 스킬 수치: ${old}`;
        span.setAttribute(
          'aria-label',
          `${match[0]} (${old}에서 ${value > old ? '증가' : '감소'})`,
        );
        container.append(span);
      } else container.append(document.createTextNode(match[0]));
      offset = match.index + match[0].length;
    }
    container.append(document.createTextNode(line.slice(offset)));
  });
}

function ensureTooltip() {
  if (tooltip) return;
  tooltip = document.createElement('div');
  tooltip.id = 'node-info-tooltip';
  tooltip.className = 'node-info-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  document.body.append(tooltip);
  tooltip.addEventListener('pointerenter', cancelDismiss);
  tooltip.addEventListener('pointerleave', (event) => {
    if (anchor?.contains(event.relatedTarget)) cancelDismiss();
    else scheduleDismiss();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });
  window.addEventListener('hashchange', hide);
  window.addEventListener('resize', hide);
  window.addEventListener(
    'scroll',
    (event) => {
      if (!tooltip.contains(event.target)) hide();
    },
    true,
  );
  document.addEventListener('pointerdown', (event) => {
    if (!anchor?.contains(event.target) && !tooltip.contains(event.target))
      hide();
  });
}

export function bindNodeInfoTooltip(container, characterId, treeData) {
  detach();
  hide();
  ensureTooltip();
  const nodes = new Map(treeData.nodes.map((node) => [node.id, node]));
  refresh = () => {
    if (!anchor?.isConnected) {
      hide();
      return;
    }
    const node = nodes.get(anchor.dataset.node);
    if (!node) return;
    const active = getActiveNodeIds(characterId);
    const currentSkill = treeData.nodes
      .filter((item) => item.scope === 'skill' && active.has(item.id))
      .sort((a, b) => b.skillLevel - a.skillLevel)[0];
    const title = document.createElement('strong');
    title.textContent = node.infoTitle ?? node.name;
    const description = document.createElement('p');
    description.className = 'node-info-description';
    renderComparedDescription(
      description,
      node.description ?? '',
      node.scope === 'skill' ? currentSkill?.description : '',
    );
    const materials = document.createElement('div');
    materials.className = 'node-info-materials';
    renderMaterialList(materials, node.materials ?? [], '');
    const kind = document.createElement('div');
    kind.className = 'node-info-kind';
    kind.textContent = node.kind;
    tooltip.replaceChildren(kind, title, description, materials);
    tooltip.hidden = false;
    anchor.setAttribute('aria-describedby', tooltip.id);
    const rect = anchor.getBoundingClientRect();
    const bounds = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(rect.right - bounds.width, innerWidth - bounds.width - 8))}px`;
    tooltip.style.top = `${rect.bottom + bounds.height + 8 <= innerHeight ? rect.bottom + 8 : Math.max(8, rect.top - bounds.height - 8)}px`;
  };
  const show = (event) => {
    const button = event.target.closest('[data-node]');
    if (!button || button.dataset.node === treeData.initialNodeId) return;
    cancelDismiss();
    if (anchor !== button) {
      hide();
      anchor = button;
    }
    refresh();
  };
  const leave = (event) => {
    // 트리 배경이나 이미 떠난 노드에서 버블링된 이벤트는 무시합니다.
    if (!anchor?.contains(event.target)) return;
    if (anchor.contains(event.relatedTarget) || tooltip.contains(event.relatedTarget)) {
      cancelDismiss();
      return;
    }
    scheduleDismiss();
  };
  container.addEventListener('pointerover', show);
  container.addEventListener('focusin', show);
  container.addEventListener('pointerout', leave);
  container.addEventListener('focusout', leave);
  detach = () => {
    cancelDismiss();
    container.removeEventListener('pointerover', show);
    container.removeEventListener('focusin', show);
    container.removeEventListener('pointerout', leave);
    container.removeEventListener('focusout', leave);
  };
}

subscribeTraining(() => refresh());
