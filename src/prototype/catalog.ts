import { STARTER_DISHES } from "./data/starterCatalog";
import { phraseKey } from "./ids";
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
  return {
    version: 1,
    dishes: starterDishes(),
    plan: {},
    teaSnacksEnabled: false,
    viewportReadout: false,
    recentPicks: {},
  };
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
