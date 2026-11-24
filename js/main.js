import { initBackupControls } from "./components/backupControls.js?v=20261124-1";
import { route } from "./router.js?v=20261124-1";
import { initPriorityPanel } from "./components/priorityPanel.js?v=20261124-1";

initPriorityPanel({
  workspace: document.getElementById("workspace"),
  host: document.getElementById("priority-panel"),
  toggle: document.getElementById("priority-toggle"),
});

window.addEventListener("hashchange", () => route({ focus: true }));

initBackupControls({ onImport: () => route() });
route();
