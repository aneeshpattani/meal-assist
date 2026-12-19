import { addDays, mondayOf, todayISO, weekDates } from "./dates";
import { phraseKey } from "./ids";
import { NOTEBOOK_LINES } from "./notebookLines";
import { mealsForHousehold, setChips } from "./plan";
import { parseNotebookLine } from "./tokenize";
import type { PrototypeDish, WeekPlan } from "./types";

function mergeCreated(
  dishes: PrototypeDish[],
  created: PrototypeDish[]
): PrototypeDish[] {
  if (created.length === 0) return dishes;
  const next = [...dishes];
  for (const dish of created) {
    if (next.some((d) => d.id === dish.id || phraseKey(d.name) === phraseKey(dish.name))) {
      continue;
    }
    next.push(dish);
  }
  return next;
}

function fillWeekFromLines(
  plan: WeekPlan,
  dishes: PrototypeDish[],
  weekStart: string,
  lineStart: number
): { plan: WeekPlan; dishes: PrototypeDish[] } {
  const dates = weekDates(weekStart);
  const slots = mealsForHousehold(false, false);
  let nextPlan = plan;
  let nextDishes = dishes;
  dates.forEach((date, index) => {
    const line = NOTEBOOK_LINES[lineStart + index];
    if (!line) return;
    const parsed = parseNotebookLine(line.raw, nextDishes, slots);
    for (const meal of slots) {
      const result = parsed.meals[meal];
      if (!result) {
        nextPlan = setChips(nextPlan, date, meal, []);
        continue;
      }
      nextDishes = mergeCreated(nextDishes, result.created);
      nextPlan = setChips(nextPlan, date, meal, result.chips);
    }
  });
  return { plan: nextPlan, dishes: nextDishes };
}

/** Current week stays empty; last week and two weeks ago are filled from Menu.md. */
export function seedPastWeeks(dishes: PrototypeDish[]): {
  plan: WeekPlan;
  dishes: PrototypeDish[];
} {
  const thisMonday = mondayOf(todayISO());
  const lastMonday = addDays(thisMonday, -7);
  const priorMonday = addDays(thisMonday, -14);
  const last = fillWeekFromLines({}, dishes, lastMonday, 0);
  return fillWeekFromLines(last.plan, last.dishes, priorMonday, 7);
}

export function fillCurrentWeekFromNotebook(
  plan: WeekPlan,
  dishes: PrototypeDish[],
  weekStart: string
): { plan: WeekPlan; dishes: PrototypeDish[] } {
  return fillWeekFromLines(plan, dishes, weekStart, 0);
}
