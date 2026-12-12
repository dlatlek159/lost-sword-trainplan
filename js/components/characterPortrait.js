import { createTranscendenceBadge } from './transcendence.js?v=20261212-4';

// 목록과 상세에서 같은 이미지 UI를 재사용합니다.
export function createCharacterPortrait(
  character,
  index,
  { tagName = 'div', showTranscendence = false } = {},
) {
  const portrait = document.createElement(tagName);
  portrait.className = `portrait rarity-${character.stars}`;
  portrait.innerHTML = `
    <span class="placeholder">
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" aria-hidden="true">
        <rect x="6" y="6" width="36" height="36" rx="5" />
        <circle cx="18" cy="18" r="4" />
        <path d="m7 35 12-11 8 7 7-6 8 9" />
      </svg>
      <span></span>
    </span>
  `;

  if (character.image) {
    const image = document.createElement('img');
    image.alt = character.name;
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = character.image;
    portrait.append(image);
  }

  if (showTranscendence) {
    portrait.append(createTranscendenceBadge(character));
  }

  return portrait;
}
