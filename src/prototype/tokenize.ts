import { commandScore } from "./commandScore";
import { phraseKey, slugify, uid } from "./ids";
import type {
  ExceptionType,
  MealChip,
  MealType,
  PrototypeDish,
  Suggestion,
} from "./types";
import { EXCEPTION_LABELS } from "./types";

export function normalizePhrase(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function splitWords(value: string): string[] {
  return normalizePhrase(value).split(" ").filter(Boolean);
}

type PhraseHit = {
  dish: PrototypeDish;
  via: "name" | "alias";
  phrase: string;
};

function phraseIndex(dishes: readonly PrototypeDish[]): Map<string, PhraseHit> {
  const map = new Map<string, PhraseHit>();
  for (const dish of dishes) {
    map.set(phraseKey(dish.name), {
      dish,
      via: "name",
      phrase: dish.name,
    });
    for (const alias of dish.aliases) {
      const key = phraseKey(alias);
      if (!key || map.has(key)) continue;
      map.set(key, { dish, via: "alias", phrase: alias });
    }
  }
  return map;
}

export function classifyExceptionSegment(text: string): ExceptionType | null {
  const n = phraseKey(text);
  if (!n) return null;
  if (/^fasting\b/.test(n) || n === "fast") return "fasting";
  if (
    /^(order|order in)\b/.test(n) ||
    n.includes("brikoven") ||
    n.includes("dinner order")
  ) {
    return "order-in";
  }
  if (
    n === "lunch out" ||
    n === "out" ||
    n.includes("eating out") ||
    /\b(lunch|dinner|breakfast)\s+out\b/.test(n)
  ) {
    return "eating-out";
  }
  if (n === "leftovers" || n === "leftover") return "leftovers";
  return null;
}

export function makeChip(
  partial: Omit<MealChip, "id"> & { id?: string }
): MealChip {
  return {
    id: partial.id ?? uid("chip"),
    label: partial.label,
    kind: partial.kind,
    dishId: partial.dishId,
    exceptionType: partial.exceptionType,
    aliasOf: partial.aliasOf,
  };
}

function catalogChip(hit: PhraseHit): MealChip {
  return makeChip({
    label: hit.dish.name,
    kind: "catalog",
    dishId: hit.dish.id,
    aliasOf: hit.via === "alias" ? hit.phrase : undefined,
  });
}

function unverifiedChip(label: string, dishId: string | null): MealChip {
  return makeChip({
    label,
    kind: "unverified",
    dishId,
  });
}

function exceptionChip(type: ExceptionType, label: string): MealChip {
  return makeChip({
    label,
    kind: "exception",
    dishId: null,
    exceptionType: type,
  });
}

function longestHitFrom(
  words: string[],
  start: number,
  index: Map<string, PhraseHit>
): { hit: PhraseHit; len: number } | null {
  for (let len = words.length - start; len >= 1; len--) {
    const phrase = words.slice(start, start + len).join(" ");
    const hit = index.get(phraseKey(phrase));
    if (hit) return { hit, len };
  }
  return null;
}

function nextHitIndex(
  words: string[],
  start: number,
  index: Map<string, PhraseHit>
): number {
  for (let i = start; i < words.length; i++) {
    if (longestHitFrom(words, i, index)) return i;
  }
  return words.length;
}

export type TokenizeResult = {
  chips: MealChip[];
  created: PrototypeDish[];
};

/**
 * Longest-match catalog + alias parse.
 * Consecutive unmatched words become one unverified chip so Split/Link can repair.
 * Whole-segment exceptions (Order in, Fasting, …) short-circuit before dish matching.
 */
export function tokenizeMeal(
  text: string,
  dishes: readonly PrototypeDish[],
  mealType: MealType
): TokenizeResult {
  const trimmed = normalizePhrase(text);
  if (!trimmed) return { chips: [], created: [] };

  const exception = classifyExceptionSegment(trimmed);
  if (exception) {
    return {
      chips: [exceptionChip(exception, trimmed)],
      created: [],
    };
  }

  const index = phraseIndex(dishes);
  const words = splitWords(trimmed);
  const chips: MealChip[] = [];
  const created: PrototypeDish[] = [];
  const createdKeys = new Set<string>();
  let i = 0;

  const ensureUnverifiedDish = (label: string): string => {
    const key = phraseKey(label);
    const existing =
      dishes.find(
        (d) => phraseKey(d.name) === key || d.aliases.some((a) => phraseKey(a) === key)
      ) || created.find((d) => phraseKey(d.name) === key);
    if (existing) return existing.id;
    if (createdKeys.has(key)) {
      return created.find((d) => phraseKey(d.name) === key)!.id;
    }
    const dish: PrototypeDish = {
      id: `${slugify(label) || "dish"}-${uid("new")}`,
      name: label,
      aliases: [],
      mealTypes: [mealType],
      notes: null,
      ingredients: [],
      verified: false,
      createdLocally: true,
    };
    created.push(dish);
    createdKeys.add(key);
    return dish.id;
  };

  while (i < words.length) {
    const match = longestHitFrom(words, i, index);
    if (match) {
      chips.push(catalogChip(match.hit));
      i += match.len;
      continue;
    }
    const end = nextHitIndex(words, i + 1, index);
    const label = words.slice(i, end).join(" ");
    chips.push(unverifiedChip(label, ensureUnverifiedDish(label)));
    i = end;
  }

  return { chips, created };
}

export function parseNotebookLine(
  raw: string,
  dishes: readonly PrototypeDish[],
  teaSnacksEnabled: boolean
): { meals: Partial<Record<MealType, TokenizeResult>>; leftoverSegments: string[] } {
  const segments = raw
    .split(",")
    .map((part) => normalizePhrase(part))
    .filter(Boolean);
  const mealSlots: MealType[] = teaSnacksEnabled
    ? ["breakfast", "lunch", "dinner", "tea", "snack"]
    : ["breakfast", "lunch", "dinner"];
  const meals: Partial<Record<MealType, TokenizeResult>> = {};
  const leftoverSegments: string[] = [];
  segments.forEach((segment, idx) => {
    if (idx < mealSlots.length) {
      meals[mealSlots[idx]] = tokenizeMeal(segment, dishes, mealSlots[idx]);
    } else {
      leftoverSegments.push(segment);
    }
  });
  return { meals, leftoverSegments };
}

const MEAL_BOOST = 1.08;

export function rankSuggestions(
  query: string,
  dishes: readonly PrototypeDish[],
  mealType: MealType,
  recentIds: readonly string[] = [],
  limit = 20
): Suggestion[] {
  const q = normalizePhrase(query);
  if (!q) {
    const recent: Suggestion[] = [];
    for (const id of recentIds) {
      const dish = dishes.find((d) => d.id === id);
      if (!dish) continue;
      recent.push({
        id: `recent-${dish.id}`,
        kind: "dish",
        label: dish.name,
        dishId: dish.id,
        sublabel: dish.aliases[0],
      });
      if (recent.length >= 4) break;
    }
    recent.push({
      id: "exception-menu",
      kind: "exception-menu",
      label: "Mark exception…",
    });
    return recent;
  }

  const scored: Suggestion[] = [];
  for (const dish of dishes) {
    const aliasHit = dish.aliases.find(
      (alias) => commandScore(alias, q) > commandScore(dish.name, q)
    );
    let score = commandScore(dish.name, q, dish.aliases);
    if (score <= 0) continue;
    if (dish.mealTypes.includes(mealType)) score *= MEAL_BOOST;
    scored.push({
      id: `dish-${dish.id}`,
      kind: "dish",
      label: dish.name,
      dishId: dish.id,
      score,
      aliasHit,
      sublabel: aliasHit
        ? `also “${aliasHit}”`
        : dish.verified
          ? undefined
          : "Needs review",
    });
  }
  scored.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const top = scored.slice(0, limit);
  const exact = dishes.some((d) => phraseKey(d.name) === phraseKey(q));
  if (!exact && q.length > 0) {
    top.push({
      id: `create-${phraseKey(q)}`,
      kind: "create",
      label: `+ Create “${q}”`,
      sublabel: q,
    });
  }
  return top;
}

export function exceptionSuggestions(): Suggestion[] {
  return (Object.keys(EXCEPTION_LABELS) as ExceptionType[]).map((type) => ({
    id: `ex-${type}`,
    kind: "exception",
    label: EXCEPTION_LABELS[type],
    exceptionType: type,
  }));
}

export function splitUnverifiedChip(chip: MealChip): MealChip[] {
  if (chip.kind !== "unverified") return [chip];
  const words = splitWords(chip.label);
  if (words.length <= 1) return [chip];
  return words.map((word) =>
    unverifiedChip(word, null)
  );
}

export function isImeGuard(event: {
  nativeEvent?: { isComposing?: boolean };
  isComposing?: boolean;
  keyCode?: number;
}): boolean {
  return Boolean(
    event.nativeEvent?.isComposing || event.isComposing || event.keyCode === 229
  );
}

export { unverifiedChip, exceptionChip };
