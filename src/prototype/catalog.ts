import { STARTER_DISHES } from "./data/starterCatalog";
import { phraseKey } from "./ids";
import { seedPastWeeks } from "./seedWeeks";
import type { PrototypeDish, PrototypePersisted } from "./types";

export function starterDishes(): PrototypeDish[] {
  return STARTER_DISHES.map((dish) => ({
    id: dish.id,
    name: dish.name,
    aliases: [],
    mealTypes: [...dish.mealTypes],
    notes: dish.notes,
    ingredients: [...dish.ingredients],
    verified: true,
    createdLocally: false,
  }));
}

export function emptyPersisted(): PrototypePersisted {
  const dishes = starterDishes();
  const seeded = seedPastWeeks(dishes);
  return {
    version: 2,
    dishes: seeded.dishes,
    plan: seeded.plan,
    teaEnabled: false,
    snacksEnabled: false,
    viewportReadout: false,
    recentPicks: {},
  };
}

/** Dedupes by name. Saved local dishes win so plan chip ids stay valid. */
export function mergeDishCatalog(
  base: PrototypeDish[],
  saved: PrototypeDish[]
): PrototypeDish[] {
  const byKey = new Map<string, PrototypeDish>();
  for (const dish of base) {
    byKey.set(phraseKey(dish.name), dish);
  }
  for (const dish of saved) {
    const key = phraseKey(dish.name);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, dish);
      continue;
    }
    if (!existing.createdLocally && !dish.createdLocally) {
      byKey.set(key, {
        ...existing,
        aliases: Array.isArray(dish.aliases) ? dish.aliases : existing.aliases,
        verified: dish.verified ?? existing.verified,
      });
      continue;
    }
    byKey.set(key, {
      ...dish,
      aliases: Array.isArray(dish.aliases) ? dish.aliases : existing.aliases,
      verified: dish.verified ?? existing.verified,
    });
  }
  return [...byKey.values()];
}

export function mergeCreatedDishes(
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

export function findDish(
  dishes: readonly PrototypeDish[],
  id: string | null | undefined
): PrototypeDish | undefined {
  if (!id) return undefined;
  return dishes.find((d) => d.id === id);
}

export function needsReview(dishes: readonly PrototypeDish[]): PrototypeDish[] {
  return dishes.filter((d) => !d.verified);
}
