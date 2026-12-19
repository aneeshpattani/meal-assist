"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "./AppIcon";
import { commandScore } from "./commandScore";
import { phraseKey } from "./ids";
import type { MealType, PrototypeDish } from "./types";
import { MEAL_LABELS } from "./types";

type Filter = "all" | "review" | MealType;

const FILTERS: { id: Filter; label: (n: number) => string }[] = [
  { id: "all", label: () => "All" },
  { id: "review", label: (n) => `Needs review (${n})` },
  { id: "breakfast", label: () => "Breakfast" },
  { id: "lunch", label: () => "Lunch" },
  { id: "dinner", label: () => "Dinner" },
];

type DishesViewProps = {
  dishes: PrototypeDish[];
  onBack: () => void;
  onAdd: (name: string) => void;
  onConfirm: (dishId: string) => void;
  onOpenReview: (dish: PrototypeDish) => void;
};

export function DishesView({
  dishes,
  onBack,
  onAdd,
  onConfirm,
  onOpenReview,
}: DishesViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const reviewCount = dishes.filter((d) => !d.verified).length;

  const visible = useMemo(() => {
    const q = query.trim();
    return dishes
      .filter((dish) => {
        if (filter === "review") return !dish.verified;
        if (filter !== "all") return dish.mealTypes.includes(filter);
        return true;
      })
      .map((dish) => ({
        dish,
        score: q ? commandScore(dish.name, q, dish.aliases) : 1,
      }))
      .filter((row) => (q ? row.score > 0 : true))
      .sort((a, b) => b.score - a.score)
      .map((row) => row.dish);
  }, [dishes, filter, query]);

  const exact = dishes.some((d) => phraseKey(d.name) === phraseKey(query));

  return (
    <div className="proto-dishes-view">
      <div className="proto-sheet-header" style={{ padding: "0 0 8px" }}>
        <div>
          <h2 className="proto-sheet-title">Dishes</h2>
          <p className="proto-sheet-desc">
            Search {dishes.length} dishes or aliases…
          </p>
        </div>
        <button type="button" className="proto-text-btn" onClick={onBack}>
          Week
        </button>
      </div>
      <label className="proto-search">
        <AppIcon name="search" size={18} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${dishes.length} dishes or aliases…`}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </label>
      <div className="proto-filters">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`proto-filter ${filter === item.id ? "is-on" : ""}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label(reviewCount)}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="proto-empty">
          <p>No dish matches “{query}”</p>
          {query.trim() && !exact ? (
            <button
              type="button"
              className="proto-cta"
              onClick={() => onAdd(query.trim())}
            >
              + Add “{query.trim()}” to Dishes
            </button>
          ) : null}
        </div>
      ) : (
        visible.map((dish) => (
          <div key={dish.id} className="proto-dish-row">
            <button
              type="button"
              onClick={() => onOpenReview(dish)}
              style={{ textAlign: "left" }}
            >
              <strong>{dish.name}</strong>
              <small>
                {dish.mealTypes.map((m) => MEAL_LABELS[m]).join(" · ")}
                {dish.aliases.length > 0
                  ? ` · aliases: ${dish.aliases.join(", ")}`
                  : ""}
                {!dish.verified ? " · Needs review" : ""}
              </small>
            </button>
            {!dish.verified ? (
              <button
                type="button"
                className="proto-text-btn"
                style={{ alignSelf: "flex-start", marginTop: 8 }}
                onClick={() => onConfirm(dish.id)}
              >
                Confirm as dish
              </button>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}
