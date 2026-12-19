"use client";

import type { Suggestion } from "./types";
import { TRAY_HEIGHT } from "./useVisualViewport";

type SuggestionTrayProps = {
  id: string;
  suggestions: Suggestion[];
  highlightedIndex: number;
  keyboardInset: number;
  desktop: boolean;
  visible: boolean;
  desktopStyle?: { top: number; left: number; width: number };
  onSelect: (suggestion: Suggestion) => void;
  onPointerDown: () => void;
};

export function SuggestionTray({
  id,
  suggestions,
  highlightedIndex,
  keyboardInset,
  desktop,
  visible,
  desktopStyle,
  onSelect,
  onPointerDown,
}: SuggestionTrayProps) {
  if (!visible) return null;
  const create = suggestions.find((item) => item.kind === "create");
  const rest = suggestions.filter((item) => item.kind !== "create");

  return (
    <div
      id={id}
      role="listbox"
      aria-label="Dish suggestions"
      className={`proto-tray ${desktop ? "is-desktop" : ""}`}
      style={
        desktop && desktopStyle
          ? {
              top: desktopStyle.top,
              left: desktopStyle.left,
              width: desktopStyle.width,
              height: TRAY_HEIGHT,
            }
          : { bottom: keyboardInset, height: TRAY_HEIGHT }
      }
      onPointerDown={(event) => {
        event.preventDefault();
        onPointerDown();
      }}
    >
      <div className="proto-tray-scroll">
        {rest.map((suggestion) => {
          const index = suggestions.indexOf(suggestion);
          return (
            <button
              key={suggestion.id}
              id={suggestion.id}
              type="button"
              role="option"
              aria-selected={index === highlightedIndex}
              className={[
                "proto-pill",
                suggestion.kind === "exception-menu" ||
                suggestion.kind === "exception"
                  ? "is-exception"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelect(suggestion)}
            >
              {suggestion.label}
            </button>
          );
        })}
      </div>
      {create ? (
        <div className="proto-tray-create">
          <button
            id={create.id}
            type="button"
            role="option"
            aria-selected={suggestions.indexOf(create) === highlightedIndex}
            className="proto-pill is-create"
            onClick={() => onSelect(create)}
          >
            {create.label}
          </button>
        </div>
      ) : null}
    </div>
  );
}
