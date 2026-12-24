// Checks the weekly meal plan against js/meals.js. Run: node tools/meals-test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import * as meals from "../js/meals.js";
import * as foods from "../js/foods.js";
import * as calc from "../js/calc.js";

foods.setData(JSON.parse(fs.readFileSync(new URL("../data/livsmedel.json", import.meta.url), "utf8")));
meals.setAnalyzer(foods.macrosOf);
meals.applyDishes();
meals.setNow(null);

const P = calc.PROTEIN_G;
const mart = Math.round(calc.calorieTarget({ age: 35, heightCm: 170, weightKg: 82 }));
const T = { kcal: mart, protein: P };
const slotsOf = (day) => day.meals.map((m) => m.slot);
const mainsOf = (w) => w.days.flatMap((day) => day.meals.filter((m) => meals.MAIN.includes(m.slot)).map((m) => m.dish));
// --- Protein or side ---
{
  const f = (nr) => foods.foodByNumber(nr);
  assert.ok(meals.isProteinFood(f(1173)), "chicken");
  assert.ok(meals.isProteinFood(f(1225)), "egg");
  assert.ok(meals.isProteinFood(f(70)), "cottage cheese");
  assert.ok(meals.isProteinFood(f(1296)), "mackerel in tomato sauce");
  assert.ok(!meals.isProteinFood(f(9000001)), "protein bread is a side");
  assert.ok(!meals.isProteinFood(f(880)), "beans only stretch the protein: a side");
  assert.ok(!meals.isProteinFood(f(3140)), "nuts");
  assert.ok(!meals.isProteinFood(f(123)), "milk");
  const chicken = meals.dishOf("lunch-kyckling");
  assert.deepEqual(chicken.lines.map((l) => l.part), ["p", "s", "s"]);
}

// --- The menu: the same breakfast, two lunches, the family's dinner, the same amounts every day ---
for (const kcal of [1700, 1900, 2100, mart, 2400]) {
  const target = { kcal, protein: P };
  const w = meals.generateWeek("2026-11-09", target);
  assert.ok(meals.isWeek(w) && w.v === meals.PLAN_VERSION);
  w.days.forEach((day, d) => {
    assert.deepEqual(slotsOf(day), ["frukost", "lunch", "middag"]);
    assert.deepEqual(day.meals.map((m) => m.dish), ["frukost", d < 4 ? "lunch-kyckling" : "lunch-notfars", meals.FAMILY_ID]);
    assert.deepEqual(day, w.days[d < 4 ? 0 : 4], "days with the same lunch are identical");
    const t = meals.dayTotals(day);
    assert.ok(Math.abs(t.kcal - kcal) <= kcal * 0.08, `${kcal} day ${d}: ${t.kcal} kcal`);
    assert.ok(t.protein >= P - meals.PROTEIN_TOLERANCE && t.protein <= P + 35, `${kcal} day ${d}: ${t.protein} g`);
  });
}
{
  // A dish has one size, whatever day or meal it is put on.
  const a = meals.changeDish(meals.generateWeek("2026-11-09", T), 1, "lunch", "lunch-lax");
  const b = meals.changeDish(a, 5, "middag", "lunch-lax");
  assert.deepEqual(meals.mealInfo(a.days[1].meals[1]), meals.mealInfo(b.days[5].meals[2]));
  // Your own choice of lunches; one that is switched off gives way.
  meals.applyDishes({ lunches: ["lunch-torsk", "snabb-keso"] });
  assert.deepEqual(meals.lunchIds(), ["lunch-torsk", "snabb-keso"]);
  const own = meals.setMenuFrom(b, 2);
  assert.deepEqual(own.days.map((d) => d.meals[1].dish), ["lunch-kyckling", "lunch-lax", "lunch-torsk", "lunch-torsk", "snabb-keso", "snabb-keso", "snabb-keso"]);
  assert.equal(own.days[5].meals[2].dish, "lunch-lax", "a dinner you chose stays");
  meals.applyDishes({ lunches: ["lunch-torsk", "snabb-keso"], visible: { "lunch-torsk": false } });
  assert.deepEqual(meals.lunchIds(), ["lunch-kyckling", "snabb-keso"]);
  assert.ok(meals.replaceHidden(own, 0).days.every((d) => d.meals[1].dish !== "lunch-torsk"));
  meals.applyDishes({ breakfast: "frukost-kvarg" });
  assert.ok(meals.generateWeek("2026-11-09", T).days.every((d) => d.meals[0].dish === "frukost-kvarg"), "your everyday breakfast");
  meals.applyDishes();
  // The family's dinner can't be switched off or edited away, and is not in the dish list.
  meals.applyDishes({ visible: { [meals.FAMILY_ID]: false }, gone: { [meals.FAMILY_ID]: true } });
  assert.ok(meals.isVisible(meals.FAMILY_ID) && !meals.allDishes("huvudratt").some((d) => d.family));
  meals.applyDishes();
}

const w = meals.generateWeek("2026-11-09", T);

// --- Eating something else changes that meal and nothing more ---
{
  const rest = (wk, d, slot) => wk.days.map((day, i) => ({ ...day, meals: i === d ? day.meals.filter((m) => m.slot !== slot) : day.meals }));
  for (const change of [
    meals.setCustom(w, 3, "lunch", { name: "Pizza", kcal: 1000, protein: 45 }),
    meals.setSkip(w, 3, "lunch", true),
    meals.setAmount(w, 3, "lunch", 0, 100),
    meals.changeDish(w, 3, "lunch", "lunch-lax"),
  ]) {
    assert.deepEqual(rest(change, 3, "lunch"), rest(w, 3, "lunch"));
    assert.ok(meals.isWeek(change));
  }
  const pizza = meals.setCustom(w, 3, "lunch", { name: "Pizza", kcal: 1000, protein: 45 });
  assert.deepEqual(meals.setCustom(pizza, 3, "lunch", null), w, "back to the plan is exactly the plan");
  assert.deepEqual(meals.setSkip(meals.setSkip(w, 3, "lunch", true), 3, "lunch", false), w);
  assert.ok(meals.proteinShort(meals.setSkip(w, 3, "lunch", true).days[3], T) > 40);
  // Extras count, and can be taken away.
  const s = meals.addSnack(meals.addSnack(w, 3, { name: "Glass", kcal: 250, protein: 4 }), 3, { name: "", kcal: 90, protein: 1 });
  assert.equal(meals.dayTotals(s.days[3]).kcal, meals.dayTotals(w.days[3]).kcal + 340);
  assert.ok(meals.isWeek(s));
  assert.deepEqual(meals.removeSnack(meals.removeSnack(s, 3, 1), 3, 0), w);
  assert.equal(meals.removeSnack(w, 3, 0), null);
  assert.ok(!meals.isWeek({ ...w, days: w.days.map((d) => ({ ...d, snacks: [{ name: "x" }] })) }));
  // A new target does not reach back to days before today, or to what you logged.
  meals.setNow("2026-11-11", 15 * 60);
  const lower = meals.retarget(meals.setCustom(w, 4, "lunch", { name: "Pizza", kcal: 1000, protein: 45 }), { kcal: 1800, protein: P });
  assert.deepEqual(lower.days.slice(0, 2), w.days.slice(0, 2));
  assert.deepEqual(lower.days[2].meals, w.days[2].meals, "today's lunch is past");
  assert.equal(lower.days[4].meals[1].custom.name, "Pizza");
  assert.ok(lower.days[3].meals[1].side < w.days[3].meals[1].side, "sides smaller");
  meals.setNow(null);
}

// --- Foods added to a meal, typed amounts, the top-up per day ---
{
  const banana = { nummer: 1, name: "Banan", kcal: 90, protein: 1, fat: 0, carbs: 20 };
  const quark = { nummer: 2, name: "Skinka", kcal: 60, protein: 11, fat: 0, carbs: 4 };
  const a1 = meals.addFood(w, 3, "frukost", banana, 120);
  const b = a1.days[3].meals[0];
  assert.equal(b.add.length, 1);
  assert.equal(b.add[0].unit, "st");
  const info = meals.mealInfo(b);
  assert.ok(info.ingredients.some((i) => i.added && i.name === "Banan" && i.amount === 1));
  assert.ok(info.kcal >= meals.mealInfo(w.days[3].meals[0]).kcal + 100, "the banana counts");
  assert.ok(meals.isTouched(b) && meals.isWeek(a1));
  const a2 = meals.addFood(a1, 3, "lunch", quark);
  const q = a2.days[3].meals[1].add[0];
  assert.equal(q.unit, "g");
  assert.ok(q.amount >= 10 && q.amount % 10 === 0);
  const up = meals.stepAdd(a2, 3, "lunch", 0, 1);
  assert.equal(up.days[3].meals[1].add[0].amount, q.amount + 10);
  const typed = meals.setAddAmount(up, 3, "lunch", 0, 250);
  assert.equal(typed.days[3].meals[1].add[0].amount, 250);
  const gone = meals.setAddAmount(typed, 3, "lunch", 0, 0);
  assert.equal(gone.days[3].meals[1].add, undefined, "0 takes it away");
  // Poured: a light beer in cl, one bottle per step; milk in dl.
  const beer = { nummer: 1901, name: "Öl lättöl vol. % 2,3", kcal: 28, protein: 0.3, fat: 0, carbs: 3 };
  const b1 = meals.addFood(w, 3, "lunch", beer, { unit: "cl", gpu: 10, amount: 33, step: 33 });
  const bb = b1.days[3].meals[1].add[0];
  assert.equal(bb.unit, "cl"); assert.equal(bb.amount, 33);
  assert.ok(Math.abs(meals.mealInfo(b1.days[3].meals[1]).kcal - meals.mealInfo(w.days[3].meals[1]).kcal - 92) <= 1, "33 cl = 330 g");
  assert.equal(meals.stepAdd(b1, 3, "lunch", 0, 1).days[3].meals[1].add[0].amount, 66);
  assert.ok(meals.isWeek(b1));
  const milk = { nummer: 123, name: "Mjölk fett 3%", kcal: 60, protein: 3.5, fat: 3, carbs: 5 };
  const m1 = meals.addFood(w, 3, "lunch", milk, { unit: "dl", gpu: 103, amount: 2 });
  assert.equal(m1.days[3].meals[1].add[0].unit, "dl");
  assert.equal(meals.stepAdd(m1, 3, "lunch", 0, 1).days[3].meals[1].add[0].amount, 2.5);
  assert.equal(meals.setAddAmount(m1, 3, "lunch", 0, 1.25).days[3].meals[1].add[0].amount, 1.3);
  // An ingredient left out of one meal, then put back; the dish is not changed.
  const lunch0 = w.days[3].meals[1];
  const side = meals.dishOf(lunch0.dish).ingredients.length - 1;
  const off = meals.setAmount(w, 3, "lunch", side, 0);
  assert.equal(meals.mealInfo(off.days[3].meals[1]).ingredients[side].amount, 0);
  const back = meals.restoreIngredient(off, 3, "lunch", side);
  assert.equal(back.days[3].meals[1].tweak[side], 1);
  assert.equal(meals.mealInfo(back.days[3].meals[1]).ingredients[side].amount, meals.mealInfo(lunch0).ingredients[side].amount);
  const reset = meals.resetMeal(a1, 3, "frukost");
  assert.equal(reset.days[3].meals[0].add.length, 1, "the app's amounts again, your banana stays");
  assert.ok(!reset.days[3].meals[0].fixed);
  const swapped = meals.changeDish(a1, 3, "frukost", meals.DISHES.frukost.find((x) => x.id !== b.dish).id);
  assert.equal(swapped.days[3].meals[0].add.length, 1, "another dish keeps the banana");
  // A typed amount that rounds to nothing takes the food away (never a stored 0).
  const tiny = meals.setAddAmount(a2, 3, "lunch", 0, 0.4);
  assert.equal(tiny.days[3].meals[1].add, undefined);
  assert.ok(meals.isWeek(tiny));
  // Typed amount: exactly what you typed (whole pieces and 5 g steps).
  const lunch = meals.mealInfo(w.days[3].meals[1]).ingredients;
  const t = meals.setAmount(w, 3, "lunch", 0, 140);
  assert.equal(meals.mealInfo(t.days[3].meals[1]).ingredients[0].amount, 140, `typed 140 (was ${lunch[0].amount})`);
  assert.equal(meals.setAmount(w, 3, "lunch", 0, -1), null);
  const zero = meals.setAmount(w, 3, "lunch", 0, 0);
  assert.equal(meals.mealInfo(zero.days[3].meals[1]).ingredients[0].amount, 0, "0 leaves it out");
  // The top-up per day, also on a day that is over, and its portions.
  meals.setNow("2026-11-12", 12 * 60);
  const other = meals.allDishes("mellanmal").find((x) => x.id !== meals.topupId());
  const past = meals.setTopup(w, 1, 0, other.id);
  assert.equal(past.days[1].extra.dish, other.id, "yesterday's top-up can be changed");
  assert.deepEqual(past.days[1].meals, w.days[1].meals, "without touching yesterday's meals");
  assert.equal(meals.setTopup(w, 1, 0, "auto"), null, "no 'auto' for a day that is over");
  const more = meals.stepTopup(past, 1, 0, 1);
  assert.equal(more.days[1].extra.portion, 1.5);
  assert.equal(meals.stepTopup(meals.stepTopup(past, 1, 0, -1), 1, 0, -1), null, "not below half a portion");
  assert.ok(meals.isWeek(more));
  // On a day that is over a second top-up stays when the first is changed.
  const two = { ...w, days: w.days.map((x, i) => (i === 1 ? { ...x, extra: { dish: "snack-shake", portion: 1 }, extra2: { dish: "snack-kvarg", portion: 1 } } : x)) };
  assert.equal(meals.setTopup(two, 1, 0, "snack-kesofrukt").days[1].extra2?.dish, "snack-kvarg");
  // Your top-ups per day: the first and a second one, both kept as you chose them.
  const t1 = meals.setTopup(w, 4, 0, "snack-kesofrukt");
  assert.equal(t1.days[4].extra.dish, "snack-kesofrukt");
  assert.ok(t1.days[4].extra.manual && !t1.days[4].extra2, "the app adds nothing to what you chose");
  const t2 = meals.setTopup(t1, 4, 1, "snack-kvarg");
  assert.ok(t2.days[4].extra2?.manual);
  const t3 = meals.setTopup(t2, 4, 1, "snack-shake");
  assert.equal(t3.days[4].extra2.dish, "snack-shake");
  assert.equal(meals.extrasInfo(t3.days[4])[1].dish, "snack-shake", "the picker knows what is chosen");
  assert.equal(t3.days[4].extra.dish, "snack-kesofrukt", "the first stays");
  const t4 = meals.stepTopup(t3, 4, 1, 1);
  assert.equal(t4.days[4].extra2.portion, 1.5);
  const t5 = meals.setTopup(t4, 4, 1, "none");
  assert.ok(!t5.days[4].extra2 && t5.days[4].extra.dish === "snack-kesofrukt", "row 2 taken away");
  const t6 = meals.setTopup(t5, 4, 0, "none");
  assert.ok(!t6.days[4].extra && t6.days[4].extraOff);
  const t7 = meals.setTopup(t6, 4, 0, "auto");
  assert.deepEqual(t7.days[4], w.days[4], "back to the plan");
  assert.equal(meals.setTopup(t6, 4, 1, "snack-shake"), null, "no second without a first");
  assert.ok(meals.isWeek(t4));
  assert.equal(meals.setTopup(t3, 4, 0, "snack-shake"), null, "not the same top-up in both rows");
  const bare = { meals: [], extraOff: true };
  assert.equal(meals.proteinShort(bare, T), T.protein, "nothing eaten: all of it missing");
  assert.equal(meals.setTopup(t6, 4, 1, "none"), null);
  // Older weeks' shake shows its portions.
  assert.equal(meals.extraPortions({ meals: [], shake: 2 }), 2);
  meals.setNow(null);
}

// --- Per-ingredient amounts ---
{
  const dish = meals.dishOf(w.days[4].meals[1].dish);
  const side = dish.lines.findIndex((l, i) => l.part === "s" && dish.ingredients[i][2] === "g");
  const tw = meals.tweakIngredient(w, 4, "lunch", side, -1);
  const tm = tw.days[4].meals[1];
  assert.ok(tm.tweak[side] < 1);
  assert.ok(tm.fixed);
  const amt = (week) => meals.mealInfo(week.days[4].meals[1]).ingredients[side].amount;
  const unit = meals.mealInfo(w.days[4].meals[1]).ingredients[side].unit;
  assert.equal(unit, "g");
  assert.ok(amt(w) - amt(tw) > 0 && amt(w) - amt(tw) <= 10, `10 g less: ${amt(w)} → ${amt(tw)}`);
  assert.equal(amt(tw) % 10, 0, "on a whole 10 g");
  const up = meals.tweakIngredient(tw, 4, "lunch", side, 1);
  assert.equal(amt(up), amt(tw) + 10, "10 g more");
  assert.equal(meals.tweakIngredient(w, 4, "lunch", 99, 1), null);
  // Cooked grains step by half a decilitre, an amount you type is shown as typed.
  const grain = dish.ingredients.findIndex((i) => i[2] === "dl");
  const dl = (week) => meals.mealInfo(week.days[4].meals[1]).ingredients[grain].amount;
  assert.equal(dl(meals.tweakIngredient(w, 4, "lunch", grain, 1)), dl(w) + 0.5);
  assert.equal(dl(meals.setAmount(w, 4, "lunch", grain, 1.2)), 1.2);
}

// --- Swap a dish ---
{
  const sw = meals.changeDish(w, 1, "middag", "middag-lax");
  assert.equal(meals.changeDish(sw, 1, "lunch", "middag-lax"), null, "lunch can't be the dinner's dish");
  assert.ok(meals.changeDish(w, 6, "lunch", meals.FAMILY_ID), "the family's food can be both");
  assert.equal(meals.setTopup(w, 4, 0, "lunch-lax"), null, "a lunch is no top-up");
}

// --- Older weeks: four meals, one scale ---
{
  // A made-up catalog and weeks in the shape the four-meal planner (v3) stored them, as in real use: an
  // own dish, a "removed" built-in, eaten shares, "Åt något annat", an amount set by hand, a top-up.
  const own = { slot: "lunch", name: "Nötfärs, ris och bönor", kcal: 552, protein: 43, fat: 17, carbs: 51, meals: ["lunch", "middag"],
    ingredients: [["Nöt färs rå fett 10%", 140, "g", "Kött och fisk", 951], ["Ris jasmin kokt m. salt", 140, "g", "Bröd och spannmål", 2514]] };
  const four = (lunch, snack, dinner, extra = {}) => ({ meals: [
    { slot: "frukost", dish: "frukost", portion: 1.1 }, { slot: "lunch", dish: lunch, portion: 1.2 },
    { slot: "mellanmal", dish: snack, portion: 1.3 }, { slot: "middag", dish: dinner, portion: 1 }], ...extra });
  const eaten = (day) => ({ ...day, meals: day.meals.map((m) => ({ ...m, ate: 1 })) });
  const oldWeek = (start, days) => ({ start, target: { kcal: 2203, protein: 170 }, v: 3, days });
  const real = {
    dishes: { items: { "egen-a": own }, removed: { "snack-yoghurt": true, "lunch-kalkon": true } },
    meals: {
      "2026-10-26": oldWeek("2026-10-26", Array.from({ length: 7 }, () => four("lunch-notfars", "snack-yoghurt", "middag-kyckling"))),
      "2026-11-02": oldWeek("2026-11-02", [
        eaten(four("lunch-notfars", "snack-yoghurt", "middag-kyckling")),
        four("egen-a", "snack-keso", "middag-lax"),
        { ...four("middag-kyckling", "snack-keso", "middag-farssas"), meals: four("middag-kyckling", "snack-keso", "middag-farssas").meals.map((m) => (m.slot === "middag" ? { ...m, custom: { name: "Något annat", kcal: 1777, protein: 36 } } : m)) },
        { ...eaten(four("middag-lax", "snack-shake", "egen-a")), extraOff: true, adjust: -500 },
        { ...eaten(four("middag-torsk", "snack-keso", "egen-a")), adjust: -500, extra: { dish: "snack-shake", portion: 1.5, manual: true } },
        { ...four("egen-a", "snack-shake", "lunch-kalkon"), meals: four("egen-a", "snack-shake", "lunch-kalkon").meals.map((m) => (m.slot === "middag" ? { ...m, portion: 1.5, manual: true } : m)) },
        four("egen-a", "snack-yoghurt", "lunch-bonchili", { extra: { dish: "snack-shake", portion: 0.5 } }),
      ]),
      "2026-11-09": oldWeek("2026-11-09", Array.from({ length: 7 }, (_, d) => four(d % 2 ? "egen-a" : "lunch-torsk", "snack-keso", "middag-biff"))),
    },
  };
  meals.applyDishes(real.dishes);
  for (const wk of Object.values(real.meals)) assert.ok(meals.isWeek(wk) && meals.resolves(wk), `old week ${wk.start} reads`);
  const old = real.meals["2026-11-02"];
  const oldTotals = old.days.map((d) => meals.dayTotals(d).kcal);
  // Sunday 8 November at 15:00: Monday to Saturday are over, Sunday's breakfast and lunch are past.
  meals.setNow("2026-11-08", 15 * 60);
  const m = meals.migrateWeek(old, old.target);
  assert.equal(m.v, meals.PLAN_VERSION);
  for (let d = 0; d < 6; d++) assert.deepEqual(m.days[d], old.days[d], `day ${d} kept as it was`);
  assert.deepEqual(m.days.slice(0, 6).map((d) => meals.dayTotals(d).kcal), oldTotals.slice(0, 6), "old days count the same");
  const sun = m.days[6];
  assert.deepEqual(sun.meals.slice(0, 2), old.days[6].meals.slice(0, 2), "past meals of today kept");
  assert.deepEqual(slotsOf(sun), ["frukost", "lunch", "middag"], "today's snack (not yet past) is gone");
  assert.ok(meals.isWeek(m));
  // The coming week is planned again entirely.
  const next = meals.migrateWeek(real.meals["2026-11-09"], old.target);
  assert.ok(next.days.every((d) => slotsOf(d).join() === "frukost,lunch,middag"));
  assert.deepEqual([...new Set(mainsOf(next))].sort(), [meals.FAMILY_ID, "lunch-kyckling", "lunch-notfars"].sort());
  // A whole old week in the past stays as it was.
  const past = meals.migrateWeek(real.meals["2026-10-26"], old.target);
  assert.deepEqual(past.days, real.meals["2026-10-26"].days);
  meals.setNow(null);
  // Older "removed" dishes count as switched off, still resolved for the days that used them.
  assert.ok(!meals.isVisible("snack-yoghurt") && meals.dishOf("snack-yoghurt"));
  meals.applyDishes();
}

// --- Catalog ---
{
  assert.equal(meals.topupId(), "snack-shake");
  assert.equal(meals.topup2Id(), "snack-kvarg");
  for (const id of ["lunch-flask", "middag-wok", "lunch-kalkon", "middag-kalkon"]) assert.ok(!meals.isVisible(id), `${id} off`);
  assert.ok(meals.DISHES.frukost.length >= 4, "several breakfasts");
  assert.equal(meals.guessKind({ name: "Laxpasta", ingredients: [["Laxfilé", 150, "g"]] }), "fisk");
  assert.equal(meals.guessKind({ name: "Tonfisksallad", ingredients: [["Tonfisk i vatten", 150, "g"]] }), "snabb");
  assert.equal(meals.guessKind({ name: "Chili", ingredients: [["Nötfärs", 150, "g"]] }), "storkok");
  // A deleted own dish: not listed, not planned, still shown on days that used it.
  const item = { slot: "lunch", name: "Min gryta", kcal: 600, protein: 50, fat: 20, carbs: 50, ingredients: [["Nötfärs", 200, "g", "Kött och fisk"]] };
  meals.applyDishes({ deleted: { "egen-x": item } });
  assert.ok(meals.dishOf("egen-x") && !meals.isListed("egen-x") && !meals.isVisible("egen-x"));
  assert.ok(!meals.allDishes("huvudratt").some((d) => d.id === "egen-x"));
  meals.applyDishes({ items: { "egen-x": item } });
  assert.ok(meals.isVisible("egen-x") && meals.dishOf("egen-x").kind === "storkok");
  // Damaged data.
  meals.applyDishes({ items: { bad: { slot: "lunch", name: "", kcal: "x" } }, visible: "nope" });
  assert.ok(!meals.dishOf("bad"));
  meals.applyDishes();
  assert.ok(!meals.isWeek({ ...w, days: w.days.slice(1) }));
  assert.ok(!meals.isWeek({ ...w, days: w.days.map((d, i) => (i ? d : { meals: [{ slot: "lunch", dish: 3, portion: 1 }] })) }));
}

// --- Without the food database a dish is one part and planning still works ---
{
  meals.setAnalyzer(null);
  meals.applyDishes();
  const plain = meals.generateWeek("2026-11-09", T);
  assert.ok(plain.days.every((d) => meals.dayTotals(d).protein >= P - 15 && meals.isWeek(plain)));
  meals.setAnalyzer(foods.macrosOf);
  meals.applyDishes();
}

// --- Storage layer. There is no localStorage in Node, so every write fails: the catalog must roll back. ---
{
  const dishes = await import("../js/dishes.js");
  const ok = meals.validateDish({ name: "Gryta", ingredients: [["Nötfärs", 200, "g"]], kcal: 400, protein: 40, fat: 20, carbs: 0 }, "lunch");
  assert.equal(dishes.saveDish(null, "lunch", ok.values), null);
  assert.ok(!meals.allDishes("huvudratt").some((d) => d.id.startsWith("egen-")), "failed save leaves no own dish behind");
  assert.equal(dishes.setVisible("lunch-torsk", false), false);
  assert.ok(meals.isVisible("lunch-torsk"), "failed hide is rolled back");
  assert.equal(dishes.offBlock("snack-shake"), null, "any top-up in the list can be switched off");
  assert.equal(ok.values.kind, "storkok");
}

console.log("ok");

// The app's amounts for a dish: typical per ingredient, then the whole dish an ordinary portion.
{
  const f = (name, kcal, protein, fat, carbs) => ({ name, kcal, protein, fat, carbs });
  const salad = [f("Tonfisk i vatten konserv. avrunnen", 116, 26, 1, 0), f("Gurka", 12, 1, 0, 2), f("Tomat", 20, 1, 0, 3),
    f("Spenat färsk", 23, 3, 0, 1), f("Ägg rått", 140, 12, 10, 0), f("Pumpafrö", 580, 30, 49, 5), f("Solrosfrö", 600, 21, 51, 12),
    f("Olivolja", 884, 0, 100, 0), f("Äppelcidervinäger ättiksyra 7%", 20, 0, 0, 1)];
  const grams = meals.suggestGrams(salad, "middag");
  const kcal = grams.reduce((a, gr, i) => a + (salad[i].kcal * gr) / 100, 0);
  assert.ok(kcal > 450 && kcal < 750, `salad ${Math.round(kcal)} kcal`);
  assert.ok(grams[5] <= 25 && grams[6] <= 25, "seeds a sprinkle, not a meat portion");
  assert.ok(grams[8] <= 25, "vinegar a splash");
  assert.ok(grams[0] >= 100, "the fish is the bulk");
  assert.equal(meals.defaultGrams(f("Proteinpulver", 380, 75, 5, 8)), 30);
  assert.equal(meals.validateDish({ name: "x", ingredients: [["Torsk", 200, "g"]], kcal: 160, protein: 36, fat: 1, carbs: 0, auto: true }, "lunch").values.auto, true);
}

// Condiments by name, without catching ordinary foods that mention salt or spice.
{
  const gr = (name, kcal, protein, carbs) => meals.defaultGrams({ name, kcal, protein, fat: 1, carbs });
  assert.equal(gr("Äppelcidervinäger ättiksyra 7%", 20, 0, 1), 15);
  assert.equal(gr("Svartpeppar", 250, 10, 40), 15);
  assert.equal(gr("Ris kokt m. salt", 130, 3, 28), 150);
  assert.equal(gr("Blandfärs stekt tacokryddad", 250, 20, 2), 150);
  assert.equal(gr("Honungsmelon", 36, 1, 8), 100);
  assert.equal(gr("Pepparrot", 70, 2, 12), 100);
  assert.equal(gr("Rättika", 15, 1, 2), 100);
  assert.equal(gr("Ättika 12%", 20, 0, 0), 15);
  assert.equal(meals.legacyGrams({ kcal: 580, protein: 30, fat: 49, carbs: 5 }), 150);
}
