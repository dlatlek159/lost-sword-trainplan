// 노드별 재화와 남은 재화 합계에 같은 아이콘 표시를 사용합니다.
export function renderMaterialList(container, materials, label) {
  container.replaceChildren(document.createTextNode(label));
  for (const material of materials) {
    const item = document.createElement('span');
    item.className = 'node-material';
    item.dataset.material = material.id;
    item.title = material.name;
    const icon = document.createElement('img');
    icon.src = material.image;
    icon.alt = material.name;
    icon.width = 24;
    icon.height = 24;
    item.append(icon, document.createTextNode(` × ${material.count}`));
    container.append(item);
  }
}
