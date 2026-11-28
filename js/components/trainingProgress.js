import { getTrainingProgress, subscribeTraining } from '../state/trainingState.js?v=20261128-7';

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

function showTooltip(button) {
  ensureTooltip();
  clearTimeout(hideTimer);
  if (trigger !== button) hideTooltip();
  trigger = button;
  const progress = getTrainingProgress(button.dataset.trainingCharacter);
  const title = document.createElement('strong');
  title.textContent = '수련 진행 상태';
  const note = document.createElement('p');
  note.className = 'training-progress-note';
  note.textContent = '별은 기본 성급이 아닌 수련 진행도를 나타냅니다.';
  const rows = progress.details.map((stage) => {
    const row = document.createElement('div');
    row.className = `training-progress-row ${stage.complete ? 'is-complete' : stage.active ? 'is-progressing' : ''}`;
    row.classList.toggle('awakening-start', stage.label === '각성 수련');
    for (const value of [stage.label, `${stage.active}/${stage.total}`, stage.complete ? '완료' : stage.active ? '진행 중' : '']) {
      const cell = document.createElement('span');
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  });
  const total = document.createElement('div');
  total.className = 'training-progress-total';
  total.textContent = `전체 진행 상태 ${progress.active}/${progress.total}`;
  tooltip.replaceChildren(title, note, ...rows, total);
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
  button.replaceChildren(...progress.stars.map(createStar));
  button.setAttribute('aria-label', `${button.dataset.characterName} 수련 진행 상태 ${progress.active}/${progress.total}${progress.complete ? ', 각성 완료' : ''}`);
}

export function createTrainingProgress(character) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'training-progress';
  button.dataset.trainingCharacter = character.id;
  button.dataset.characterName = character.name;
  button.setAttribute('aria-expanded', 'false');
  button.draggable = false;
  update(button);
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
subscribeTraining(() => {
  document.querySelectorAll('.training-progress').forEach(update);
  if (trigger?.isConnected) showTooltip(trigger);
  else hideTooltip();
});
