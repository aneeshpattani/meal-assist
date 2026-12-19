import { register } from "node:module";
import { pathToFileURL } from "node:url";

await register("./scripts/ts-bare-spec-loader.mjs", pathToFileURL("./"));

const { STARTER_DISHES } = await import("../src/prototype/data/starterCatalog.ts");
const {
  classifyExceptionSegment,
  parseNotebookLine,
  rankSuggestions,
  splitUnverifiedChip,
  tokenizeMeal,
} = await import("../src/prototype/tokenize.ts");
const { NOTEBOOK_LINES } = await import("../src/prototype/notebookLines.ts");

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function assert(condition, label) {
  if (!condition) fail(label);
}

function assertEqual(actual, expected, label) {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) fail(`${label}: expected ${right}, got ${left}`);
}

const dishes = STARTER_DISHES.map((dish) => ({
  ...dish,
  aliases: [],
  verified: true,
  createdLocally: false,
}));

assert(dishes.length === 108, `starter catalog should have 108 dishes, got ${dishes.length}`);

const riceLunch = tokenizeMeal(
  "rice velleri kaipaka curry beetroot kebab herbed chicken",
  dishes,
  "lunch"
);
assertEqual(
  riceLunch.chips.map((c) => c.label),
  ["Rice", "velleri kaipaka curry", "Beetroot Kebab", "Herbed Chicken"],
  "longest-match groups unmatched remainder"
);
assertEqual(riceLunch.chips[0].kind, "catalog", "rice is catalog");
assertEqual(riceLunch.chips[1].kind, "unverified", "velleri kaipaka curry unverified");
assertEqual(riceLunch.chips[2].kind, "catalog", "beetroot kebab catalog");
assertEqual(riceLunch.chips[3].kind, "catalog", "herbed chicken catalog");

const withAlias = dishes.map((d) =>
  d.id === "vellarikka-kaipakka-curry"
    ? { ...d, aliases: ["velleri kaipaka curry"] }
    : d
);
const aliased = tokenizeMeal(
  "rice velleri kaipaka curry beetroot kebab herbed chicken",
  withAlias,
  "lunch"
);
assertEqual(
  aliased.chips.map((c) => [c.label, c.kind, c.aliasOf ?? null]),
  [
    ["Rice", "catalog", null],
    ["Vellarikka Kaipakka Curry", "catalog", "velleri kaipaka curry"],
    ["Beetroot Kebab", "catalog", null],
    ["Herbed Chicken", "catalog", null],
  ],
  "learned alias resolves the unmatched fragment"
);

const fishFry = tokenizeMeal("rice cheera curry fish fry", dishes, "lunch");
assertEqual(
  fishFry.chips.map((c) => c.label),
  ["Rice", "cheera curry", "Fish Fry"],
  "unmatched group stops before the next catalog hit"
);

assertEqual(classifyExceptionSegment("fasting"), "fasting", "fasting exception");
assertEqual(classifyExceptionSegment("Order brikoven"), "order-in", "order brikoven");
assertEqual(classifyExceptionSegment("lunch out"), "eating-out", "lunch out");

const exceptions = parseNotebookLine("Eggs, lunch out, fasting", dishes, [
  "breakfast",
  "lunch",
  "dinner",
]);
assertEqual(exceptions.meals.breakfast?.chips[0].label, "Eggs", "eggs breakfast");
assertEqual(exceptions.meals.lunch?.chips[0].kind, "exception", "lunch out exception");
assertEqual(exceptions.meals.dinner?.chips[0].kind, "exception", "fasting exception");

const split = splitUnverifiedChip({
  id: "x",
  label: "carrot beans upperi",
  kind: "unverified",
  dishId: null,
});
assertEqual(
  split.map((c) => c.label),
  ["carrot", "beans", "upperi"],
  "split chip breaks multi-word unverified"
);

const empty = rankSuggestions("", dishes, "breakfast", [dishes[0].id]);
assert(
  empty.some((s) => s.kind === "exception-menu"),
  "empty tray includes Mark exception"
);

const typing = rankSuggestions("rice", dishes, "lunch");
assert(
  typing.some((s) => s.kind === "dish" && s.label === "Rice"),
  "rice ranks while typing"
);
assert(
  typing.every((s) => s.kind !== "create"),
  "exact catalog name does not show Create"
);

const unmatched = rankSuggestions("upperi", dishes, "lunch");
assertEqual(unmatched[unmatched.length - 1].kind, "create", "Create is pinned last");
assertEqual(unmatched[0].kind, "dish", "Create is not auto-selected first");
assert(
  unmatched[unmatched.length - 1].label.includes("upperi"),
  "Create uses the typed shorthand"
);

assert(NOTEBOOK_LINES.length === 20, "20 real notebook lines");

const loaded = parseNotebookLine(NOTEBOOK_LINES[6].raw, dishes, [
  "breakfast",
  "lunch",
  "dinner",
]);
assert(
  loaded.meals.lunch?.chips.length > 1,
  "multi-dish lunch tokenizes to several chips"
);

const { seedPastWeeks } = await import("../src/prototype/seedWeeks.ts");
const { mergeDishCatalog, starterDishes } = await import(
  "../src/prototype/catalog.ts"
);
const { addDays, mondayOf, todayISO } = await import("../src/prototype/dates.ts");
const { isWeekEmpty } = await import("../src/prototype/plan.ts");

const slots = ["breakfast", "lunch", "dinner"];
const seeded = seedPastWeeks(starterDishes());
const thisMonday = mondayOf(todayISO());
assert(
  isWeekEmpty(seeded.plan, thisMonday, slots),
  "current week stays empty after seeding past weeks"
);
assert(
  !isWeekEmpty(seeded.plan, addDays(thisMonday, -7), slots),
  "last week is seeded from notebook lines"
);
assert(
  !isWeekEmpty(seeded.plan, addDays(thisMonday, -14), slots),
  "two weeks ago is seeded from notebook lines"
);

const reviewOnce = seeded.dishes.filter((d) => !d.verified);
assert(reviewOnce.length > 0, "seeded weeks produce a review queue");
const doubled = mergeDishCatalog(seeded.dishes, [
  ...seeded.dishes,
  ...reviewOnce.map((d) => ({ ...d, id: `${d.id}-dup` })),
]);
assertEqual(
  doubled.filter((d) => !d.verified).length,
  reviewOnce.length,
  "reloading seeded weeks does not duplicate Needs review dishes"
);

const localId = riceLunch.created[0]?.id ?? "";
assert(
  localId.startsWith("local-") && !localId.includes("new-"),
  "unverified dishes use a stable local id"
);

console.log("prototype tokenize tests passed");
