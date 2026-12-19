import type {
  DayMeals,
  MealChip,
  MealType,
  RecentPicks,
  WeekPlan,
} from "./types";
import { CORE_MEALS, MEAL_ORDER } from "./types";
import { addDays, weekDates } from "./dates";

export function mealsForHousehold(
  teaEnabled: boolean,
  snacksEnabled = false
): MealType[] {
  const meals: MealType[] = [...CORE_MEALS];
  if (teaEnabled) meals.push("tea");
  if (snacksEnabled) meals.push("snack");
  return meals;
}

export function getChips(
  plan: WeekPlan,
  date: string,
  meal: MealType
): MealChip[] {
  return plan[date]?.[meal] ?? [];
}

export function setChips(
  plan: WeekPlan,
  date: string,
  meal: MealType,
  chips: MealChip[]
): WeekPlan {
  const day: DayMeals = { ...(plan[date] ?? {}) };
  if (chips.length === 0) {
    delete day[meal];
  } else {
    day[meal] = chips;
  }
  const next = { ...plan };
  if (Object.keys(day).length === 0) {
    delete next[date];
  } else {
    next[date] = day;
  }
  return next;
}

export function mealSummary(
  day: DayMeals | undefined,
  meals: readonly MealType[]
): string {
  if (!day) return "Nothing planned";
  const parts: string[] = [];
  for (const meal of meals) {
    const chips = day[meal];
    if (!chips || chips.length === 0) continue;
    const labels = chips.map((c) => c.label).join(" · ");
    parts.push(labels);
  }
  return parts.length > 0 ? parts.join("  ·  ") : "Nothing planned";
}

export function countEmptyMeals(
  plan: WeekPlan,
  weekStart: string,
  meals: readonly MealType[]
): number {
  let empty = 0;
  for (const date of weekDates(weekStart)) {
    for (const meal of meals) {
      if (getChips(plan, date, meal).length === 0) empty += 1;
    }
  }
  return empty;
}

export function nextEmptyMeal(
  plan: WeekPlan,
  weekStart: string,
  meals: readonly MealType[],
  fromDate: string,
  fromMeal: MealType
): { date: string; meal: MealType } | null {
  const dates = weekDates(weekStart);
  const startDateIdx = Math.max(0, dates.indexOf(fromDate));
  const startMealIdx = Math.max(0, meals.indexOf(fromMeal));
  for (let d = startDateIdx; d < dates.length; d++) {
    const mealStart = d === startDateIdx ? startMealIdx : 0;
    for (let m = mealStart; m < meals.length; m++) {
      if (getChips(plan, dates[d], meals[m]).length === 0) {
        return { date: dates[d], meal: meals[m] };
      }
    }
  }
  return null;
}

export function nextMealSlot(
  date: string,
  meal: MealType,
  meals: readonly MealType[]
): { date: string; meal: MealType } {
  const idx = meals.indexOf(meal);
  if (idx >= 0 && idx < meals.length - 1) {
    return { date, meal: meals[idx + 1] };
  }
  return { date: addDays(date, 1), meal: meals[0] };
}

export function previousMealSlot(
  date: string,
  meal: MealType,
  meals: readonly MealType[]
): { date: string; meal: MealType } {
  const idx = meals.indexOf(meal);
  if (idx > 0) {
    return { date, meal: meals[idx - 1] };
  }
  return { date: addDays(date, -1), meal: meals[meals.length - 1] };
}

export function isWeekEmpty(
  plan: WeekPlan,
  weekStart: string,
  meals: readonly MealType[]
): boolean {
  return countEmptyMeals(plan, weekStart, meals) === meals.length * 7;
}

export function clearWeek(plan: WeekPlan, weekStart: string): WeekPlan {
  const next = { ...plan };
  for (const date of weekDates(weekStart)) {
    delete next[date];
  }
  return next;
}

export function weekHasAnyMeals(
  plan: WeekPlan,
  weekStart: string,
  meals: readonly MealType[]
): boolean {
  return !isWeekEmpty(plan, weekStart, meals);
}

export function copyWeek(plan: WeekPlan, fromStart: string, toStart: string): WeekPlan {
  let next = { ...plan };
  for (let i = 0; i < 7; i++) {
    const from = addDays(fromStart, i);
    const to = addDays(toStart, i);
    const day = plan[from];
    if (!day) {
      const cleared = { ...next };
      delete cleared[to];
      next = cleared;
      continue;
    }
    const cloned: DayMeals = {};
    for (const [meal, chips] of Object.entries(day)) {
      if (!chips) continue;
      cloned[meal as MealType] = chips.map((chip) => ({
        ...chip,
        id: `${chip.id}-copy-${to}`,
      }));
    }
    next = { ...next, [to]: cloned };
  }
  return next;
}

export function rememberRecent(
  recent: RecentPicks,
  meal: MealType,
  dishId: string | null
): RecentPicks {
  if (!dishId) return recent;
  const existing = recent[meal] ?? [];
  return {
    ...recent,
    [meal]: [dishId, ...existing.filter((id) => id !== dishId)].slice(0, 8),
  };
}

export function moveChip(
  chips: MealChip[],
  chipId: string,
  direction: -1 | 1
): MealChip[] {
  const idx = chips.findIndex((c) => c.id === chipId);
  if (idx < 0) return chips;
  const nextIdx = idx + direction;
  if (nextIdx < 0 || nextIdx >= chips.length) return chips;
  const next = [...chips];
  const [chip] = next.splice(idx, 1);
  next.splice(nextIdx, 0, chip);
  return next;
}
