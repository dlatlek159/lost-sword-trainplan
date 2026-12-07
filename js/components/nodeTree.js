import { getTrainingIcon } from "../data/trainingIcons.js?v=20261207-3";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
let tooltipSequence = 0;

export function renderNodeTree(
  container,
  treeData,
  {
    onSelect = () => {},
    startContent = null,
    startLabel = "",
    initialActiveNodeIds = [treeData.initialNodeId ?? treeData.nodes[0]?.id],
    onStateChange = () => {},
    getSummary = null,
  } = {},
) {
  const { nodes, edges, height = 790 } = treeData;
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const buttons = new Map();
  const activeNodeIds = new Set(initialActiveNodeIds);
  const parents = new Map(nodes.map((node) => [node.id, []]));
  const children = new Map(nodes.map((node) => [node.id, []]));
  const connectionPaths = [];
  const startNodeId = treeData.initialNodeId ?? nodes[0]?.id;
  const tooltip = document.createElement("span");
  tooltip.id = `node-summary-${++tooltipSequence}`;
  tooltip.className = "node-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.addEventListener("click", (event) => event.stopPropagation());
  let selectedNodeId = null;

  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("class", "connections");
  svg.setAttribute("viewBox", `0 0 1000 ${height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");

  for (const [fromId, toId] of edges) {
    const from = nodesById.get(fromId);
    const to = nodesById.get(toId);
    parents.get(toId).push(fromId);
    children.get(fromId).push(toId);
    const middleY = (from.y + to.y) / 2;
    const path = document.createElementNS(SVG_NAMESPACE, "path");
    path.setAttribute(
      "d",
      `M ${from.x * 10} ${from.y} C ${from.x * 10} ${middleY}, ${to.x * 10} ${middleY}, ${to.x * 10} ${to.y}`,
    );
    svg.append(path);
    connectionPaths.push({ fromId, toId, path });
  }

  function getActiveEffects() {
    const totals = new Map();
    for (const node of nodes) {
      if (!activeNodeIds.has(node.id)) continue;
      for (const effect of node.effects ?? []) {
        const key = JSON.stringify([effect.stat, effect.unit]);
        const total = totals.get(key) ?? { ...effect, amount: 0 };
        total.amount += effect.amount;
        totals.set(key, total);
      }
    }
    return [...totals.values()].map((effect) => ({
      ...effect,
      amount: Number(effect.amount.toFixed(6)),
    }));
  }

  function updateTooltip() {
    if (getSummary) {
      const sections = getSummary();
      tooltip.replaceChildren();
      for (const section of sections) {
        const group = document.createElement("span");
        group.className = "node-tooltip-section";
        const title = document.createElement("span");
        title.className = "node-tooltip-title";
        title.textContent = section.title;
        group.append(title);
        for (const text of section.lines.length ? section.lines : ["없음"]) {
          const line = document.createElement("span");
          line.className = "node-tooltip-effect";
          line.textContent = text;
          group.append(line);
        }
        tooltip.append(group);
      }
      return;
    }
    const title = document.createElement("span");
    title.className = "node-tooltip-title";
    title.textContent = "활성 노드 효과 합계";
    const effects = getActiveEffects();
    const lines = effects.map(({ stat, amount, unit }) => {
      const line = document.createElement("span");
      line.className = "node-tooltip-effect";
      line.textContent = `· ${stat} ${amount >= 0 ? "+" : ""}${amount}${unit}`;
      return line;
    });
    if (!lines.length) {
      const empty = document.createElement("span");
      empty.textContent = "활성화된 능력치가 없습니다.";
      lines.push(empty);
    }
    tooltip.replaceChildren(title, ...lines);
  }

  // 합류 개수나 위치를 하드코딩하지 않고 모든 선행 경로를 역으로 탐색합니다.
  // Set으로 중복 합산을 방지하고, 순환 연결이 있더라도 탐색을 종료합니다.
  function activateAncestors(nodeId) {
    const pending = [nodeId];
    const visited = new Set();
    while (pending.length) {
      const id = pending.pop();
      if (visited.has(id)) continue;
      visited.add(id);
      activeNodeIds.add(id);
      pending.push(...parents.get(id));
    }
  }

  // 선행 조건이 사라지면 그 조건에 의존하는 모든 하위 노드도 비활성화합니다.
  // 다른 가지의 선행 노드들은 그대로 유지합니다.
  function deactivateDescendants(nodeId) {
    const pending = [nodeId];
    const visited = new Set();
    while (pending.length) {
      const id = pending.pop();
      if (visited.has(id)) continue;
      visited.add(id);
      activeNodeIds.delete(id);
      pending.push(...children.get(id));
    }
  }

  // 활성 노드 집합과 마지막으로 설명을 확인한 노드를 별도로 관리합니다.
  function selectNode(nodeId) {
    const node = nodesById.get(nodeId);
    if (!node) return;

    selectedNodeId = nodeId;
    if (activeNodeIds.has(nodeId)) {
      deactivateDescendants(nodeId);
    } else {
      activateAncestors(nodeId);
    }
    onStateChange(new Set(activeNodeIds));
    updateState();
    onSelect(node);
  }

  function toggleClass(element, name, value) {
    if (element.classList.contains(name) !== value) element.classList.toggle(name, value);
  }
  function updateState() {
    buttons.forEach((button, id) => {
      const pressed = String(activeNodeIds.has(id));
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
      toggleClass(button, "is-selected", id === selectedNodeId && activeNodeIds.has(id));
    });
    connectionPaths.forEach(({ fromId, toId, path }) => {
      toggleClass(path, "is-active", activeNodeIds.has(fromId) && activeNodeIds.has(toId));
    });
    const start = buttons.get(startNodeId);
    if (start?.matches(':hover, :focus-visible') && !start.classList.contains('tooltip-dismissed')) updateTooltip();
  }

  for (const node of nodes) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = node.hub ? "node hub" : "node";
    button.dataset.node = node.id;
    button.style.left = `${node.x}%`;
    button.style.top = `${node.y}px`;
    button.setAttribute("aria-pressed", "false");

    const kind = document.createElement("span");
    kind.className = "kind";
    kind.textContent = node.kind;
    const name = document.createElement("strong");
    name.textContent = node.name;
    const value = document.createElement("span");
    value.className = "value";
    value.textContent = node.value;
    button.append(kind, name, value);

    if (node.id !== startNodeId) {
      button.classList.add("icon-node");
      button.setAttribute("aria-label", `${node.kind} · ${node.infoTitle ?? `${node.name} ${node.value}`}`);
      const iconPath = getTrainingIcon(node);
      if (iconPath) {
        const icon = document.createElement("img");
        icon.src = iconPath;
        icon.alt = "";
        icon.className = "training-node-icon";
        icon.draggable = false;
        button.replaceChildren(icon);
      } else {
        // 자료 미정인 노드도 클릭 및 툴팁으로 확인할 수 있도록 유지합니다.
        const placeholder = document.createElement("span");
        placeholder.textContent = "?";
        placeholder.setAttribute("aria-hidden", "true");
        button.replaceChildren(placeholder);
      }
    }

    if (node.id === startNodeId) {
      if (startContent) {
        button.replaceChildren(startContent);
        button.classList.add("portrait-node");
      }
      button.setAttribute("aria-label", startLabel || `${node.kind} ${node.name} ${node.value}`);
      button.setAttribute("aria-describedby", tooltip.id);
      button.append(tooltip);
      const restoreTooltip = () => {
        button.classList.remove("tooltip-dismissed");
        updateTooltip();
      };
      button.addEventListener("mouseenter", restoreTooltip);
      button.addEventListener("focus", restoreTooltip);
    }

    button.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        buttons.get(startNodeId)?.classList.add("tooltip-dismissed");
      }
    });

    button.addEventListener("click", () => selectNode(node.id));
    buttons.set(node.id, button);
  }

  container.style.height = `${height}px`;
  container.replaceChildren(svg, ...buttons.values());
  updateState();
  if (nodesById.has(startNodeId)) onSelect(nodesById.get(startNodeId));

  return {
    selectNode,
    getSelectedNodeId: () => selectedNodeId,
    getActiveNodeIds: () => [...activeNodeIds],
    getActiveEffects,
  };
}
