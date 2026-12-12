import {
  getTranscendenceLevel,
  setTranscendenceLevel,
  subscribeTranscendence,
} from '../state/transcendenceState.js?v=20261212-1';

const NS = 'http://www.w3.org/2000/svg';
function svgElement(tag, attributes) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}
function diamond() {
  const svg = svgElement('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(svgElement('path', { d: 'M12 2 22 12 12 22 2 12Z', class: 'transcendence-diamond' }));
  return svg;
}
function update(element) {
  const level = getTranscendenceLevel(element.dataset.transcendenceCharacter);
  const label = level === 6 ? '각성' : `T${level}`;
  element.classList.toggle('is-awakened', level === 6);
  element.classList.toggle('has-transcendence', level > 0);
  element.setAttribute('aria-label', `${element.dataset.characterName} 초월 ${label}`);
  if (element.dataset.transcendenceView === 'control') {
    for (const button of element.children) {
      const stage = Number(button.dataset.stage);
      button.classList.toggle('is-filled', stage <= level);
      button.setAttribute('aria-pressed', String(stage <= level));
      const next = nextLevel(level, stage);
      button.title = `초월 ${next === 6 ? '각성' : `T${next}`}으로 변경`;
      button.setAttribute('aria-label', button.title);
    }
  } else {
    element.title = `초월 ${label}`;
    element.querySelector('text').textContent = String(level);
    element.querySelector('text').style.display = level === 6 ? 'none' : '';
    element.querySelector('.transcendence-spark').style.display = level === 6 ? '' : 'none';
  }
}
function nextLevel(current, stage) {
  if (stage === 5) return current === 5 ? 6 : 5;
  return current === stage ? stage - 1 : stage;
}
function identify(element, character, view) {
  element.dataset.transcendenceCharacter = character.id;
  element.dataset.characterName = character.name;
  element.dataset.transcendenceView = view;
}

export function createTranscendenceControl(character) {
  const group = document.createElement('div');
  group.className = 'transcendence-control';
  group.setAttribute('role', 'group');
  identify(group, character, 'control');
  for (let stage = 1; stage <= 5; stage++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'transcendence-step';
    button.dataset.stage = stage;
    button.append(diamond());
    button.addEventListener('click', () => {
      setTranscendenceLevel(character.id, nextLevel(getTranscendenceLevel(character.id), stage));
    });
    group.append(button);
  }
  update(group);
  return group;
}

export function createTranscendenceBadge(character) {
  const badge = document.createElement('span');
  badge.className = 'transcendence-badge';
  badge.setAttribute('role', 'img');
  identify(badge, character, 'badge');
  const svg = diamond();
  svg.append(svgElement('text', { x: 12, y: 12.5, 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
  svg.append(svgElement('path', { d: 'M12 5 14.2 9.8 19 12 14.2 14.2 12 19 9.8 14.2 5 12 9.8 9.8Z', class: 'transcendence-spark' }));
  badge.append(svg);
  update(badge);
  return badge;
}

subscribeTranscendence((characterId) => {
  const selector = characterId
    ? `[data-transcendence-character="${CSS.escape(characterId)}"]`
    : '[data-transcendence-character]';
  document.querySelectorAll(selector).forEach(update);
});
