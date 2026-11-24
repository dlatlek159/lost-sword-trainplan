import { characters } from "./data/characters.js?v=20261124-1";
import { renderCharacterList } from "./pages/characterList.js?v=20261124-1";
import { renderCharacterDetail } from "./pages/characterDetail.js?v=20261124-1";
import { setPriorityPageVisible } from "./components/priorityPanel.js?v=20261124-1";

export function route({ focus = false } = {}) {
  let id = window.location.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // 잘못된 인코딩은 아래의 존재하지 않는 ID 처리로 목록에 돌려보냅니다.
  }
  const character = characters.find((item) => item.id === id);
  const home = document.getElementById("home");
  const detail = document.getElementById("detail");

  if (id && !character) {
    // 잘못된 ID는 기록을 추가하지 않고 목록 주소로 되돌립니다.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  document.getElementById("backup-controls").hidden = Boolean(character);
  document.getElementById("backup-status").textContent = "";
  home.hidden = Boolean(character);
  detail.hidden = !character;
  setPriorityPageVisible(true);

  if (character) {
    renderCharacterDetail(detail, character.id);
  } else {
    detail.replaceChildren();
    renderCharacterList(home);
  }

  document.title = character
    ? `${character.name} 옵션 트리 · 캐릭터 도감`
    : "캐릭터 도감 · 옵션 트리";

  if (focus) {
    window.scrollTo(0, 0);
    (character ? detail : home).querySelector("h1").focus({ preventScroll: true });
  }
}
