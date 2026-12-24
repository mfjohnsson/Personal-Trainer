// Weekly meal plan: dish catalog and planner. No DOM, no storage.
// A day is three meals: breakfast, lunch, dinner. The menu is fixed: the same breakfast every day, one lunch
// Monday to Thursday and one Friday to Sunday, and "Familjens middag" (no recipe, an ordinary portion).
// Amounts stand still: a dish has the same size every day, worked out once so that an ordinary day reaches
// the protein and calorie targets (sizeMain). Protein comes first: every ingredient is part of the dish's
// protein (meat, fish, eggs...) or a side (rice, potatoes, vegetables...). When lunch can't bring enough
// protein at a sensible size, a top-up is planned. Eating something else changes that meal and nothing more.
import { measureOf, toMeasure } from "./foods.js";

export const SLOTS = [
  { id: "frukost", label: "Frukost" },
  { id: "lunch", label: "Lunch" },
  { id: "middag", label: "Middag" },
];
// Meals a dish can belong to. "mellanmal" holds the top-ups (and the snacks of weeks planned before the
// three-meal days, which still show as "Mellanmål").
const DISH_SLOTS = ["frukost", "lunch", "mellanmal", "middag"];
const SLOT_LABELS = { frukost: "Frukost", lunch: "Lunch", middag: "Middag", mellanmal: "Mellanmål" };
export const slotLabel = (slot) => SLOT_LABELS[slot] ?? slot;

const KOTT = "Kött och fisk", MEJERI = "Mejeri och ägg", BROD = "Bröd och spannmål", GRONT = "Frukt och grönt", SKAFFERI = "Skafferi";
const g = (name, amount, cat) => [name, amount, "g", cat];
const dish = (id, name, kcal, protein, fat, carbs, ingredients) => ({ id, name, kcal, protein, fat, carbs, ingredients });
// A dish that can also be made with water instead of milk: same protein powder, fewer calories. Numbers
// from Livsmedelsverket's database, checked by tools/foods-test.mjs.
const withWater = (d, kcal, protein, fat, carbs, ingredients) => ({ ...d, water: { kcal, protein, fat, carbs, ingredients } });
// Built in but not offered until the user turns it on.
const off = (d) => ({ ...d, hidden: true });

// What kind of lunch or dinner a dish is; "snabb" is also a category in the lists.
export const KINDS = [
  { id: "storkok", label: "Storkok" },
  { id: "fisk", label: "Fisk" },
  { id: "snabb", label: "Snabb" },
];
const kind = (k, d) => ({ ...d, kind: k });

// Built-in dishes; kcal, protein, fat and carbs are per one portion, worked out from the ingredients and
// Livsmedelsverket's food database by tools/bake-builtins.mjs (cooking oil is not counted unless listed).
// Dishes keep their recipe once planned weeks use them: days already eaten are counted from it. A dish
// that should change gets a new id and the old one is switched off.
const BASE = {
  frukost: [
    dish("frukost", "Proteinbröd, ägg och tomat", 335, 29, 17, 13, [
      ["Proteinbröd", 2, "skivor", BROD], ["Ägg", 2, "st", MEJERI], ["Tomat", 1, "st", GRONT]]),
    dish("frukost-kvarg", "Kvarg med bär och havregryn", 417, 39, 4, 51, [
      g("Kvarg", 350, MEJERI), g("Havregryn", 40, BROD), g("Blåbär", 100, GRONT)]),
    dish("frukost-aggrora", "Äggröra med keso och knäckebröd", 471, 39, 23, 24, [
      ["Ägg", 3, "st", MEJERI], g("Keso", 100, MEJERI), g("Knäckebröd", 30, BROD), ["Tomat", 1, "st", GRONT]]),
    dish("frukost-oats", "Overnight oats med proteinpulver", 431, 39, 9, 46, [
      ["Havregryn", 1, "dl", BROD], ["Proteinpulver", 0.5, "dl", SKAFFERI], ["Mjölk", 1.5, "dl", MEJERI],
      g("Kvarg", 150, MEJERI), g("Hallon", 50, GRONT)]),
  ],
  lunch: [
    kind("storkok", dish("lunch-kyckling", "Kyckling, quinoa och grönsaker", 442, 54, 6, 36, [
      g("Kycklingfilé", 200, KOTT), g("Quinoa, tillagad", 150, BROD), g("Grönsaker", 100, GRONT)])),
    kind("fisk", dish("lunch-lax", "Lax, matvete och grönsaker", 711, 48, 29, 55, [
      g("Laxfilé", 200, KOTT), g("Matvete, tillagat", 150, BROD), g("Grönsaker", 100, GRONT)])),
    kind("storkok", dish("lunch-notfars", "Nötfärs, fullkornspasta och grönsaker", 630, 50, 24, 49, [
      g("Nötfärs 10 %", 200, KOTT), g("Fullkornspasta, tillagad", 150, BROD), g("Grönsaker", 100, GRONT)])),
    kind("fisk", dish("lunch-torsk", "Torsk, fullkornsris och grönsaker", 387, 43, 3, 45, [
      g("Torskfilé", 200, KOTT), g("Fullkornsris, tillagat", 150, BROD), g("Grönsaker", 100, GRONT)])),
    off(kind("storkok", dish("lunch-kalkon", "Kalkon, matvete och grönsaker", 503, 56, 3, 54, [
      g("Kalkonfilé", 200, KOTT), g("Matvete, tillagat", 150, BROD), g("Grönsaker", 100, GRONT)]))),
    off(kind("snabb", dish("lunch-makrill", "Makrill i tomatsås, fullkornsris och grönsaker", 603, 29, 30, 52, [
      g("Makrill i tomatsås", 200, KOTT), g("Fullkornsris, tillagat", 150, BROD), g("Grönsaker", 100, GRONT)]))),
    kind("storkok", dish("lunch-bonchili", "Bönchili med nötfärs och ris", 536, 39, 16, 54, [
      g("Nötfärs 10 %", 120, KOTT), g("Kidneybönor, kokta", 120, SKAFFERI), g("Krossade tomater", 100, SKAFFERI),
      g("Fullkornsris, tillagat", 120, BROD)])),
    off(kind("snabb", dish("lunch-tonfisk", "Tonfisk, quinoa och grönsaker", 446, 56, 6, 36, [
      g("Tonfisk i vatten", 200, KOTT), g("Quinoa, tillagad", 150, BROD), g("Grönsaker", 100, GRONT)]))),
    off(kind("storkok", dish("lunch-flask", "Fläskfilé, fullkornsris och grönsaker", 445, 47, 7, 45, [
      g("Fläskfilé", 200, KOTT), g("Fullkornsris, tillagat", 150, BROD), g("Grönsaker", 100, GRONT)]))),
    kind("snabb", dish("snabb-tonfisk", "Tonfisksallad med ägg och knäckebröd", 522, 68, 15, 26, [
      g("Tonfisk i vatten", 200, KOTT), ["Ägg", 2, "st", MEJERI], g("Sallad", 150, GRONT), ["Tomat", 1, "st", GRONT],
      g("Knäckebröd", 30, BROD)])),
    kind("snabb", dish("snabb-makrill", "Makrill i tomatsås med ägg, knäckebröd och sallad", 747, 48, 47, 31, [
      g("Makrill i tomatsås", 250, KOTT), ["Ägg", 2, "st", MEJERI], g("Knäckebröd", 30, BROD), g("Sallad", 100, GRONT)])),
    kind("snabb", dish("snabb-keso", "Keso, ägg och knäckebröd med grönsaker", 554, 52, 23, 29, [
      g("Keso", 250, MEJERI), ["Ägg", 2, "st", MEJERI], g("Knäckebröd", 30, BROD), g("Grönsaker", 150, GRONT)])),
  ],
  mellanmal: [
    withWater(dish("snack-shake", "Proteinshake", 291, 37, 10, 14, [
      ["Proteinpulver", 1, "dl", SKAFFERI], ["Mjölk", 2.5, "dl", MEJERI]]),
    137, 27, 2, 2, [["Proteinpulver", 1, "dl", SKAFFERI], ["Vatten", 2.5, "dl", SKAFFERI]]),
    dish("snack-kvarg", "Kvarg med bär", 202, 26, 1, 20, [
      g("Kvarg", 250, MEJERI), g("Bär", 80, GRONT)]),
    dish("snack-kesofrukt", "Keso med frukt", 322, 34, 11, 21, [
      g("Keso", 250, MEJERI), ["Frukt", 1, "st", GRONT]]),
    off(dish("snack-keso", "Keso, frukt och nötter", 461, 32, 26, 22, [
      g("Keso", 200, MEJERI), ["Frukt", 1, "st", GRONT], g("Nötter", 30, SKAFFERI)])),
    off(dish("snack-yoghurt", "Turkisk yoghurt, jordnötssmör och bär", 407, 13, 29, 22, [
      g("Turkisk yoghurt", 250, MEJERI), g("Jordnötssmör", 15, SKAFFERI), g("Bär", 80, GRONT)])),
  ],
  middag: [
    // What the family eats: an estimate of an ordinary portion with a little less pasta, rice or potatoes.
    { ...dish("familjemiddag", "Familjens middag", 700, 40, 27, 70, []), family: true,
      portionText: ["150 g tillagat kött, kyckling eller fisk (1,5 handflata)", "2 dl kokt pasta eller ris, eller 2 potatisar", "Grönsaker på halva tallriken"],
      stewText: "Är det gryta eller köttfärssås tar du ca 4 dl, och 2 dl pasta eller ris till." },
    kind("storkok", dish("middag-kyckling", "Ugnskyckling med rotfrukter och sallad", 375, 50, 9, 19, [
      g("Kycklingfilé", 200, KOTT), g("Rotfrukter", 250, GRONT), g("Sallad", 100, GRONT)])),
    kind("fisk", dish("middag-lax", "Lax i ugn med potatis och broccoli", 567, 39, 22, 47, [
      g("Laxfilé", 150, KOTT), g("Potatis", 250, GRONT), g("Broccoli", 150, GRONT)])),
    kind("storkok", dish("middag-farssas", "Köttfärssås med zucchini och lite pasta", 566, 38, 19, 55, [
      g("Nötfärs 10 %", 150, KOTT), g("Krossade tomater", 200, SKAFFERI), g("Zucchini", 300, GRONT), g("Fullkornspasta, torr", 60, BROD)])),
    off(kind("storkok", dish("middag-wok", "Wokad fläskfilé med grönsaker och ris", 493, 46, 10, 48, [
      g("Fläskfilé", 180, KOTT), g("Wokgrönsaker", 250, GRONT), g("Fullkornsris, torrt", 50, BROD)]))),
    kind("storkok", dish("middag-biff", "Biff med potatis och ugnsgrönsaker", 492, 45, 14, 41, [
      g("Biff", 180, KOTT), g("Potatis", 150, GRONT), g("Ugnsgrönsaker", 250, GRONT)])),
    off(kind("storkok", dish("middag-kalkon", "Kalkonburgare med sötpotatis och sallad", 421, 59, 8, 23, [
      g("Kalkonfärs", 200, KOTT), ["Ägg", 1, "st", MEJERI], g("Sötpotatis", 150, GRONT), g("Sallad", 150, GRONT)]))),
    kind("fisk", dish("middag-makrill", "Ugnsbakad makrill med potatis och broccoli", 687, 34, 39, 46, [
      g("Makrillfilé", 150, KOTT), g("Potatis", 250, GRONT), g("Broccoli", 150, GRONT)])),
    kind("storkok", dish("middag-bonor", "Kyckling med vita bönor i tomatsås", 406, 58, 4, 28, [
      g("Kycklingfilé", 180, KOTT), g("Vita bönor, kokta", 150, SKAFFERI), g("Krossade tomater", 150, SKAFFERI), g("Spenat", 100, GRONT)])),
    kind("fisk", dish("middag-torsk", "Torsk i ugn med potatis och morötter", 408, 42, 2, 51, [
      g("Torskfilé", 200, KOTT), g("Potatis", 250, GRONT), g("Morötter", 150, GRONT)])),
  ],
};

// --- Protein or side, per ingredient ---
// Worked out from the food database (setAnalyzer, given foods.macrosOf). A food is protein when it is
// protein-rich both per gram and per calorie, so nuts and cheese-heavy sauces stay sides; breads and grains
// are always sides, also protein bread. Without the database (it failed to load) a dish is one part.
let analyze = null;
export const setAnalyzer = (fn) => { analyze = typeof fn === "function" ? fn : null; };
export const hasAnalyzer = () => !!analyze;
const SIDE_FOOD = /bröd|knäcke|pasta|(^|\s)ris(\s|$)|gryn|quinoa|matvete|potatis|müsli|flingor|nudlar/i;
export const isProteinFood = (f) => !!f && f.kcal > 0 && f.protein >= 10 && (f.protein * 4) / f.kcal >= 0.24 && !SIDE_FOOD.test(f.name);

const ZERO = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
const MACROS = ["kcal", "protein", "fat", "carbs"];
const add = (a, b, k = 1) => Object.fromEntries(MACROS.map((m) => [m, a[m] + b[m] * k]));

// Per-ingredient numbers of a recipe ({ kcal, protein, fat, carbs, part: "p" | "s" }), or null.
function linesOf(ingredients) {
  if (!analyze) return null;
  try {
    const r = analyze(ingredients);
    if (!r?.lines || r.lines.length !== ingredients.length) return null;
    const lines = r.lines.map((l) => ({ kcal: l.kcal, protein: l.protein, fat: l.fat, carbs: l.carbs, food: l.food?.name, part: isProteinFood(l.food) ? "p" : "s" }));
    // A dish without any protein food can't be steered by its protein: it is one part.
    return lines.some((l) => l.part === "p") ? lines : lines.map((l) => ({ ...l, part: "p" }));
  } catch { return null; }
}

// --- Catalog: the built-in dishes plus the user's own changes (stored by dishes.js) ---

// Lunch and dinner share their dishes ("huvudrätter"); a dish can be limited to one of them.
export const MAIN = ["lunch", "middag"];
const isMain = (slot) => MAIN.includes(slot);
const mealsOf = (slot, meals) => {
  if (!isMain(slot)) return [slot];
  const ok = Array.isArray(meals) ? MAIN.filter((m) => meals.includes(m)) : [];
  return ok.length ? ok : MAIN;
};
export const fits = (d, slot) => !!d && d.meals.includes(slot);

// Own dishes get a kind guessed from their name and ingredients (changeable in the editor).
const FISH = /lax|torsk|sej|fisk|räk|kolja|sik|rödspätta|pangasius|makrillfilé|abborre|gös/i;
const QUICK = /tonfisk|makrill i tomat|keso|kvarg|konserv|sallad med|ägg kokt/i;
export function guessKind(d) {
  const text = [d.name, ...(d.ingredients ?? []).map((i) => i[0])].join(" ");
  if (QUICK.test(text) && !/(nöt|kyckling|fläsk)/i.test(text)) return "snabb";
  if (FISH.test(text)) return "fisk";
  return "storkok";
}
const kindOf = (d) => (KINDS.some((k) => k.id === d.kind) ? d.kind : guessKind(d));

export const DISH_CATEGORIES = [
  { id: "kott", label: "Kött" },
  { id: "fisk", label: "Fisk" },
  { id: "kyckling", label: "Kyckling & fågel" },
  { id: "snabb", label: "Snabb" },
  { id: "ovrigt", label: "Övrigt" },
];
const POULTRY = /kyckling|kalkon|anka|andbröst|gås|höna|höns/i;
const MEAT = /kött|nötfärs|nötkött|fläsk|biff|entrecôte|ryggbiff|oxfilé|lamm|vilt|älg|renkött|korv|skinka|bacon|hamburgare/i;
const MEATLESS = /\b(?:vego|vegetarisk|vegansk|soja|tofu|kikärts|bön|lins|svamp)(?:[\p{L}-]*)(?:färs|biff|korv|burgare)|köttfri|fiskfri|växtbaserad/iu;

export function meatSubtype(name) {
  if (MEATLESS.test(name)) return null;
  if (/nöt(?:färs|kött|fil[ée]|stek|bringa)|ox(?:fil[ée]|kind|svans|bringa)|entrec[oô]te|ryggbiff|högrev/i.test(name)) return "Nöt";
  if (/fläsk|bacon|kotlett|kassler|skinka/i.test(name)) return "Fläsk";
  return null;
}

export function dishCategories(dish) {
  const categoryOfText = (text) => {
    if (MEATLESS.test(text)) return null;
    if (POULTRY.test(text)) return "kyckling";
    if (FISH.test(text) || /makrill|kräft|sill|gädda|hummer|mussl|ansjovis|strömming/i.test(text)) return "fisk";
    if (MEAT.test(text) || meatSubtype(text)) return "kott";
    return null;
  };
  const ingredientCategory = dish.ingredients.map(([name]) => categoryOfText(name)).find(Boolean);
  const titleCategory = categoryOfText(dish.name);
  const main = titleCategory === "kott" && meatSubtype(dish.name) ? titleCategory : ingredientCategory ?? titleCategory
    ?? (dish.kind === "fisk" && !MEATLESS.test(dish.name) ? "fisk" : "ovrigt");
  return dish.kind === "snabb" ? [main, "snabb"] : [main];
}

// How many dishes a meal needs on offer before one can be switched off.
export const minDishes = (slot) => (slot === "frukost" || slot === "mellanmal" ? 1 : 2);
// Dishes offered in pickers and used by the planner, per meal. Filled by applyDishes; arrays keep identity.
export const DISHES = { frukost: [], lunch: [], mellanmal: [], middag: [] };
const dishById = new Map(); // every dish, switched-off and deleted ones too, so planned weeks keep resolving
const shown = new Set();
const listed = new Set(); // dishes in the editor (deleted own dishes are not)
export const SHAKE_ID = "snack-shake";
let topup = SHAKE_ID; // first protein top-up
let topup2 = null; // second, used when the first is not enough
let breakfast = "frukost"; // the everyday breakfast
const DEFAULT_LUNCHES = ["lunch-kyckling", "lunch-notfars"];
let lunches = DEFAULT_LUNCHES; // Monday to Thursday, Friday to Sunday
export const FAMILY_ID = "familjemiddag";
export const isFamily = (id) => id === FAMILY_ID;
export const breakfastId = () => (isVisible(breakfast) ? breakfast : DISHES.frukost[0]?.id);
// The two lunches in use; one that is switched off gives way to the default, or to any lunch on offer.
export const lunchIds = () => [0, 1].map((k) => [lunches[k], DEFAULT_LUNCHES[k]].find((id) => isVisible(id) && fits(dishOf(id), "lunch"))
  ?? DISHES.lunch.find((d) => !d.family)?.id);
export const LUNCH_SPLIT = 4; // the second lunch starts on Friday
export const topupId = () => topup;
export const topup2Id = () => topup2;
// A top-up only helps if it brings more protein per kcal than the meals it makes room for.
export const TOPUP_MIN_DENSITY = 10; // g protein per 100 kcal
export const isTopupCandidate = (d) => !!d && d.slot === "mellanmal" && d.kcal > 0 && (d.protein * 100) / d.kcal >= TOPUP_MIN_DENSITY;
export const dishOf = (id) => dishById.get(id);
export const isVisible = (id) => shown.has(id);
export const isListed = (id) => listed.has(id);
// Older stored data had "removed" dishes; they are now simply switched off.
export const isRemoved = () => false;

function register(slot, d, show, list = true) {
  // Amounts stored in grams are shown in the food's own measure (quark in dl, potatoes in st).
  const own = d.ingredients.map(([name, amount, unit]) => (unit === "g" ? toMeasure(amount, name) : null));
  const ingredients = d.ingredients.map(([name, amount, unit, ...rest], i) => (own[i] ? [name, own[i].amount, own[i].unit, ...rest] : [name, amount, unit, ...rest]));
  const full = { ...d, ingredients, converted: own.map(Boolean), slot, meals: mealsOf(slot, d.meals) };
  if (isMain(slot)) full.kind = kindOf(full);
  full.lines = full.ingredients.length ? linesOf(full.ingredients) : null;
  if (full.water) full.water = { ...full.water, lines: linesOf(full.water.ingredients) };
  dishById.set(full.id, full);
  if (list) listed.add(full.id);
  if (show) { shown.add(full.id); for (const m of full.meals) DISHES[m].push(full); }
}

// overlay = { items: { [id]: { slot, name, kcal, protein, fat, carbs, ingredients, meals?, kind? } },
//   visible: { [id]: boolean }, removed?: { [id]: true } (older data: switched off),
//   deleted?: { [id]: item } (own dishes you deleted, kept so earlier days still show), gone?: { [id]: true }
//   (built-in dishes you deleted), topup?, topup2?, breakfast? (the everyday breakfast),
//   lunches? ([id, id]: Monday to Thursday, Friday to Sunday) }.
// An item with a built-in id replaces that dish; any other id is a dish of the user's own.
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const validItem = (it) => isObject(it) && DISH_SLOTS.includes(it.slot) && typeof it.name === "string" && it.name !== ""
  && finite(it.kcal) && finite(it.protein) && finite(it.fat) && finite(it.carbs) && Array.isArray(it.ingredients) && it.ingredients.length > 0
  && it.ingredients.every((i) => Array.isArray(i) && typeof i[0] === "string" && finite(i[1]) && i[1] > 0 && typeof i[2] === "string");

// Stored data may be damaged; anything malformed is ignored rather than allowed to break the app.
export function applyDishes(overlay = {}) {
  const raw = isObject(overlay) ? overlay : {};
  const pick = (o) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).filter(([, it]) => validItem(it)));
  const items = pick(raw.items);
  const deleted = pick(raw.deleted);
  const visible = isObject(raw.visible) ? raw.visible : {};
  const removed = new Set(Object.entries(isObject(raw.removed) ? raw.removed : {}).filter(([, v]) => v === true).map(([id]) => id));
  const on = (id, fallback) => !removed.has(id) && (typeof visible[id] === "boolean" ? visible[id] : fallback);
  // Built-in dishes you deleted: kept out of sight so earlier days still show them.
  const gone = new Set(Object.entries(isObject(raw.gone) ? raw.gone : {}).filter(([, v]) => v === true).map(([id]) => id));
  dishById.clear(); shown.clear(); listed.clear();
  for (const slot of DISH_SLOTS) DISHES[slot].length = 0;
  const builtIn = new Set();
  for (const slot of DISH_SLOTS) {
    for (const b of BASE[slot]) {
      builtIn.add(b.id);
      const { hidden, ...plain } = b;
      // An edited built-in keeps the shipped kind unless you changed it.
      if (b.family) { register(slot, b, true); continue; }
      const d = items[b.id] ? { kind: b.kind, ...items[b.id], id: b.id } : plain;
      register(slot, d, !gone.has(b.id) && on(b.id, !hidden), !gone.has(b.id));
    }
  }
  for (const [id, it] of Object.entries(items)) {
    if (!builtIn.has(id)) register(it.slot, { ...it, id }, on(id, true));
  }
  for (const [id, it] of Object.entries(deleted)) {
    if (!dishById.has(id)) register(it.slot, { ...it, id }, false, false);
  }
  breakfast = typeof raw.breakfast === "string" ? raw.breakfast : "frukost";
  lunches = Array.isArray(raw.lunches) ? raw.lunches : DEFAULT_LUNCHES;
  // Top-ups: any protein-rich top-up dish, also a switched-off one, but not a deleted one. Otherwise the
  // shake (or the first protein-rich one); the second is quark or cottage cheese when there is one.
  const usable = (id) => typeof id === "string" && listed.has(id) && isTopupCandidate(dishById.get(id));
  const candidates = [...dishById.keys()].filter(usable);
  topup = usable(raw.topup) ? raw.topup : usable(SHAKE_ID) ? SHAKE_ID : candidates[0] ?? SHAKE_ID;
  const second = (id) => usable(id) && id !== topup;
  topup2 = raw.topup2 === "none" ? null : second(raw.topup2) ? raw.topup2
    : ["snack-kvarg", "snack-kesofrukt"].find((id) => second(id) && shown.has(id))
    ?? candidates.find((id) => second(id) && shown.has(id)) ?? null;
  // Damaged or hand-edited flags must not leave a planned meal without dishes.
  for (const slot of ["frukost", "lunch", "middag"]) {
    for (const d of dishById.values()) {
      if (DISHES[slot].length >= minDishes(slot)) break;
      if (listed.has(d.id) && fits(d, slot) && !DISHES[slot].includes(d)) { shown.add(d.id); DISHES[slot].push(d); }
    }
  }
}
applyDishes();

export const isBuiltIn = (id) => DISH_SLOTS.some((s) => BASE[s].some((b) => b.id === id));
export const baseDish = (id) => DISH_SLOTS.flatMap((s) => BASE[s]).find((b) => b.id === id);

// Groups in the dish editor: lunch and dinner are one list.
export const GROUPS = [
  { id: "frukost", label: "Frukost", slots: ["frukost"] },
  { id: "huvudratt", label: "Lunch/middag", slots: MAIN },
  { id: "mellanmal", label: "Påfyllning", slots: ["mellanmal"] },
];
export const groupOf = (slot) => GROUPS.find((g) => g.slots.includes(slot));

// Every dish in a group that is in the editor (not deleted own dishes).
export const allDishes = (group) => {
  const g = GROUPS.find((x) => x.id === group) ?? groupOf(group);
  return [...dishById.values()].filter((d) => g.slots.includes(d.slot) && listed.has(d.id) && !d.family);
};

export const UNITS = ["g", "dl", "cl", "msk", "st", "skivor"];

// Shopping-list category of an ingredient: a known ingredient with the same name, else by keyword.
const CATEGORY_WORDS = [
  [KOTT, /kyckling|kalkon|(^|\s)nöt(\s|$|färs|kött|fil)|fläsk|biff|färs|lax|torsk|fisk|tonfisk|makrill|räk|sej|kött|skinka|bacon|korv|lamm|vilt|filé/],
  [MEJERI, /mjölk|yoghurt|keso|kvarg|(^|\s)ost|ost(\s|$)|(^|\s)ägg(?!planta)|grädde|fil\b|smör(?!.*jordnöt)|crème|kesella/],
  [BROD, /bröd|ris|pasta|quinoa|matvete|havre|gryn|couscous|bulgur|nudlar|tortilla|knäcke|mjöl/],
  [GRONT, /potatis|tomat|gurka|sallad|broccoli|morot|lök|paprika|spenat|zucchini|frukt|äpple|banan|bär|grönsak|kål|svamp|avokado|citron|(^|\s)ärt|majs|rotfrukt|sötpotatis|purjo|vitlök|selleri|aubergine|päron|apelsin|druv|melon/],
];
export function categoryOf(name) {
  const key = name.toLowerCase();
  for (const d of dishById.values()) for (const [n, , , cat] of d.ingredients) if (n.toLowerCase() === key) return cat;
  return CATEGORY_WORDS.find(([, re]) => re.test(key))?.[0] ?? SKAFFERI;
}

// A typical amount for a new ingredient, from its nutrients per 100 g. Only the proportions between
// the ingredients matter (portions are scaled to the day's target), so this just needs to be sensible.
const CONDIMENT = /^(ättika|ättiksyra)$|(vinäger|soja|sojasås|senap|ketchup|dressing|majonnäs|kryddor|krydda|salt|peppar|buljong|fond|honung|sirap|citronsaft|limesaft|pesto)$/i;
const isCondiment = (name) => CONDIMENT.test(String(name ?? "").trim().split(/[\s,]+/)[0]);
export function defaultGrams(food) {
  if (!food) return 100;
  if (isCondiment(food.name)) return 15;
  if (food.kcal >= 500) return 15; // oil, butter, nuts, seeds, nut butter
  if (food.protein >= 15 && food.kcal >= 300) return 30; // hard cheese, protein powder
  if (food.protein >= 15) return 150; // meat, fish
  if (food.carbs >= 50) return 70; // dry pasta, rice, oats
  if (food.carbs >= 15) return 150; // cooked grains, potatoes
  return 100; // vegetables, fruit, dairy
}

// The calories a new dish starts at, per meal: an ordinary portion, which the planner then scales.
export const PORTION_KCAL = { frukost: 400, lunch: 650, middag: 650, mellanmal: 250 };

// Gram amounts the app picks for a dish's ingredients (`list` = food per row, null if unknown).
export function suggestGrams(list, slot) {
  const base = list.map(defaultGrams);
  const kcal = base.reduce((a, gr, i) => a + ((list[i]?.kcal ?? 0) * gr) / 100, 0);
  const k = kcal > 0 ? Math.min(2, Math.max(0.5, (PORTION_KCAL[slot] ?? 500) / kcal)) : 1;
  return base.map((gr) => Math.max(5, Math.round((gr * k) / 5) * 5));
}

// The amounts the app put in before defaultGrams knew about nuts, seeds and condiments.
export const legacyGrams = (f) => (!f ? 100 : f.protein >= 15 ? 150 : f.kcal >= 500 ? 15 : f.carbs >= 50 ? 70 : f.carbs >= 15 ? 150 : 100);

const round = Math.round;
// raw = { name, meals?, kind?, ingredients: [[name, amount, unit, category, foodNumber?]], kcal, protein, fat, carbs }.
export function validateDish(raw, slot) {
  const errors = {};
  const name = String(raw.name ?? "").trim();
  if (!name) errors.name = "Ange ett namn.";
  else if (name.length > 60) errors.name = "Högst 60 tecken.";
  const ingredients = Array.isArray(raw.ingredients) ? raw.ingredients : [];
  if (!ingredients.length) errors.ingredients = "Lägg till minst en ingrediens.";
  else if (ingredients.length > 12) errors.ingredients = "Högst 12 ingredienser.";
  else if (ingredients.some((i) => !(finite(i[1]) && i[1] > 0 && i[1] <= 5000))) errors.ingredients = "Ange en mängd för varje ingrediens.";
  else if (!(raw.kcal >= 50)) errors.ingredients = "Rätten blir för liten, under 50 kcal. Öka mängderna.";
  else if (raw.kcal > 2500) errors.ingredients = "Rätten blir för stor, över 2 500 kcal. Minska mängderna.";
  const values = {
    name, kcal: round(raw.kcal ?? 0), protein: round(raw.protein ?? 0), fat: round(raw.fat ?? 0), carbs: round(raw.carbs ?? 0),
    ingredients: ingredients.map(([n, a, u, cat, nr]) => [n, a, u, cat ?? categoryOf(n), ...(nr ? [nr] : [])]),
  };
  if (isMain(slot)) {
    values.meals = mealsOf(slot, raw.meals);
    values.kind = KINDS.some((k) => k.id === raw.kind) ? raw.kind : guessKind(values);
  }
  values.auto = raw.auto === true;
  return { values, errors };
}

// --- The clock ---
// Nothing is locked: you can change any meal, also afterwards. But a meal whose time has passed (breakfast
// at 10, lunch at 14, dinner at 20) is "pinned": a new menu, target or recipe does not reach back to it.
// Set by the app on every render (setNow); in tests by hand. Without it nothing has passed.
const SLOT_END = { frukost: 600, lunch: 840, mellanmal: 960, middag: 1200 };
let now = null; // { iso, minutes }
export function setNow(iso, minutes) { now = typeof iso === "string" ? { iso, minutes: finite(minutes) ? minutes : 0 } : null; }
export const slotPassed = (slot, minutes) => minutes >= (SLOT_END[slot] ?? 1440);

function isoOf(start, d) {
  const [y, m, dd] = start.split("-").map(Number);
  const x = new Date(y, m - 1, dd + d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

const isPastDay = (start, d) => !!now && !!start && isoOf(start, d) < now.iso;

// The meals of day `d` the app leaves as they are (indices): all of them on a day that is over, else
// those whose time has passed.
function passedOf(start, d, day) {
  if (day.done === true || isPastDay(start, d)) return new Set(day.meals.map((_, i) => i));
  if (!now || !start) return new Set();
  const iso = isoOf(start, d);
  if (iso > now.iso) return new Set();
  return new Set(day.meals.map((m, i) => (slotPassed(m.slot, now.minutes) ? i : -1)).filter((i) => i >= 0));
}

// A meal you said something about: "Åt inte" (`ate` 0) or "Åt något annat" (`custom`). Older weeks also
// have shares of the planned portion in `ate`.
export const isLogged = (m) => !!m.custom || m.ate !== undefined;
export const isSkipped = (m) => m.ate === 0 && !m.custom;
// Logged, past or on a day that is over: the app keeps it as it is (you can still change it yourself).
export const isPinned = (week, d, i) => isLogged(week.days[d].meals[i]) || passedOf(week.start, d, week.days[d]).has(i);
// A day before today (or, in older weeks, marked done): a new menu or target does not change it.
export const dayOver = (week, d) => week.days[d].done === true || isPastDay(week.start, d);

// Older weeks may hold a calorie change for one day (day.adjust, kcal); it still counts for that day.
const MIN_DAY_KCAL = 1200;
const adjustOf = (day) => (Number.isInteger(day?.adjust) ? day.adjust : 0);
export const dayTarget = (day, target) => ({ kcal: Math.max(Math.min(MIN_DAY_KCAL, target.kcal), target.kcal + adjustOf(day)), protein: target.protein });

// --- Amounts ---
// A planned meal has two scales: `portion` for the protein part and `side` for the sides (older weeks
// have one, `portion`, for both). `tweak` = one factor per ingredient set by you (then `fixed`). Older
// weeks may hold `fixP` ("Mer protein").
export const KCAL_TOLERANCE = 0.05;
export const PROTEIN_TOLERANCE = 10;
const STEP = 0.05;
const A_BOUNDS = [0.7, 1.75], B_BOUNDS = [0.3, 1.75]; // how small and big lunch gets
// Beyond this the protein part is bigger than a sensible portion; a top-up is then preferred.
export const NORMAL_MAX = 1.35;
const BIG_COST = 20;
export const TWEAK_STEP = 0.25;
export const TWEAK_MAX = 5;
const TWEAK_UNIT_STEP = { g: 10, st: 1, skivor: 1, dl: 0.5, cl: 5, msk: 1 };

const sideOf = (m) => (finite(m.side) ? m.side : m.portion);
const tweakOf = (m, i) => (Array.isArray(m.tweak) && finite(m.tweak[i]) ? m.tweak[i] : 1);
// The meal's lines with your per-ingredient factors applied; a dish without lines is one protein part.
const linesFor = (m, d) => (d.lines ?? [{ kcal: d.kcal, protein: d.protein, fat: d.fat, carbs: d.carbs, part: "p", whole: true }])
  .map((l, i) => (l.whole ? l : { ...l, k: tweakOf(m, i) }));
function partsOf(m, d) {
  let p = { ...ZERO }, s = { ...ZERO };
  for (const l of linesFor(m, d)) { if (l.part === "p") p = add(p, l, l.k ?? 1); else s = add(s, l, l.k ?? 1); }
  return { p, s };
}

// Foods you added to one meal in the day view: meal.add = [{ name, nummer, amount, unit: one of ADD_UNITS, gpu, step?
// (grams per unit), kcal, protein, fat, carbs (per 100 g) }]. They are not scaled: you set the amount.
export const ADD_MAX = 8;
export const addsOf = (m) => (Array.isArray(m.add) ? m.add.map((item) => {
  const own = item.unit === "g" ? toMeasure(item.amount * item.gpu, item.name) : null;
  return own ? { ...item, ...own } : item;
}) : []);
const addMacros = (a) => { const k = (a.amount * a.gpu) / 100; return { kcal: a.kcal * k, protein: a.protein * k, fat: a.fat * k, carbs: a.carbs * k }; };
const addsTotal = (m) => addsOf(m).reduce((t, a) => add(t, addMacros(a)), { ...ZERO });

// An amount as you measure it: half decilitres, half pieces (eggs whole), whole slices and spoons, 5 g.
// `exact` = you typed it, or it is the recipe's own number: shown as it is.
function niceAmount(amount, unit, name, exact) {
  if (!(amount > 0)) return 0;
  if (exact) return Math.round(amount * (unit === "dl" ? 10 : 100)) / (unit === "dl" ? 10 : 100);
  const step = unit === "g" ? 5 : unit === "dl" ? 0.5 : unit === "st" && !/^ägg/i.test(name) ? 0.5 : 1;
  return Math.max(step, Math.round(amount / step) * step);
}

// Scaled numbers for one planned meal: kcal, protein and ingredient amounts.
export function mealInfo(meal) {
  if (meal.custom) {
    const c = meal.custom;
    return { name: c.name || "Något annat", kcal: Math.round(c.kcal), protein: Math.round(c.protein), fat: 0, carbs: 0, ingredients: [], custom: true };
  }
  const base = dishOf(meal.dish);
  const water = !!(meal.water && base.water);
  const d = water ? { ...base, ...base.water, lines: base.water.lines, name: `${base.name} på vatten` } : base;
  const q = meal.ate ?? 1;
  const a = meal.portion * q, b = sideOf(meal) * q;
  const lines = d.lines;
  let tot = { ...ZERO };
  if (lines) lines.forEach((l, i) => { tot = add(tot, l, (l.part === "p" ? a : b) * tweakOf(meal, i)); });
  else tot = add(tot, d, a);
  tot = add(tot, addsTotal(meal), q);
  const added = addsOf(meal).map((x) => ({
    name: x.name, unit: x.unit, category: categoryOf(x.name), added: true,
    part: isProteinFood({ name: x.name, kcal: x.kcal, protein: x.protein }) ? "p" : "s",
    amount: x.unit === "g" ? Math.round(x.amount * q) : x.unit === "st" || x.unit === "msk" || x.unit === "skivor" ? Math.round(x.amount * q * 100) / 100 : Math.round(x.amount * q * 10) / 10,
  }));
  return {
    name: d.name,
    ...(water ? { water: true } : {}),
    kcal: Math.round(tot.kcal), protein: Math.round(tot.protein), fat: Math.round(tot.fat), carbs: Math.round(tot.carbs),
    ingredients: d.ingredients.map(([name, amount, unit, category], i) => {
      const k = (lines ? (lines[i].part === "p" ? a : b) : a) * tweakOf(meal, i);
      return {
        name, unit, category, part: lines ? lines[i].part : "p",
        ...(category === KOTT && /(^|\s)rå(\s|$)/i.test(lines?.[i].food ?? "") ? { raw: true } : {}),
        amount: niceAmount(amount * k, unit, name, tweakOf(meal, i) !== 1 || (k === 1 && !d.converted?.[i])),
      };
    }).concat(added),
  };
}

// --- Top-ups ---
// day.extra (first top-up) and day.extra2 (second): { dish, portion, water?, manual? }. Added by the app
// when the meals can't reach the protein target at a sensible size; `manual` = added by you and always
// kept; day.extraOff = you removed it. Older weeks: `day.shake` (true or portions) reads as a manual shake.
const EXTRA_STEP = 0.5;
const EXTRA_MAX = 3; // stored weeks may hold up to this
// The most the planner gives of a top-up: two shakes, or one and a half portions of food (375 g quark).
const extraMax = (d) => (d.id === SHAKE_ID ? 2 : 1.5);
const EXTRA_COST = 0.05; // a small price, so a top-up is only used when it clearly helps
const WATER_COST = 0.05;
export const topupDish = () => dishOf(topup);
export const topup2Dish = () => (topup2 ? dishOf(topup2) : null);

// The top-ups the app suggests: from your list (Rätter → Påfyllning), the protein-rich ones,
// the first one first (a later one only when that one makes the day work).
export const suggestedTopups = () => DISHES.mellanmal.filter(isTopupCandidate);
const ROTATION_COST = 0.5; // per place further down the list
function extraOf(day, key = "extra") {
  const e = day[key];
  if (isObject(e) && typeof e.dish === "string" && finite(e.portion) && e.portion > 0) return e;
  if (key !== "extra") return null;
  const s = day.shake === true ? 1 : finite(day.shake) && day.shake > 0 ? day.shake : 0;
  return s ? { dish: SHAKE_ID, portion: s, manual: true } : null;
}
const extraMeal = (day, key) => {
  const e = extraOf(day, key);
  return e && dishOf(e.dish) ? { slot: "mellanmal", dish: e.dish, portion: e.portion, side: e.portion, ...(e.water ? { water: true } : {}) } : null;
};
const extrasOf = (day) => ["extra", "extra2"].map((k) => extraMeal(day, k)).filter(Boolean);

// The meals of a day as eaten, the top-ups last. For totals and the shopping list.
export const dayItems = (day) => [...day.meals, ...extrasOf(day)];

// The scaled numbers of the day's top-ups, with whether you added them yourself.
export const extrasInfo = (day) => ["extra", "extra2"].map((k) => (extraMeal(day, k) ? { key: k, dish: extraOf(day, k).dish, ...mealInfo(extraMeal(day, k)), manual: !!extraOf(day, k).manual } : null)).filter(Boolean);

// What you ate besides the meals: day.snacks = [{ name, kcal, protein }].
export const SNACK_MAX = 20;
export const snacksOf = (day) => (Array.isArray(day.snacks) ? day.snacks : []);

export function dayTotals(day) {
  return [...dayItems(day).map(mealInfo), ...snacksOf(day).map((x) => mealInfo({ custom: x }))].reduce((a, i) => {
    return { kcal: a.kcal + i.kcal, protein: a.protein + i.protein, fat: a.fat + i.fat, carbs: a.carbs + i.carbs };
  }, { kcal: 0, protein: 0, fat: 0, carbs: 0 });
}

// --- Solver ---
// items: one per meal: { p: {kcal, protein}, s: {kcal, protein}, a: [lo, hi], b: [lo, hi] } (lo == hi: fixed).
// Protein first: the protein parts are scaled (as evenly as possible, bigger parts more) until the day hits
// its protein; then the sides until it hits its calories. The sides carry a little protein too, so this is
// repeated a few times. Returns the scales rounded to 5 %, the totals and a cost.
function solve1(x, idx, vals, rest, bounds) {
  const fixedIdx = new Set(idx.filter((i) => bounds[i][0] === bounds[i][1]));
  for (const i of fixedIdx) x[i] = bounds[i][0];
  const pinned = new Set(fixedIdx);
  for (let round = 0; round <= idx.length; round++) {
    const free = idx.filter((i) => !pinned.has(i));
    if (!free.length) break;
    let r = rest, S = 0, Q = 0;
    for (const i of idx) if (pinned.has(i)) r -= x[i] * vals[i];
    for (const i of free) { S += vals[i]; Q += vals[i] ** 2; }
    const lambda = Q > 1e-9 ? (r - S) / Q : 0;
    let worst = -1, worstBy = 0;
    for (const i of free) {
      const v = 1 + lambda * vals[i];
      const [lo, hi] = bounds[i];
      x[i] = Math.min(hi, Math.max(lo, v));
      const by = Math.abs(x[i] - v);
      if (by > worstBy + 1e-12) { worst = i; worstBy = by; }
    }
    if (worst < 0) break;
    pinned.add(worst);
  }
}

const roundStep = (v) => Math.round(v / STEP) * STEP;

// Like solve1, with a weight per scale: minimum of Σ w (x − 1)² with Σ x v = rest, within bounds. A lower
// weight lets that scale move more.
const SIDE_WEIGHT = 0.5;
const PROTEIN_FILL = 0.15; // how much a protein part may grow past the protein's need to make up calories
const SIDE_FILL = 1.25; // sides may grow this much past their usual most to make up calories
const PROTEIN_OVER_MAX = 30; // g over the protein target the planner goes at most to make up calories
function solveW(x, vals, w, rest, bounds) {
  const idx = x.map((_, i) => i);
  const pinned = new Set(idx.filter((i) => bounds[i][0] === bounds[i][1]));
  for (const i of pinned) x[i] = bounds[i][0];
  for (let round = 0; round <= idx.length; round++) {
    const free = idx.filter((i) => !pinned.has(i));
    if (!free.length) break;
    let r = rest, S = 0, Q = 0;
    for (const i of idx) if (pinned.has(i)) r -= x[i] * vals[i];
    for (const i of free) { S += vals[i]; Q += vals[i] ** 2 / w[i]; }
    const lambda = Q > 1e-9 ? (r - S) / Q : 0;
    let worst = -1, worstBy = 0;
    for (const i of free) {
      const v = 1 + (lambda * vals[i]) / w[i];
      const [lo, hi] = bounds[i];
      x[i] = Math.min(hi, Math.max(lo, v));
      const by = Math.abs(x[i] - v);
      if (by > worstBy + 1e-12) { worst = i; worstBy = by; }
    }
    if (worst < 0) break;
    pinned.add(worst);
  }
}

// The sides' bounds when making up calories: a little past the usual most.
const bFill = (it) => (it.b[0] === it.b[1] ? it.b : [it.b[0], it.b[1] * SIDE_FILL]);

function fitDay(items, target, fixed = { kcal: 0, protein: 0 }) {
  const n = items.length, idx = items.map((_, i) => i);
  const a = items.map((it) => (it.a[0] === it.a[1] ? it.a[0] : 1));
  const b = items.map((it) => (it.b[0] === it.b[1] ? it.b[0] : 1));
  for (let k = 0; k < 6; k++) {
    const restP = target.protein - fixed.protein - items.reduce((acc, it, i) => acc + b[i] * it.s.protein, 0);
    solve1(a, idx, items.map((it) => it.p.protein), restP, items.map((it) => it.a));
    const restK = target.kcal - fixed.kcal - items.reduce((acc, it, i) => acc + a[i] * it.p.kcal, 0);
    solve1(b, idx, items.map((it) => it.s.kcal), restK, items.map((it) => it.b));
  }
  // Still short of calories (lean dishes, a high target): the sides grow, the protein parts only a little
  // past what the protein needs (much more protein than the target is not wanted either), and never below
  // it. What is still missing then stays missing; the cost says so.
  const kcalNow = () => items.reduce((acc, it, i) => acc + a[i] * it.p.kcal + b[i] * it.s.kcal, 0) + fixed.kcal;
  if (kcalNow() < target.kcal * 0.98) {
    const x = [...a, ...b];
    const vals = [...items.map((it) => it.p.kcal), ...items.map((it) => it.s.kcal)];
    const weights = [...items.map(() => 1), ...items.map(() => SIDE_WEIGHT)];
    const pFill = (it, i) => [a[i], Math.max(a[i], Math.min(it.a[1], a[i] + PROTEIN_FILL))];
    const bounds = [...items.map((it, i) => (it.a[0] === it.a[1] ? it.a : pFill(it, i))), ...items.map(bFill)];
    solveW(x, vals, weights, target.kcal - fixed.kcal, bounds);
    for (let i = 0; i < n; i++) { a[i] = x[i]; b[i] = x[n + i]; }
    // The sides are as big as they go and the day is still well short: the protein parts grow, but only
    // to just within the calorie tolerance.
    const least = target.kcal * (1 - KCAL_TOLERANCE * 0.7);
    if (kcalNow() < least) {
      const y = [...a];
      const restK = least - fixed.kcal - items.reduce((acc, it, i) => acc + b[i] * it.s.kcal, 0);
      solveW(y, items.map((it) => it.p.kcal), items.map(() => 1), restK, items.map((it, i) => (it.a[0] === it.a[1] ? it.a : [a[i], Math.max(a[i], it.a[1])])));
      // Never past PROTEIN_OVER_MAX over the protein target: then the day stays a little short instead.
      const prot = (s) => fixed.protein + items.reduce((acc, it, i) => acc + s[i] * it.p.protein + b[i] * it.s.protein, 0);
      const cap = target.protein + PROTEIN_OVER_MAX, from = prot(a), to = prot(y);
      const t = to > cap && to > from ? Math.max(0, (cap - from) / (to - from)) : 1;
      for (let i = 0; i < n; i++) a[i] += t * (y[i] - a[i]);
    }
  }
  const clampRound = (v, [lo, hi]) => (lo === hi ? lo : Math.min(hi, Math.max(lo, roundStep(v))));
  for (let i = 0; i < n; i++) { a[i] = clampRound(a[i], items[i].a); b[i] = clampRound(b[i], bFill(items[i])); }
  const own = items.reduce((acc, it, i) => ({ kcal: acc.kcal + a[i] * it.p.kcal + b[i] * it.s.kcal, protein: acc.protein + a[i] * it.p.protein + b[i] * it.s.protein }), { kcal: 0, protein: 0 });
  const totals = { kcal: Math.round(own.kcal + fixed.kcal), protein: Math.round(own.protein + fixed.protein) };
  const missK = Math.max(0, Math.abs(totals.kcal - target.kcal) / target.kcal * 100 - 2);
  // Short of protein costs a lot; over it only a little, and only well over.
  const missP = Math.max(0, target.protein - totals.protein - 4) + 0.2 * Math.max(0, totals.protein - target.protein - 30);
  const free = (it, key) => it[key][0] !== it[key][1];
  const size = items.reduce((acc, it, i) => acc
    + (free(it, "a") ? (a[i] - 1) ** 2 + (totals.protein <= target.protein + 5 ? BIG_COST * Math.max(0, a[i] - NORMAL_MAX) ** 2 : 0) : 0)
    + (free(it, "b") ? 0.3 * (b[i] - 1) ** 2 : 0), 0);
  return { a, b, totals, cost: size + 5 * missK ** 2 + missP ** 2 };
}

// Fits the meals, with a top-up when that gives a clearly better day. The second top-up is only tried on
// top of the first.
function fitPlan(items, target) {
  const plain = { ...fitDay(items, target), extra: null, extra2: null };
  const order = suggestedTopups();
  if (!order.length) return plain;
  // Only for protein: when the meals fall short of it, or reach it only with a protein part too big.
  const short = plain.totals.protein < target.protein - 4;
  const atNormal = items.reduce((acc, it, i) => acc + (it.a[0] === it.a[1] ? it.a[0] : Math.min(NORMAL_MAX, it.a[1])) * it.p.protein + plain.b[i] * it.s.protein, 0);
  const need = target.protein - atNormal;
  // A protein part beyond a normal size only counts when the protein needed it, not the calories.
  const big = need > 4;
  // Or when the protein can't be had within the calories: a shake gives it with fewer than meat does.
  const overK = plain.totals.kcal > target.kcal * (1 + KCAL_TOLERANCE / 2);
  if (!short && !big && !overK) return plain;
  // A top-up covers the protein the meals can't give at a sensible size, not calories.
  const tooMuch = (protein) => !overK && protein > Math.max(0, need) + 20;
  let best = null;
  const consider = (fit, extra, extra2, extraCost) => {
    const cost = fit.cost + extraCost;
    if (!best || cost < best.cost) best = { ...fit, cost, extra, extra2 };
  };
  // The protein never ends up far over the target because of a top-up.
  const overP = (fit) => fit.totals.protein > target.protein + PROTEIN_OVER_MAX;
  order.forEach((ex, rank) => {
  const ex2 = order[(rank + 1) % order.length];
  const variants = [{ d: ex, water: false }, ...(ex.water ? [{ d: { ...ex, ...ex.water }, water: true }] : [])];
  const portions = Array.from({ length: Math.round(extraMax(ex) / EXTRA_STEP) }, (_, k) => (k + 1) * EXTRA_STEP);
  const rot = rank * ROTATION_COST;
  for (const v of variants) {
    for (const p of portions) {
      const fixed = { kcal: v.d.kcal * p, protein: v.d.protein * p };
      const extra = { dish: ex.id, portion: p, ...(v.water ? { water: true } : {}) };
      // More than one portion a day is a lot: from 1.5 on it costs a little more.
      const many = Math.max(0, p - 1) * 0.3;
      if (tooMuch(fixed.protein)) continue;
      const fit = fitDay(items, target, fixed);
      if (overP(fit)) continue;
      consider(fit, extra, null, rot + EXTRA_COST + many + (v.water ? WATER_COST : 0));
      if (ex2 && ex2.id !== ex.id && p <= 1.5) {
        for (let p2 = EXTRA_STEP; p2 <= extraMax(ex2); p2 += EXTRA_STEP) {
          const f2 = { kcal: fixed.kcal + ex2.kcal * p2, protein: fixed.protein + ex2.protein * p2 };
          if (tooMuch(f2.protein)) continue;
          const fit2 = fitDay(items, target, f2);
          if (overP(fit2)) continue;
          consider(fit2, extra, { dish: ex2.id, portion: p2 }, rot + 2 * EXTRA_COST + 0.2 + (v.water ? WATER_COST : 0));
        }
      }
    }
  }
  });
  return best && best.cost < plain.cost ? best : plain;
}

// --- Fixed sizes ---
// Lunch (or another dish at dinner) is sized once against an ordinary day: your breakfast and the family's
// dinner as they are, this dish in between. The same target gives the same amounts every day of the week.
function sizeMain(dishId, target) {
  const parts = (d, a, b) => { const { p, s } = partsOf({}, d); return { p, s, a, b }; };
  const items = [parts(breakfastFor(), [1, 1], [1, 1]), parts(dishOf(FAMILY_ID), [1, 1], [1, 1]), parts(dishOf(dishId), A_BOUNDS, B_BOUNDS)];
  const fit = fitPlan(items, target);
  return { portion: fit.a[2], side: fit.b[2], extra: fit.extra, extra2: fit.extra2 };
}
const sized = (slot, dishId, target) => {
  const { portion, side } = isMain(slot) && !isFamily(dishId) ? sizeMain(dishId, target) : { portion: 1, side: 1 };
  return { slot, dish: dishId, portion, side };
};
// The top-ups that go with a day's planned lunch.
function plannedExtras(day, target) {
  const m = day.meals.find((x) => x.slot === "lunch");
  const { extra, extra2 } = sizeMain(!m || isFamily(m.dish) || !dishOf(m.dish) ? lunchIds()[0] : m.dish, target);
  return { ...(extra ? { extra } : {}), ...(extra2 ? { extra2 } : {}) };
}
// Puts the planned top-ups on the day again, unless you chose them (or took them away).
function withExtras(day, target) {
  if (day.extraOff || extraOf(day)?.manual) return day;
  const { shake: _s, extra: _e, extra2: _e2, ...plain } = day;
  return { ...plain, ...plannedExtras(day, target) };
}

const replaceDay = (week, d, day) => ({ ...week, days: week.days.map((x, i) => (i === d ? day : x)) });
const slotIndex = (day, slot) => day.meals.findIndex((m) => m.slot === slot);

// --- The week's dishes ---
const breakfastFor = () => dishOf(breakfast) && isVisible(breakfast) ? dishOf(breakfast) : DISHES.frukost[0];

const menuDish = (d, slot) => (slot === "frukost" ? breakfastFor().id : slot === "lunch" ? lunchIds()[d < LUNCH_SPLIT ? 0 : 1] : FAMILY_ID);

// A planned day from the menu. Meals of `old` that are logged or past are kept (an older day's snack too,
// when it is past), and so are your top-up choices and what you ate besides the meals.
function planDay(week, d, old = null) {
  const passed = old ? passedOf(week.start, d, old) : new Set();
  const meals = [];
  for (const slot of ["frukost", "lunch", "mellanmal", "middag"]) {
    const i = old ? slotIndex(old, slot) : -1;
    if (i >= 0 && (isLogged(old.meals[i]) || passed.has(i))) meals.push(old.meals[i]);
    else if (slot !== "mellanmal") meals.push(sized(slot, menuDish(d, slot), week.target));
  }
  const day = { meals };
  if (old) {
    if (old.extraOff) day.extraOff = true;
    if (extraOf(old)?.manual) day.extra = extraOf(old);
    if (snacksOf(old).length) day.snacks = old.snacks;
  }
  return withExtras(day, week.target);
}

// Bumped when the planner changes in a way stored weeks should pick up (5: a fixed menu, fixed amounts).
export const PLAN_VERSION = 5;

// target = { kcal, protein }. Returns { start, target, v, days: [{ meals: [...] }] }.
export function generateWeek(start, target) {
  const week = { start, target, v: PLAN_VERSION, days: Array.from({ length: 7 }, () => ({ meals: [] })) };
  return { ...week, days: week.days.map((_, d) => planDay(week, d)) };
}

// A week stored by an older planner (four meals, or amounts that moved): days that are over stay as they
// were; the rest are planned again from the menu, keeping what was eaten or is past.
export function migrateWeek(week, target) {
  let next = { ...week, target, v: PLAN_VERSION, days: [...week.days] };
  for (let d = 0; d < 7; d++) {
    if (dayOver(next, d)) continue;
    next = replaceDay(next, d, planDay(next, d, week.days[d]));
  }
  return next;
}

// --- Changes from the day view ---
const editable = (week, d, slot) => {
  const day = week.days[d];
  if (!day) return -1;
  const i = slotIndex(day, slot);
  return i >= 0 ? i : -1;
};
// One meal changed; the rest of the day stands still.
const withMeal = (week, d, i, meal) => {
  const day = week.days[d];
  return replaceDay(week, d, { ...day, meals: day.meals.map((m, j) => (j === i ? meal : m)) });
};

// "Åt inte": the meal counts as nothing eaten. `on` false puts it back.
export function setSkip(week, d, slot, on) {
  const i = editable(week, d, slot);
  if (i < 0) return null;
  const { ate: _a, custom: _c, ...plain } = week.days[d].meals[i];
  return withMeal(week, d, i, on ? { ...plain, ate: 0 } : plain);
}

// "Åt något annat": the meal counts as { name, kcal, protein }; `custom` null puts the planned dish back.
export function setCustom(week, d, slot, custom) {
  const i = editable(week, d, slot);
  if (i < 0) return null;
  const { custom: _old, ate: _ate, manual: _m, fixed: _f, fixP: _p, tweak: _t, add: _ad, ...plain } = week.days[d].meals[i];
  return withMeal(week, d, i, custom ? { ...plain, custom } : plain);
}

// "+ Åt något extra": what you ate besides the meals.
export function addSnack(week, d, { name, kcal, protein, ...more }) {
  const day = week.days[d];
  if (!day || snacksOf(day).length >= SNACK_MAX || !finite(kcal) || !finite(protein)) return null;
  return replaceDay(week, d, { ...day, snacks: [...snacksOf(day), { name: name || "Något extra", kcal, protein, ...more }] });
}
export function removeSnack(week, d, i) {
  const day = week.days[d];
  if (!day || !snacksOf(day)[i]) return null;
  const { snacks, ...plain } = day;
  const left = snacks.filter((_, j) => j !== i);
  return replaceDay(week, d, left.length ? { ...plain, snacks: left } : plain);
}

// The meal at `slot` of day `d` with its dish, when its amounts can be changed (not "Åt något annat").
function dishMeal(week, d, slot) {
  const i = editable(week, d, slot);
  const m = i >= 0 ? week.days[d].meals[i] : null;
  const dd = m && !m.custom && !isSkipped(m) ? dishOf(m.dish) : null;
  return dd ? { i, m, dd } : null;
}
// The amount of ingredient `ing` at your factor 1.
function amountAtOne(m, dd, ing) {
  const scale = dd.lines ? (dd.lines[ing].part === "p" ? m.portion : sideOf(m)) : m.portion;
  return dd.ingredients[ing][1] * scale * (m.ate ?? 1);
}

// One ingredient set to `amount` (in its own unit; 0 = left out). Works on any meal, also one already
// eaten.
export function setAmount(week, d, slot, ing, amount) {
  const x = dishMeal(week, d, slot);
  if (!x || !(ing >= 0 && ing < x.dd.ingredients.length) || !(finite(amount) && amount >= 0)) return null;
  const { i, m, dd } = x;
  const per = amountAtOne(m, dd, ing);
  if (!(per > 0)) return null;
  const tweak = dd.ingredients.map((_, j) => tweakOf(m, j));
  const v = Math.min(TWEAK_MAX, Math.round((amount / per) * 1e4) / 1e4);
  if (Math.abs(v - tweak[ing]) < 1e-9) return null;
  tweak[ing] = v;
  const { fixP: _p, ...rest } = m;
  return withMeal(week, d, i, { ...rest, tweak, fixed: true });
}

// Puts a left-out ingredient (or one you changed) back at the app's amount. The dish itself is not changed.
export function restoreIngredient(week, d, slot, ing) {
  const x = dishMeal(week, d, slot);
  if (!x || !(ing >= 0 && ing < x.dd.ingredients.length)) return null;
  if (addsOf(x.m).some((item) => item.replaces === ing)) {
    const tweak = x.dd.ingredients.map((_, j) => j === ing ? 1 : tweakOf(x.m, j));
    return withMeal(week, d, x.i, { ...x.m, tweak, add: addsOf(x.m).filter((item) => item.replaces !== ing), fixed: true });
  }
  return setAmount(week, d, slot, ing, amountAtOne(x.m, x.dd, ing));
}

// One ingredient more or less: to the next whole step (10 g, one piece, half a dl; 25 % for other units).
export function tweakIngredient(week, d, slot, ing, dir) {
  const x = dishMeal(week, d, slot);
  if (!x || !(ing >= 0 && ing < x.dd.ingredients.length)) return null;
  const { m, dd } = x;
  const unit = dd.ingredients[ing][2];
  const step = TWEAK_UNIT_STEP[unit];
  const now = mealInfo(m).ingredients[ing].amount; // as shown
  let next;
  if (step) next = dir > 0 ? Math.floor(now / step + 1e-6) * step + step : Math.ceil(now / step - 1e-6) * step - step;
  else next = amountAtOne(m, dd, ing) * (tweakOf(m, ing) + dir * TWEAK_STEP);
  return setAmount(week, d, slot, ing, Math.max(0, next));
}

// --- Foods you add to a meal ---
// `food` = { nummer, name, kcal, protein, fat, carbs } per 100 g. `measure` = { unit, gpu, amount } for foods
// counted or poured (eggs in st, beer in cl, milk in dl; see foods.measureOf), or a number = grams per piece;
// anything else is weighed in grams.
export const ADD_STEP = { g: 10, st: 1, dl: 0.5, cl: 5, msk: 1, skivor: 1 };
export const ADD_UNITS = ["g", "st", "dl", "cl", "msk", "skivor"];
export function replaceIngredient(week, d, slot, ing, food, amount) {
  const x = dishMeal(week, d, slot);
  const { unit = "g", gpu = 1, step } = measureOf(food) ?? {};
  if (!x?.dd.lines?.[ing] || !food || !finite(amount) || amount <= 0 || amount * gpu > 5000) return null;
  const add = addsOf(x.m).filter((item) => item.replaces !== ing);
  if (add.length >= ADD_MAX) return null;
  const { name, nummer, kcal, protein, fat, carbs } = food;
  add.push({ name, nummer, kcal, protein, fat, carbs, unit, gpu, amount: amount / (x.m.ate ?? 1), replaces: ing, ...(step ? { step } : {}) });
  const tweak = x.dd.ingredients.map((_, j) => j === ing ? 0 : tweakOf(x.m, j));
  const { fixP: _p, ...rest } = x.m;
  return withMeal(week, d, x.i, { ...rest, tweak, add, fixed: true });
}

export function addFood(week, d, slot, food, measure = null) {
  const x = dishMeal(week, d, slot);
  if (!x || !food || addsOf(x.m).length >= ADD_MAX || ![food.kcal, food.protein, food.fat, food.carbs].every(finite)) return null;
  const ms = finite(measure) ? { unit: "st", gpu: measure, amount: 1 } : measure;
  const counted = isObject(ms) && ADD_UNITS.includes(ms.unit) && ms.unit !== "g" && finite(ms.gpu) && ms.gpu > 0 && finite(ms.amount) && ms.amount > 0;
  const item = {
    name: food.name, nummer: food.nummer, unit: counted ? ms.unit : "g", gpu: counted ? ms.gpu : 1,
    amount: counted ? ms.amount : Math.max(10, Math.round(defaultGrams(food) / 10) * 10),
    ...(counted && finite(ms.step) && ms.step > 0 ? { step: ms.step } : {}),
    kcal: food.kcal, protein: food.protein, fat: food.fat, carbs: food.carbs,
  };
  return withMeal(week, d, x.i, { ...x.m, add: [...addsOf(x.m), item], fixed: true });
}
// An added food's amount; 0 takes it away.
export function setAddAmount(week, d, slot, j, amount) {
  const x = dishMeal(week, d, slot);
  const list = x ? addsOf(x.m) : [];
  if (!x || !(j >= 0 && j < list.length) || !(finite(amount) && amount >= 0 && amount <= 5000)) return null;
  const unit = list[j].unit;
  const rounded = ["st", "msk", "skivor"].includes(unit) ? Math.round(amount * 100) / 100 : unit === "dl" ? Math.round(amount * 10) / 10 : Math.round(amount);
  const next = rounded > 0 ? list.map((a, k) => (k === j ? { ...a, amount: rounded / (x.m.ate ?? 1) } : a)) : list.filter((_, k) => k !== j);
  const { add: _a, ...rest } = x.m;
  return withMeal(week, d, x.i, { ...rest, ...(next.length ? { add: next } : {}), fixed: true });
}
export function stepAdd(week, d, slot, j, dir) {
  const x = dishMeal(week, d, slot);
  const a = x ? addsOf(x.m)[j] : null;
  if (!a) return null;
  const step = finite(a.step) && a.step > 0 ? a.step : ADD_STEP[a.unit] ?? 10;
  const amount = a.amount * (x.m.ate ?? 1);
  const next = dir > 0 ? Math.floor(amount / step + 1e-6) * step + step : Math.ceil(amount / step - 1e-6) * step - step;
  return setAddAmount(week, d, slot, j, Math.max(0, next));
}

// Hands the meal's amounts back to the app.
export function resetMeal(week, d, slot) {
  const i = editable(week, d, slot);
  if (i < 0) return null;
  const { fixP: _p, tweak: _t, fixed: _f, manual: _m, add, ...plain } = week.days[d].meals[i];
  const kept = addsOf({ add }).filter((item) => item.replaces === undefined);
  const again = { ...plain, ...sized(slot, plain.dish, week.target) };
  return withMeal(week, d, i, kept.length ? { ...again, add: kept } : again);
}
export const isTouched = (m) => !m.custom && (finite(m.fixP) || m.fixed || m.manual || Array.isArray(m.tweak) || addsOf(m).length > 0);

// The dish at the day's other main meal (lunch for dinner and the other way round), or null. The family's
// dinner can be both.
export function otherMain(day, slot) {
  if (!isMain(slot)) return null;
  const m = day.meals.find((x) => isMain(x.slot) && x.slot !== slot);
  return m && !m.custom && !isFamily(m.dish) ? m.dish : null;
}

// Another dish for one meal; at its fixed size. Null for an unknown day, slot or dish.
export function changeDish(week, d, slot, dishId) {
  const i = editable(week, d, slot);
  const chosen = dishOf(dishId);
  if (i < 0 || !fits(chosen, slot) || otherMain(week.days[d], slot) === dishId) return null;
  const kept = addsOf(week.days[d].meals[i]).filter((item) => item.replaces === undefined);
  return withMeal(week, d, i, { ...sized(slot, dishId, week.target), chosen: true, ...(kept.length ? { add: kept, fixed: true } : {}) });
}

export function useSavedRecipe(week, d, slot, dishId) {
  const source = dishMeal(week, d, slot);
  if (!source || !fits(dishOf(dishId), slot)) return null;
  const { i, m } = source;
  // The recipe already contains the amounts from the displayed meal.
  const scale = 1 / (m.ate ?? 1);
  const meal = { slot, dish: dishId, portion: scale, side: scale, chosen: true, fixed: true,
    ...(m.ate === undefined ? {} : { ate: m.ate }) };
  if (!dayOver(week, d)) return withMeal(week, d, i, meal);
  const day = week.days[d];
  return replaceDay(week, d, { ...day, meals: day.meals.map((row, j) => j === i ? meal : row) });
}

// --- The day's top-ups: up to two rows, `k` 0 or 1 ---
// Row 0: "auto" (planned with the lunch), "none", or a top-up you chose. Row 1 (only with a first one): a
// top-up you chose, or "none" to take it away. Choosing makes both rows yours.
export const TOPUP_ROWS = 2;
const KEYS = ["extra", "extra2"];
function withTopups(week, d, list, off = false) {
  const day = week.days[d];
  const { shake: _s, extra: _e, extra2: _e2, extraOff: _o, ...plain } = day;
  const next = { ...plain, ...(off ? { extraOff: true } : {}) };
  list.slice(0, TOPUP_ROWS).forEach((e, k) => { next[KEYS[k]] = { ...e, manual: true }; });
  return replaceDay(week, d, next);
}
const topupsOf = (day) => KEYS.map((k) => extraOf(day, k)).filter(Boolean);
const choosable = (id) => dishOf(id)?.slot === "mellanmal" && isListed(id);

export function setTopup(week, d, k, choice) {
  const day = week.days[d];
  if (!day || !(k === 0 || k === 1)) return null;
  const over = dayOver(week, d);
  const cur = topupsOf(day);
  if (k === 0 && choice === "auto") {
    if (over) return null;
    const { shake: _s, extra: _e, extra2: _e2, extraOff: _o, ...plain } = day;
    return replaceDay(week, d, withExtras(plain, week.target));
  }
  if (choice === "none") return k === 0 ? withTopups(week, d, [], true) : cur.length ? withTopups(week, d, cur.slice(0, 1)) : null;
  // The same top-up in both rows is one row with more portions.
  if (!choosable(choice) || (k === 1 && !cur.length) || cur.some((e, j) => j !== k && e.dish === choice)) return null;
  const portion = cur[k]?.dish === choice ? cur[k].portion : 1;
  const water = cur[k]?.dish === choice && cur[k].water ? { water: true } : {};
  const list = [...cur];
  list[k] = { dish: choice, portion, ...water };
  return withTopups(week, d, list);
}
// Half a portion more or less of row `k`.
export function stepTopup(week, d, k, dir) {
  const day = week.days[d];
  const cur = day ? topupsOf(day) : [];
  if (!cur[k]) return null;
  const portion = Math.round((cur[k].portion + dir * EXTRA_STEP) / EXTRA_STEP) * EXTRA_STEP;
  if (portion <= 0 || portion > EXTRA_MAX) return null;
  const list = [...cur];
  list[k] = { ...cur[k], portion };
  return withTopups(week, d, list);
}
export const EXTRA_PORTION_MAX = EXTRA_MAX;

// The protein still missing for the day's target (0 when reached).
export function proteinShort(day, target) {
  const goal = dayTarget(day, target);
  return Math.max(0, Math.round(goal.protein - dayTotals(day).protein));
}

// The day's top-up choice, as setTopup takes it.
export const extraPortions = (day, k = 0) => extraOf(day, KEYS[k])?.portion ?? 0;
export const extraChoice = (day) => (day.extraOff ? "none" : extraOf(day)?.manual ? extraOf(day).dish : "auto");

export function validateCustom(raw) {
  const errors = {};
  const num = (v) => { const s = String(v ?? "").trim().replace(",", "."); return s === "" ? NaN : Number(s); };
  const name = String(raw.name ?? "").trim().slice(0, 40);
  const kcal = num(raw.kcal), protein = num(raw.protein);
  if (!(kcal >= 0 && kcal <= 4000)) errors.kcal = "Ange kalorier mellan 0 och 4 000.";
  if (!(protein >= 0 && protein <= 300)) errors.protein = "Ange protein mellan 0 och 300 g.";
  return { values: { name, kcal: Math.round(kcal), protein: Math.round(protein) }, errors };
}

// --- Stored weeks ---
const validShare = (v) => finite(v) && v >= 0 && v <= 2 && Math.abs(v * 4 - Math.round(v * 4)) < 1e-9;
const validAdd = (a) => isObject(a) && typeof a.name === "string" && a.name !== "" && ADD_UNITS.includes(a.unit)
  && [a.amount, a.gpu, a.kcal, a.protein, a.fat, a.carbs].every(finite) && a.amount > 0 && a.gpu > 0
  && (a.replaces === undefined || (Number.isInteger(a.replaces) && a.replaces >= 0))
  && (a.step === undefined || (finite(a.step) && a.step > 0));
const validMeal = (m) => isObject(m) && DISH_SLOTS.includes(m.slot) && typeof m.dish === "string" && finite(m.portion)
  && (m.side === undefined || finite(m.side))
  && (m.custom === undefined || (isObject(m.custom) && finite(m.custom.kcal) && finite(m.custom.protein)))
  && (m.ate === undefined || validShare(m.ate))
  && (m.fixP === undefined || finite(m.fixP))
  && (m.tweak === undefined || (Array.isArray(m.tweak) && m.tweak.every(finite)))
  && (m.add === undefined || (Array.isArray(m.add) && m.add.length <= ADD_MAX && m.add.every(validAdd)))
  && ["water", "manual", "fixed", "chosen"].every((k) => m[k] === undefined || typeof m[k] === "boolean");
const extraPortion = (p) => finite(p) && p > 0 && p <= EXTRA_MAX && Math.abs(p / EXTRA_STEP - Math.round(p / EXTRA_STEP)) < 1e-9;
const validExtraObj = (e) => e === undefined || (isObject(e) && typeof e.dish === "string" && extraPortion(e.portion)
  && (e.water === undefined || typeof e.water === "boolean"));
const validExtra = (d) => (d.shake === undefined || d.shake === true || extraPortion(d.shake))
  && validExtraObj(d.extra) && validExtraObj(d.extra2)
  && (d.extraOff === undefined || typeof d.extraOff === "boolean")
  && (d.snacks === undefined || (Array.isArray(d.snacks) && d.snacks.every((x) => isObject(x) && typeof x.name === "string" && finite(x.kcal) && finite(x.protein))))
  && (d.done === undefined || typeof d.done === "boolean");
export const isWeek = (w) => isObject(w) && isObject(w.target) && typeof w.start === "string" && Array.isArray(w.days) && w.days.length === 7
  && w.days.every((d) => isObject(d) && validExtra(d) && Array.isArray(d.meals) && d.meals.length >= 1 && d.meals.length <= 5 && d.meals.every(validMeal));
export const resolves = (week) => week.days.every((day) => day.meals.every((m) => m.custom || dishOf(m.dish))
  && ["extra", "extra2"].every((k) => !extraOf(day, k) || dishOf(extraOf(day, k).dish)));

// Sizes the meals of the days not over again, after a new target, breakfast or recipe. Meals you logged or
// changed, and those past, stay. `ids` (a set of dish ids whose recipe changed): your per-ingredient amounts
// in those dishes follow the old ingredient list and are let go.
function resizeFrom(week, from, ids = new Set()) {
  return { ...week, days: week.days.map((day, d) => {
    if (d < from || dayOver(week, d)) return day;
    const meals = day.meals.map((m, i) => {
      if (isPinned(week, d, i) || m.slot === "mellanmal") return m;
      const { tweak, fixed: _f, add, ...rest } = m;
      if (isTouched(m) && !(ids.has(m.dish) && Array.isArray(tweak))) return m;
      const kept = addsOf({ add }).filter((item) => item.replaces === undefined);
      return { ...rest, ...sized(m.slot, m.dish, week.target), ...(kept.length ? { add: kept, fixed: true } : {}) };
    });
    return withExtras({ ...day, meals }, week.target);
  }) };
}
export function refitWeek(week, ids) {
  const uses = week.days.some((day, d) => !dayOver(week, d) && dayItems(day).some((m) => !m.custom && ids.has(m.dish)));
  return uses || ids.has(topup) || (topup2 && ids.has(topup2)) ? resizeFrom(week, 0, ids) : week;
}

// Same dishes, amounts sized for a new target (after a weigh-in or a new profile).
export const retarget = (week, target) => resizeFrom({ ...week, target, v: PLAN_VERSION }, 0);

// Meals from day `from` on that use a dish no longer on offer for that meal get the menu's.
export function replaceHidden(week, from) {
  return { ...week, days: week.days.map((day, d) => {
    if (d < from) return day;
    let changed = false;
    const meals = day.meals.map((m, i) => {
      if (m.custom || isPinned(week, d, i) || m.slot === "mellanmal" || (isVisible(m.dish) && fits(dishOf(m.dish), m.slot))) return m;
      changed = true;
      return sized(m.slot, menuDish(d, m.slot), week.target);
    });
    return changed ? withExtras({ ...day, meals }, week.target) : day;
  }) };
}

// The menu (everyday breakfast and the two lunches) on days `from`..6, except meals you changed, logged or
// that are past. Lunch is sized around the breakfast, so the amounts are worked out again too.
export function setMenuFrom(week, from) {
  const days = week.days.map((day, d) => (d < from ? day : { ...day, meals: day.meals.map((m, i) =>
    (!["frukost", "lunch"].includes(m.slot) || m.chosen || isTouched(m) || isPinned(week, d, i) ? m : { slot: m.slot, dish: menuDish(d, m.slot), portion: 1, side: 1 })) }));
  return resizeFrom({ ...week, days }, from);
}
