import { elements, roles } from "./nodeData.js?v=20261124-1";

export const filterGroups = [
  {
    key: "role",
    label: "클래스",
    showLabel: true,
    options: [
      ["knight", "Knight"],
      ["shooter", "Archer"],
      ["mage", "Wizard"],
      ["healer", "Healer"],
    ].map(([value, image]) => ({
      value,
      label: roles[value].name,
      image: `./images/class/class_${image}.png`,
    })),
  },
  {
    key: "element",
    label: "속성",
    showLabel: false,
    options: [
      ["chaos", "Chaos"],
      ["electric", "Shock"],
      ["water", "Water"],
      ["fire", "Fire"],
      ["grass", "Nature"],
      ["light", "Radiance"],
      ["holy", "Divinity"],
    ].map(([value, image]) => ({
      value,
      label: elements[value].name,
      image: `./images/type/type_${image}.png`,
    })),
  },
];
