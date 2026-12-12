import { getTrainingState, replaceTrainingState } from "../state/trainingState.js?v=20261207-3";
import { getPriorityIds, replacePriorityIds } from "../state/priorityState.js?v=20261207-3";
import { getTranscendenceState, replaceTranscendenceState } from "../state/transcendenceState.js?v=20261212-1";

const FORMAT = "character-archive-backup";

function validateBackup(value) {
  if (!value || value.format !== FORMAT || value.version !== 1 ||
      !value.training || typeof value.training !== "object" || Array.isArray(value.training) ||
      !Array.isArray(value.priority) || !value.priority.every((id) => typeof id === "string") ||
      !Object.values(value.training).every((ids) =>
        Array.isArray(ids) && ids.every((id) => typeof id === "string"))) {
    throw new Error("이 사이트에서 저장한 올바른 백업 JSON 파일을 선택해 주세요.");
  }
  if (Object.hasOwn(value, 'transcendence') &&
      (!value.transcendence || typeof value.transcendence !== 'object' || Array.isArray(value.transcendence) ||
       !Object.values(value.transcendence).every((level) => Number.isInteger(level) && level >= 0 && level <= 6))) {
    throw new Error('초월 단계가 올바르지 않은 백업 파일입니다.');
  }
  return value;
}

export function initBackupControls({ onImport }) {
  const input = document.getElementById("backup-file");
  const status = document.getElementById("backup-status");
  document.getElementById("backup-save").addEventListener("click", () => {
    const backup = {
      format: FORMAT,
      version: 1,
      savedAt: new Date().toISOString(),
      training: getTrainingState(),
      priority: getPriorityIds(),
      transcendence: getTranscendenceState(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `캐릭터-도감-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = "수련·초월 상태와 우선순위 JSON 파일을 저장했습니다.";
  });
  document.getElementById("backup-load").addEventListener("click", () => {
    input.value = "";
    input.click();
  });
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("5MB 이하의 백업 파일을 선택해 주세요.");
      let parsed;
      try { parsed = JSON.parse(await file.text()); }
      catch { throw new Error("JSON 파일을 읽을 수 없습니다. 백업 파일을 확인해 주세요."); }
      const backup = validateBackup(parsed);
      const hasTranscendence = Object.hasOwn(backup, 'transcendence');
      const message = hasTranscendence
        ? '현재 수련·초월 상태와 우선순위 리스트를 이 백업의 내용으로 교체할까요?'
        : '현재 수련 상태와 우선순위 리스트를 이 백업의 내용으로 교체할까요? 초월 상태는 유지됩니다.';
      if (!window.confirm(message)) return;
      replaceTrainingState(backup.training);
      replacePriorityIds(backup.priority);
      if (hasTranscendence) replaceTranscendenceState(backup.transcendence);
      onImport();
      status.textContent = hasTranscendence
        ? '수련·초월 상태와 우선순위를 불러왔습니다.'
        : '수련 상태와 우선순위를 불러왔습니다. 초월 상태는 유지했습니다.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      input.value = "";
    }
  });
}
