export function renderCharacterFilters(container, groups, selected, onChange) {
  container.replaceChildren();

  for (const group of groups) {
    const row = document.createElement("div");
    row.className = "filter-row";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", group.label);

    const label = document.createElement("span");
    label.className = "filter-label";
    label.textContent = `${group.label} :`;
    const options = document.createElement("div");
    options.className = "filter-options";

    for (const option of group.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-button";
      button.dataset.filterGroup = group.key;
      button.dataset.filterValue = option.value;
      button.setAttribute("aria-label", option.label);
      button.setAttribute("aria-pressed", String(selected[group.key].has(option.value)));
      button.title = option.label;

      const image = document.createElement("img");
      image.src = option.image;
      image.alt = "";
      image.width = 16;
      image.height = 16;
      button.append(image);
      if (group.showLabel) {
        const text = document.createElement("span");
        text.textContent = option.label;
        button.append(text);
      }

      button.addEventListener("click", () => {
        const values = selected[group.key];
        if (values.has(option.value)) values.delete(option.value);
        else values.add(option.value);
        button.setAttribute("aria-pressed", String(values.has(option.value)));
        onChange();
      });
      options.append(button);
    }
    row.append(label, options);
    container.append(row);
  }
}
