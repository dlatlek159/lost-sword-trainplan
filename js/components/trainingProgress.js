import { renderMaterialList } from './materialList.js?v=20261207-3';
import { getTrainingProgress, getTrainingTooltipSummary, subscribeTraining } from '../state/trainingState.js?v=20261207-3';

const NS = 'http://www.w3.org/2000/svg';
const STAR_PATH = 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z';
let sequence = 0;
let tooltip;
let trigger = null;
let pinned = false;
let hideTimer;

function svgElement(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function createStar({ normal, awakening }) {
  const svg = svgElement('svg', {
    viewBox: '0 0 24 24', width: 24, height: 24,
    'aria-hidden': 'true', 'stroke-width': 2,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    class: 'training-star lucide lucide-star preview-icon',
  });
  const id = `training-star-${++sequence}`;
  const gradient = svgElement('linearGradient', { id, x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
  const stops = awakening > 0
    ? [[0, 'awakening'], [awakening, 'awakening'], [awakening, 'normal'], [1, 'normal']]
    : [[0, 'normal'], [normal, 'normal'], [normal, 'inactive'], [1, 'inactive']];
  for (const [offset, color] of stops) {
    const stop = svgElement('stop', { offset: `${offset * 100}%` });
    stop.style.stopColor = `var(--training-${color})`;
    gradient.append(stop);
  }
  const defs = svgElement('defs');
  defs.append(gradient);
  const path = svgElement('path', { d: STAR_PATH, fill: `url(#${id})`, stroke: `url(#${id})` });
  svg.append(defs, path);
  return svg;
}

function hideTooltip() {
  clearTimeout(hideTimer);
  trigger?.removeAttribute('aria-describedby');
  trigger?.setAttribute('aria-expanded', 'false');
  trigger = null;
  pinned = false;
  if (tooltip) tooltip.hidden = true;
}

function scheduleHide() {
  if (!pinned) hideTimer = setTimeout(hideTooltip, 120);
}

function ensureTooltip() {
  if (tooltip) return;
  tooltip = document.createElement('div');
  tooltip.id = 'training-progress-tooltip';
  tooltip.className = 'training-progress-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  document.body.append(tooltip);
  tooltip.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  tooltip.addEventListener('pointerleave', scheduleHide);
  document.addEventListener('pointerdown', (event) => {
    if (!trigger?.contains(event.target) && !tooltip.contains(event.target)) hideTooltip();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && trigger) { event.stopPropagation(); hideTooltip(); }
  }, true);
  window.addEventListener('scroll', (event) => {
    if (!tooltip.contains(event.target)) hideTooltip();
  }, true);
  window.addEventListener('resize', hideTooltip);
  window.addEventListener('hashchange', hideTooltip);
  new MutationObserver(() => {
    if (trigger && (!trigger.isConnected || !trigger.getClientRects().length)) hideTooltip();
  }).observe(document.body, { childList: true, subtree: true });
}

function summaryRow(label, value) {
  const row = document.createElement('div');
  row.className = 'training-summary-row';
  for (const text of [label, value]) {
    const span = document.createElement('span');
    span.textContent = text;
    row.append(span);
  }
  return row;
}

function progressBar(value, max, label) {
  const bar = document.createElement('progress');
  bar.className = 'training-summary-bar';
  bar.max = max || 1;
  bar.value = value;
  bar.setAttribute('aria-label', label);
  return bar;
}

export function renderTrainingSummary(container, character, { includeTotal = true, includeTitle = true } = {}) {
  const progress = getTrainingProgress(character.id);
  const title = document.createElement('strong');
  title.textContent = `${character.name} 수련 진행 상태`;
  const summary = getTrainingTooltipSummary(character.id);
  const section = document.createElement('section');
  section.className = 'training-current';
  section.append(summaryRow(`현재: ${summary.label}`, `${summary.active} / ${summary.total}`));
  section.append(progressBar(summary.active, summary.total, '현재 구간 진행도'));
  for (const checkpoint of summary.checkpoints) {
    const row = summaryRow(checkpoint.label, checkpoint.complete ? '✓ 완료' : '미완료');
    row.classList.add('training-checkpoint');
    row.classList.toggle('is-complete', checkpoint.complete);
    section.append(row);
  }
  const content = includeTitle ? [title, section] : [section];
  if (summary.nextGlobal) {
    const next = document.createElement('section');
    next.className = 'training-next-global';
    const heading = document.createElement('strong');
    heading.textContent = '다음 전역 스탯까지';
    const target = summaryRow(`목표: ${summary.nextGlobal.label}`, `${summary.nextGlobal.remaining}개 노드 남음`);
    const materials = document.createElement('div');
    materials.className = 'training-next-materials';
    renderMaterialList(materials, summary.nextGlobal.materials, '');
    next.append(heading, target, materials);
    content.push(next);
  }
  if (includeTotal) {
  const total = document.createElement('section');
  total.className = 'training-progress-total';
  const percent = progress.total ? progress.active / progress.total * 100 : 0;
  const percentText = document.createElement('p');
  percentText.className = 'training-progress-percent';
  percentText.textContent = `${Number(percent.toFixed(1))}% 완료`;
  total.append(summaryRow('전체 수련 진행도', `${progress.active} / ${progress.total}`),
    progressBar(progress.active, progress.total, '전체 수련 진행도'), percentText);
  content.push(total);
  }
  container.replaceChildren(...content);
}

function showTooltip(button) {
  ensureTooltip();
  clearTimeout(hideTimer);
  if (trigger !== button) hideTooltip();
  trigger = button;
  renderTrainingSummary(tooltip, { id: button.dataset.trainingCharacter, name: button.dataset.characterName });
  tooltip.hidden = false;
  button.setAttribute('aria-describedby', tooltip.id);
  button.setAttribute('aria-expanded', 'true');
  const rect = button.getBoundingClientRect();
  const bounds = tooltip.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.right - bounds.width, window.innerWidth - bounds.width - 8));
  const top = rect.bottom + bounds.height + 8 <= window.innerHeight
    ? rect.bottom + 8 : Math.max(8, rect.top - bounds.height - 8);
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function update(button) {
  const progress = getTrainingProgress(button.dataset.trainingCharacter);
  if (!button.children.length) button.append(...progress.stars.map(createStar));
  else progress.stars.forEach(({ normal, awakening }, index) => {
    const stops = awakening > 0
      ? [[0, 'awakening'], [awakening, 'awakening'], [awakening, 'normal'], [1, 'normal']]
      : [[0, 'normal'], [normal, 'normal'], [normal, 'inactive'], [1, 'inactive']];
    button.children[index].querySelectorAll('stop').forEach((stop, stopIndex) => {
      const [offset, color] = stops[stopIndex];
      const value = `${offset * 100}%`;
      const fill = `var(--training-${color})`;
      if (stop.getAttribute('offset') !== value) stop.setAttribute('offset', value);
      if (stop.style.stopColor !== fill) stop.style.stopColor = fill;
    });
  });
  button.setAttribute('aria-label', `${button.dataset.characterName} 수련 진행 상태 ${progress.active}/${progress.total}${progress.complete ? ', 각성 완료' : ''}`);
}

export function createTrainingProgress(character, { interactive = true } = {}) {
  const button = document.createElement(interactive ? 'button' : 'span');
  if (interactive) button.type = 'button';
  else button.setAttribute('role', 'img');
  button.className = 'training-progress';
  button.dataset.trainingCharacter = character.id;
  button.dataset.characterName = character.name;
  button.draggable = false;
  update(button);
  if (!interactive) return button;
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') showTooltip(button);
  });
  button.addEventListener('pointerleave', scheduleHide);
  button.addEventListener('focus', () => showTooltip(button));
  button.addEventListener('blur', hideTooltip);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (trigger === button && pinned) hideTooltip();
    else { showTooltip(button); pinned = true; }
  });
  button.addEventListener('dragstart', (event) => { event.preventDefault(); event.stopPropagation(); });
  return button;
}

// 살아 있는 컴포넌트만 갱신하므로 페이지 교체 시 구독이 누적되지 않습니다.
subscribeTraining((characterId) => {
  const selector = characterId
    ? `.training-progress[data-training-character="${CSS.escape(characterId)}"]`
    : '.training-progress';
  document.querySelectorAll(selector).forEach(update);
  if (trigger && !trigger.isConnected) hideTooltip();
  else if (trigger && (!characterId || trigger.dataset.trainingCharacter === characterId)) showTooltip(trigger);
});
