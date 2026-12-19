export type MealTag = "breakfast" | "lunch" | "dinner";

export type MealType = MealTag | "tea" | "snack";

export type ChipKind = "catalog" | "unverified" | "exception";

export type ExceptionType =
  | "order-in"
  | "eating-out"
  | "fasting"
  | "leftovers"
  | "note";

export type MealChip = {
  id: string;
  label: string;
  kind: ChipKind;
  dishId: string | null;
  exceptionType?: ExceptionType;
  aliasOf?: string;
};

export type PrototypeDish = {
  id: string;
  name: string;
  aliases: string[];
  mealTypes: MealType[];
  notes: string | null;
  ingredients: string[];
  verified: boolean;
  createdLocally: boolean;
};

export type DayMeals = Partial<Record<MealType, MealChip[]>>;

export type WeekPlan = Record<string, DayMeals>;

export type RecentPicks = Partial<Record<MealType, string[]>>;

export type PrototypePersisted = {
  version: 2;
  dishes: PrototypeDish[];
  plan: WeekPlan;
  teaEnabled: boolean;
  snacksEnabled: boolean;
  viewportReadout: boolean;
  recentPicks: RecentPicks;
};

export type PrototypeTab = "menu" | "dishes" | "settings";

export type SuggestionKind = "dish" | "create" | "exception-menu" | "exception";

export type Suggestion = {
  id: string;
  kind: SuggestionKind;
  label: string;
  sublabel?: string;
  dishId?: string;
  exceptionType?: ExceptionType;
  score?: number;
  aliasHit?: string;
};

export const MEAL_ORDER: MealType[] = [
  "breakfast",
  "lunch",
  "dinner",
  "tea",
  "snack",
];

export const CORE_MEALS: MealType[] = ["breakfast", "lunch", "dinner"];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  tea: "Evening tea",
  snack: "Snack",
};

export const MEAL_SHORT: Record<MealType, string> = {
  breakfast: "B",
  lunch: "L",
  dinner: "D",
  tea: "T",
  snack: "S",
};

export const MEAL_PLACEHOLDERS: Record<MealType, string> = {
  breakfast: "Add breakfast…",
  lunch: "Add lunch…",
  dinner: "Add dinner…",
  tea: "Add tea…",
  snack: "Add snack…",
};

export const EXCEPTION_LABELS: Record<ExceptionType, string> = {
  "order-in": "Order in",
  "eating-out": "Eating out",
  fasting: "Fasting",
  leftovers: "Leftovers",
  note: "Note",
};

export const STORAGE_KEY = "meal-assist-prototype:v2";
export const LEGACY_STORAGE_KEY = "meal-assist-prototype:v1";
