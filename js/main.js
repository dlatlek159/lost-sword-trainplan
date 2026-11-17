import { route } from "./router.js?v=20261117-5";
import { initPriorityPanel } from "./components/priorityPanel.js?v=20261117-5";

initPriorityPanel({
  workspace: document.getElementById("workspace"),
  host: document.getElementById("priority-panel"),
  toggle: document.getElementById("priority-toggle"),
});

window.addEventListener("hashchange", () => route({ focus: true }));

route();
