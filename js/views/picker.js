// A list to choose one thing from, in a dialog: dishes (grouped, searchable) and exercises.
import * as meals from "../meals.js";
import * as dishes from "../dishes.js";
import { esc } from "../html.js";

// groups = [[label, [{ id, name, hint? }]]]. `save(id)` stores the choice and returns a function to run after
// closing, or null when it could not be stored. Search and filters show only when there is much to choose from.
export function openPicker({ title, note, groups, current, save }) {
  const many = groups.length > 1;
  const search = groups.reduce((n, [, list]) => n + list.length, 0) > 12;
  const dialog = document.createElement("dialog");
  dialog.className = "food-dialog dish-picker";
  dialog.setAttribute("aria-label", `${title}, ${note}`);
  dialog.innerHTML = `<header class="dish-picker-header">
    <div><p class="note">${esc(note)}</p><h2>${esc(title)}</h2></div>
    <button type="button" class="btn-secondary" data-close>Stäng</button>
  </header>
  ${search ? `<label class="field">Sök<input type="search" placeholder="Sök på namn"></label>` : ""}
  ${many ? `<div class="dish-filters" role="group" aria-label="Kategorier">
    <button type="button" data-group="-1" aria-pressed="true">Alla</button>
    ${groups.map(([label], i) => `<button type="button" data-group="${i}" aria-pressed="false">${esc(label)}</button>`).join("")}
  </div>` : ""}
  <p class="field-error" role="alert" hidden></p>
  <div class="dish-picker-results"></div>`;
  const input = dialog.querySelector("input");
  const results = dialog.querySelector(".dish-picker-results");
  const error = dialog.querySelector("[role=alert]");
  let active = -1;
  let afterClose;
  function renderResults() {
    const query = (input?.value ?? "").trim().toLocaleLowerCase("sv");
    results.innerHTML = groups.map(([label, list], i) => {
      if (active !== -1 && active !== i) return "";
      const matches = list.filter((x) => x.name.toLocaleLowerCase("sv").includes(query));
      if (!matches.length) return "";
      return `<section>${many ? `<h3>${esc(label)}</h3>` : ""}${matches.map((x) => `
        <button type="button" class="dish-choice" data-dish="${esc(x.id)}"${x.id === current ? ' aria-current="true"' : ""}>
          <span>${esc(x.name)}</span>${x.id === current ? '<span class="dish-choice-state">✓ Vald</span>' : x.hint ? `<span class="note">${esc(x.hint)}</span>` : ""}
        </button>`).join("")}</section>`;
    }).join("") || '<p class="note">Inget matchar sökningen.</p>';
    results.scrollTop = 0;
  }
  input?.addEventListener("input", renderResults);
  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-close")) return dialog.close();
    if (button.dataset.group !== undefined) {
      dialog.querySelector('.dish-filters [aria-pressed="true"]').setAttribute("aria-pressed", "false");
      button.setAttribute("aria-pressed", "true");
      active = Number(button.dataset.group);
      renderResults();
    }
    if (button.dataset.dish === undefined) return;
    if (button.dataset.dish === current) return dialog.close();
    afterClose = save(button.dataset.dish);
    if (afterClose) return dialog.close();
    error.textContent = "Kunde inte byta. Försök igen.";
    error.hidden = false;
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    afterClose?.();
  }, { once: true });
  renderResults();
  document.body.append(dialog);
  dialog.showModal();
}

const byName = new Intl.Collator("sv").compare;

// Dishes as picker groups, by category; meat split into beef and pork. The family's dinner first.
export function dishGroups(options) {
  const groups = new Map();
  for (const dish of options.filter((d) => !d.family)) {
    const [category] = dishes.categoriesOf(dish);
    const subtype = category.id === "kott" && !dishes.categoryChoice(dish.id)
      ? meals.meatSubtype(dish.name) ?? dish.ingredients.map(([name]) => meals.meatSubtype(name)).find(Boolean)
      : null;
    const label = dish.slot === "frukost" ? "Frukost" : subtype ?? category.label;
    groups.set(label, [...(groups.get(label) ?? []), dish]);
  }
  const family = options.filter((d) => d.family);
  return [...(family.length ? [["Familjen", family]] : []),
    ...[...groups].sort(([a], [b]) => byName(a, b)).map(([label, list]) => [label, list.sort((a, b) => byName(a.name, b.name))])];
}
