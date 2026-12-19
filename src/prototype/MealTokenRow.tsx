"use client";

import type { FocusEvent, KeyboardEvent, Ref } from "react";
import type { MealChip, MealType, Suggestion } from "./types";
import { MEAL_LABELS, MEAL_PLACEHOLDERS } from "./types";

type MealTokenRowProps = {
  meal: MealType;
  chips: MealChip[];
  draft: string;
  isActive: boolean;
  selectedChipId: string | null;
  highlightedIndex: number;
  suggestions: Suggestion[];
  trayId: string;
  enterKeyHint: "next" | "done";
  reserveTraySpace?: boolean;
  inputRef: Ref<HTMLInputElement>;
  rowRef: Ref<HTMLDivElement>;
  onDraftChange: (value: string) => void;
  onFocus: () => void;
  onBlur: (event: FocusEvent<HTMLInputElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onChipActivate: (chip: MealChip) => void;
};

export function MealTokenRow({
  meal,
  chips,
  draft,
  isActive,
  selectedChipId,
  highlightedIndex,
  suggestions,
  trayId,
  enterKeyHint,
  reserveTraySpace = false,
  inputRef,
  rowRef,
  onDraftChange,
  onFocus,
  onBlur,
  onKeyDown,
  onChipActivate,
}: MealTokenRowProps) {
  const activeOption =
    isActive && highlightedIndex >= 0 ? suggestions[highlightedIndex] : undefined;

  return (
    <div
      className="proto-meal"
      ref={rowRef}
      data-meal={meal}
      style={reserveTraySpace ? { paddingBottom: 56 } : undefined}
    >
      <span className="proto-meal-label">{MEAL_LABELS[meal]}</span>
      <div
        className="proto-token-row"
        role={chips.length > 0 ? "grid" : "group"}
        aria-label={`${MEAL_LABELS[meal]} dishes`}
      >
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className={[
              "proto-chip",
              chip.kind === "unverified" ? "is-unverified" : "",
              chip.kind === "exception" ? "is-exception" : "",
              selectedChipId === chip.id ? "is-selected" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={selectedChipId === chip.id}
            onClick={() => onChipActivate(chip)}
          >
            {chip.kind === "unverified" ? (
              <span className="proto-chip-dot" aria-hidden />
            ) : null}
            <span className="proto-chip-label">{chip.label}</span>
          </button>
        ))}
        <input
          ref={inputRef}
          className="proto-token-input"
          value={draft}
          placeholder={chips.length === 0 ? MEAL_PLACEHOLDERS[meal] : "Add dish…"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint={enterKeyHint}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isActive}
          aria-controls={trayId}
          aria-activedescendant={activeOption?.id}
          aria-label={MEAL_LABELS[meal]}
          onChange={(event) => onDraftChange(event.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
