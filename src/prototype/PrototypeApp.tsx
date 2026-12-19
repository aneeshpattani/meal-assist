"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AppIcon } from "./AppIcon";
import { emptyPersisted, mergeCreatedDishes, needsReview } from "./catalog";
import { commandScore } from "./commandScore";
import {
  addDays,
  formatDayHeading,
  formatWeekRange,
  mondayOf,
  todayISO,
  weekDates,
} from "./dates";
import { DishesView } from "./DishesView";
import { phraseKey, slugify, uid } from "./ids";
import { MealTokenRow } from "./MealTokenRow";
import { NOTEBOOK_LINES, type NotebookLine } from "./notebookLines";
import {
  copyWeek,
  countEmptyMeals,
  getChips,
  isWeekEmpty,
  mealSummary,
  mealsForHousehold,
  moveChip,
  nextEmptyMeal,
  nextMealSlot,
  previousMealSlot,
  rememberRecent,
  setChips,
} from "./plan";
import { ResponsiveSheet } from "./ResponsiveSheet";
import { clearPersisted, loadPersisted, savePersisted } from "./storage";
import { SuggestionTray } from "./SuggestionTray";
import {
  exceptionSuggestions,
  isImeGuard,
  makeChip,
  normalizePhrase,
  parseNotebookLine,
  rankSuggestions,
  splitUnverifiedChip,
  tokenizeMeal,
} from "./tokenize";
import type {
  MealChip,
  MealType,
  PrototypeDish,
  PrototypePersisted,
  Suggestion,
  WeekPlan,
} from "./types";
import { EXCEPTION_LABELS, MEAL_SHORT } from "./types";
import { useIsDesktop } from "./useMediaQuery";
import {
  TRAY_HEIGHT,
  scrollMealIntoView,
  useVisualViewport,
} from "./useVisualViewport";

function draftKey(date: string, meal: MealType) {
  return `${date}::${meal}`;
}

function announceChips(chips: MealChip[]) {
  if (chips.length === 0) return "Saved meal";
  return `Added ${chips.map((c) => c.label).join(", ")}`;
}

export function PrototypeApp() {
  const desktop = useIsDesktop();
  const viewport = useVisualViewport();
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<PrototypePersisted>(emptyPersisted);
  const [weekStart, setWeekStart] = useState(() => mondayOf(todayISO()));
  const [focusedDate, setFocusedDate] = useState(() => todayISO());
  const [focusedMeal, setFocusedMeal] = useState<MealType>("breakfast");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null);
  const [trayMode, setTrayMode] = useState<"suggestions" | "exceptions">(
    "suggestions"
  );
  const [inputFocused, setInputFocused] = useState(false);
  const [view, setView] = useState<"week" | "dishes">("week");
  const [householdOpen, setHouseholdOpen] = useState(false);
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [testLinesOpen, setTestLinesOpen] = useState(false);
  const [chipSheetOpen, setChipSheetOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [linkQuery, setLinkQuery] = useState("");
  const [activeChip, setActiveChip] = useState<{
    date: string;
    meal: MealType;
    chip: MealChip;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    undo?: () => void;
  } | null>(null);
  const [liveMessage, setLiveMessage] = useState("");
  const [notebookIndex, setNotebookIndex] = useState(0);
  const [reviewDish, setReviewDish] = useState<PrototypeDish | null>(null);
  const [desktopTray, setDesktopTray] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const inputRefs = useRef(new Map<string, HTMLInputElement>());
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const toastTimer = useRef<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const today = todayISO();
  const meals = mealsForHousehold(data.teaSnacksEnabled);
  const dates = weekDates(weekStart);
  const emptyCount = countEmptyMeals(data.plan, weekStart, meals);
  const weekEmpty = isWeekEmpty(data.plan, weekStart, meals);
  const reviewCount = needsReview(data.dishes).length;
  const lastMeal = meals[meals.length - 1];
  const lastDate = dates[dates.length - 1];

  const focusedDraft = drafts[draftKey(focusedDate, focusedMeal)] ?? "";
  const suggestions: Suggestion[] =
    trayMode === "exceptions"
      ? exceptionSuggestions()
      : rankSuggestions(
          focusedDraft,
          data.dishes,
          focusedMeal,
          data.recentPicks[focusedMeal] ?? []
        );

  useEffect(() => {
    setData(loadPersisted());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) savePersisted(data);
  }, [data, hydrated]);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const speak = useCallback((message: string) => {
    setLiveMessage(message);
  }, []);

  const focusSlot = useCallback(
    (date: string, meal: MealType, opts?: { focusInput?: boolean }) => {
      const monday = mondayOf(date);
      setWeekStart(monday);
      setFocusedDate(date);
      setFocusedMeal(meal);
      setHighlightedIndex(-1);
      setTrayMode("suggestions");
      setSelectedChipId(null);
      const focusInput = opts?.focusInput !== false;
      requestAnimationFrame(() => {
        const key = draftKey(date, meal);
        if (focusInput) {
          inputRefs.current.get(key)?.focus();
          scrollMealIntoView(rowRefs.current.get(key) ?? null, TRAY_HEIGHT + 8);
        } else {
          setInputFocused(false);
          document
            .querySelector(`[data-date="${date}"]`)
            ?.scrollIntoView({ block: "center", behavior: "instant" });
        }
      });
    },
    []
  );

  const setDraft = (date: string, meal: MealType, value: string) => {
    setDrafts((prev) => ({ ...prev, [draftKey(date, meal)]: value }));
    setHighlightedIndex(-1);
    setSelectedChipId(null);
    setTrayMode("suggestions");
  };

  const appendResult = (
    date: string,
    meal: MealType,
    chips: MealChip[],
    created: PrototypeDish[]
  ) => {
    setData((prev) => {
      let recent = prev.recentPicks;
      for (const chip of chips) {
        recent = rememberRecent(recent, meal, chip.dishId);
      }
      return {
        ...prev,
        dishes: mergeCreatedDishes(prev.dishes, created),
        plan: setChips(prev.plan, date, meal, [
          ...getChips(prev.plan, date, meal),
          ...chips,
        ]),
        recentPicks: recent,
      };
    });
    setDrafts((prev) => ({ ...prev, [draftKey(date, meal)]: "" }));
    speak(announceChips(chips));
  };

  const commitTyped = (date: string, meal: MealType, text: string) => {
    const trimmed = normalizePhrase(text);
    if (!trimmed) return;
    const result = tokenizeMeal(trimmed, dataRef.current.dishes, meal);
    appendResult(date, meal, result.chips, result.created);
  };

  const commitAndAdvance = (date: string, meal: MealType) => {
    const text = drafts[draftKey(date, meal)] ?? "";
    if (normalizePhrase(text)) commitTyped(date, meal, text);
    else setDrafts((prev) => ({ ...prev, [draftKey(date, meal)]: "" }));
    const next = nextMealSlot(date, meal, meals);
    focusSlot(next.date, next.meal);
  };

  const createFromText = (date: string, meal: MealType, name: string) => {
    const label = normalizePhrase(name);
    if (!label) return;
    const existing = dataRef.current.dishes.find(
      (d) => phraseKey(d.name) === phraseKey(label)
    );
    const dish: PrototypeDish = existing ?? {
      id: `${slugify(label) || "dish"}-${uid("new")}`,
      name: label,
      aliases: [],
      mealTypes: [meal],
      notes: null,
      ingredients: [],
      verified: false,
      createdLocally: true,
    };
    appendResult(
      date,
      meal,
      [
        makeChip({
          label: dish.name,
          kind: existing && existing.verified ? "catalog" : "unverified",
          dishId: dish.id,
        }),
      ],
      existing ? [] : [dish]
    );
  };

  const applySuggestion = (suggestion: Suggestion) => {
    const date = focusedDate;
    const meal = focusedMeal;
    if (suggestion.kind === "exception-menu") {
      setTrayMode("exceptions");
      setHighlightedIndex(-1);
      return;
    }
    if (suggestion.kind === "exception" && suggestion.exceptionType) {
      const draft = normalizePhrase(focusedDraft);
      const label =
        suggestion.exceptionType === "note" && draft
          ? draft
          : EXCEPTION_LABELS[suggestion.exceptionType];
      appendResult(
        date,
        meal,
        [
          makeChip({
            label,
            kind: "exception",
            dishId: null,
            exceptionType: suggestion.exceptionType,
          }),
        ],
        []
      );
      setTrayMode("suggestions");
      return;
    }
    if (suggestion.kind === "create") {
      createFromText(date, meal, suggestion.sublabel || focusedDraft);
      setTrayMode("suggestions");
      return;
    }
    if (suggestion.kind === "dish" && suggestion.dishId) {
      const dish = dataRef.current.dishes.find((d) => d.id === suggestion.dishId);
      if (!dish) return;
      appendResult(
        date,
        meal,
        [
          makeChip({
            label: dish.name,
            kind: dish.verified ? "catalog" : "unverified",
            dishId: dish.id,
            aliasOf: suggestion.aliasHit,
          }),
        ],
        []
      );
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeGuard(event)) return;
    const date = focusedDate;
    const meal = focusedMeal;
    const draft = drafts[draftKey(date, meal)] ?? "";

    if (event.key === ",") {
      event.preventDefault();
      commitAndAdvance(date, meal);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const picked =
        highlightedIndex >= 0 ? suggestions[highlightedIndex] : undefined;
      if (picked) {
        applySuggestion(picked);
        return;
      }
      if (normalizePhrase(draft)) {
        commitTyped(date, meal, draft);
        return;
      }
      commitAndAdvance(date, meal);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((index) =>
        Math.min(suggestions.length - 1, index + 1)
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((index) => (index <= 0 ? -1 : index - 1));
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (trayMode === "exceptions" || highlightedIndex >= 0) {
        setTrayMode("suggestions");
        setHighlightedIndex(-1);
        return;
      }
      event.currentTarget.blur();
      setInputFocused(false);
      return;
    }
    if (event.key === "Tab") {
      setHighlightedIndex(-1);
      return;
    }
    if (event.key === "Backspace" && draft.length === 0) {
      event.preventDefault();
      const chips = getChips(dataRef.current.plan, date, meal);
      if (chips.length === 0) return;
      const last = chips[chips.length - 1];
      if (selectedChipId === last.id) {
        removeChip(date, meal, last);
      } else {
        setSelectedChipId(last.id);
      }
    }
  };

  const removeChip = (date: string, meal: MealType, chip: MealChip) => {
    const snapshot = getChips(dataRef.current.plan, date, meal);
    setData((prev) => ({
      ...prev,
      plan: setChips(
        prev.plan,
        date,
        meal,
        getChips(prev.plan, date, meal).filter((item) => item.id !== chip.id)
      ),
    }));
    setSelectedChipId(null);
    setChipSheetOpen(false);
    speak(`Removed ${chip.label}`);
    showToast(`Removed “${chip.label}”`, () => {
      setData((prev) => ({
        ...prev,
        plan: setChips(prev.plan, date, meal, snapshot),
      }));
    });
  };

  const openChip = (date: string, meal: MealType, chip: MealChip) => {
    setActiveChip({ date, meal, chip });
    setSelectedChipId(chip.id);
    setChipSheetOpen(true);
  };

  const splitActive = () => {
    if (!activeChip) return;
    const parts = splitUnverifiedChip(activeChip.chip);
    if (parts.length <= 1) return;
    const withIds = parts.map((part) => {
      const dish: PrototypeDish = {
        id: `${slugify(part.label) || "dish"}-${uid("new")}`,
        name: part.label,
        aliases: [],
        mealTypes: [activeChip.meal],
        notes: null,
        ingredients: [],
        verified: false,
        createdLocally: true,
      };
      return { chip: { ...part, dishId: dish.id }, dish };
    });
    setData((prev) => {
      const chips = getChips(prev.plan, activeChip.date, activeChip.meal);
      const idx = chips.findIndex((c) => c.id === activeChip.chip.id);
      const nextChips = [...chips];
      if (idx >= 0) nextChips.splice(idx, 1, ...withIds.map((row) => row.chip));
      return {
        ...prev,
        dishes: mergeCreatedDishes(
          prev.dishes,
          withIds.map((row) => row.dish)
        ),
        plan: setChips(prev.plan, activeChip.date, activeChip.meal, nextChips),
      };
    });
    setChipSheetOpen(false);
    speak("Split chip");
  };

  const moveActive = (direction: "earlier" | "later") => {
    if (!activeChip) return;
    const { date, meal, chip } = activeChip;
    const chips = getChips(dataRef.current.plan, date, meal);
    const idx = chips.findIndex((c) => c.id === chip.id);
    const delta = direction === "earlier" ? -1 : 1;
    if (
      (direction === "earlier" && idx > 0) ||
      (direction === "later" && idx < chips.length - 1)
    ) {
      setData((prev) => ({
        ...prev,
        plan: setChips(prev.plan, date, meal, moveChip(chips, chip.id, delta as -1 | 1)),
      }));
      return;
    }
    const target =
      direction === "earlier"
        ? previousMealSlot(date, meal, meals)
        : nextMealSlot(date, meal, meals);
    setData((prev) => {
      const from = getChips(prev.plan, date, meal).filter((c) => c.id !== chip.id);
      const to = [...getChips(prev.plan, target.date, target.meal), chip];
      let plan = setChips(prev.plan, date, meal, from);
      plan = setChips(plan, target.date, target.meal, to);
      return { ...prev, plan };
    });
    setActiveChip({ ...target, chip });
    setFocusedDate(target.date);
    setFocusedMeal(target.meal);
  };

  const saveEdit = () => {
    if (!activeChip) return;
    const label = normalizePhrase(editValue);
    if (!label) return;
    const match = dataRef.current.dishes.find(
      (d) => phraseKey(d.name) === phraseKey(label)
    );
    setData((prev) => {
      const chips = getChips(prev.plan, activeChip.date, activeChip.meal).map(
        (chip) =>
          chip.id === activeChip.chip.id
            ? makeChip({
                ...chip,
                id: chip.id,
                label: match?.name ?? label,
                kind: match?.verified ? "catalog" : "unverified",
                dishId: match?.id ?? chip.dishId,
              })
            : chip
      );
      return {
        ...prev,
        plan: setChips(prev.plan, activeChip.date, activeChip.meal, chips),
      };
    });
    setEditOpen(false);
    setChipSheetOpen(false);
  };

  const linkAlias = (dishId: string) => {
    if (!activeChip) return;
    const alias = activeChip.chip.label;
    setData((prev) => {
      const dishes = prev.dishes.map((dish) => {
        if (dish.id !== dishId) return dish;
        if (phraseKey(dish.name) === phraseKey(alias)) return dish;
        if (dish.aliases.some((item) => phraseKey(item) === phraseKey(alias))) {
          return dish;
        }
        return { ...dish, aliases: [...dish.aliases, alias] };
      });
      const catalog = dishes.find((d) => d.id === dishId);
      if (!catalog) return prev;
      const relabel = (chips: MealChip[]) =>
        chips.map((chip) =>
          chip.kind === "unverified" &&
          phraseKey(chip.label) === phraseKey(alias)
            ? {
                ...chip,
                kind: "catalog" as const,
                label: catalog.name,
                dishId: catalog.id,
                aliasOf: alias,
              }
            : chip
        );
      const plan: WeekPlan = {};
      for (const [date, day] of Object.entries(prev.plan)) {
        const nextDay: WeekPlan[string] = {};
        for (const [meal, chips] of Object.entries(day)) {
          nextDay[meal as MealType] = relabel(chips ?? []);
        }
        plan[date] = nextDay;
      }
      return { ...prev, dishes, plan };
    });
    setLinkOpen(false);
    setChipSheetOpen(false);
    speak(`Saved “${alias}” as alias`);
    showToast(`Linked “${alias}”`);
  };

  const loadNotebookLine = (line: NotebookLine, targetDate = focusedDate) => {
    setData((prev) => {
      let dishes = prev.dishes;
      let plan = prev.plan;
      let recent = prev.recentPicks;
      const parsed = parseNotebookLine(line.raw, dishes, prev.teaSnacksEnabled);
      const slots = mealsForHousehold(prev.teaSnacksEnabled);
      for (const meal of slots) {
        const result = parsed.meals[meal];
        if (!result) {
          plan = setChips(plan, targetDate, meal, []);
          continue;
        }
        dishes = mergeCreatedDishes(dishes, result.created);
        plan = setChips(plan, targetDate, meal, result.chips);
        for (const chip of result.chips) {
          recent = rememberRecent(recent, meal, chip.dishId);
        }
      }
      if (parsed.leftoverSegments.length > 0) {
        const extras = tokenizeMeal(
          parsed.leftoverSegments.join(" "),
          dishes,
          slots[slots.length - 1]
        );
        dishes = mergeCreatedDishes(dishes, extras.created);
        plan = setChips(plan, targetDate, slots[slots.length - 1], [
          ...getChips(plan, targetDate, slots[slots.length - 1]),
          ...extras.chips,
        ]);
      }
      return { ...prev, dishes, plan, recentPicks: recent };
    });
    focusSlot(targetDate, "breakfast", { focusInput: false });
    speak(`Loaded notebook line`);
  };

  const changeWeek = (delta: number) => {
    const next = addDays(weekStart, delta * 7);
    setWeekStart(next);
    const nextDates = weekDates(next);
    if (!nextDates.includes(focusedDate)) {
      const fallback = nextDates.includes(today) ? today : nextDates[0];
      setFocusedDate(fallback);
    }
  };

  const resetLocal = () => {
    clearPersisted();
    setData(emptyPersisted());
    setDrafts({});
    setWeekStart(mondayOf(todayISO()));
    setFocusedDate(todayISO());
    setFocusedMeal("breakfast");
    setView("week");
    setHouseholdOpen(false);
    setChipSheetOpen(false);
    setLinkOpen(false);
    setEditOpen(false);
    setReviewDish(null);
    setInputFocused(false);
    showToast("Prototype data reset");
    requestAnimationFrame(() => {
      document.querySelector(".proto-scroll")?.scrollTo({ top: 0 });
    });
  };

  useEffect(() => {
    if (!desktop || !inputFocused) {
      setDesktopTray(null);
      return;
    }
    const el = inputRefs.current.get(draftKey(focusedDate, focusedMeal));
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setDesktopTray({
      top: rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 320),
      width: Math.max(rect.width, 280),
    });
  }, [
    desktop,
    inputFocused,
    focusedDate,
    focusedMeal,
    focusedDraft,
    data.plan,
  ]);

  const linkMatches = useMemo(() => {
    const q = linkQuery.trim();
    return data.dishes
      .filter((d) => d.verified)
      .map((dish) => ({
        dish,
        score: q ? commandScore(dish.name, q, dish.aliases) : 1,
      }))
      .filter((row) => (q ? row.score > 0 : true))
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);
  }, [data.dishes, linkQuery]);

  const weekOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => addDays(mondayOf(today), (i - 8) * 7));
  }, [today]);

  const trayVisible = inputFocused && view === "week";
  const toastBottom =
    (trayVisible ? (desktop ? 24 : viewport.keyboardInset + TRAY_HEIGHT) : 16) + 12;

  if (!hydrated) {
    return (
      <div className="proto">
        <div className="proto-shell">
          <div className="proto-scroll">Loading prototype…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="proto">
      <div className="proto-shell">
        <header className="proto-topbar">
          <div className="proto-week-nav">
            <button
              type="button"
              className="proto-icon-btn"
              aria-label="Previous week"
              onClick={() => changeWeek(-1)}
            >
              <AppIcon name="caret-left" size={20} />
            </button>
            <button
              type="button"
              className="proto-week-trigger"
              aria-haspopup="dialog"
              onClick={() => setWeekPickerOpen(true)}
            >
              {formatWeekRange(weekStart)}
              <AppIcon name="caret-down" size={14} />
            </button>
            <button
              type="button"
              className="proto-icon-btn"
              aria-label="Next week"
              onClick={() => changeWeek(1)}
            >
              <AppIcon name="caret-right" size={20} />
            </button>
          </div>
          <div className="proto-top-actions">
            <button
              type="button"
              className="proto-text-btn"
              onClick={() => setView(view === "dishes" ? "week" : "dishes")}
            >
              <AppIcon name="dishes" size={16} />
              <span className="proto-dishes-label">Dishes</span>
            </button>
            <button
              type="button"
              className="proto-icon-btn"
              aria-label="Household"
              onClick={() => setHouseholdOpen(true)}
            >
              <AppIcon name="household" size={20} />
            </button>
          </div>
        </header>

        {data.viewportReadout ? (
          <div className="proto-readout">
            visualViewport.height {Math.round(viewport.height) || "—"} · innerHeight{" "}
            {Math.round(viewport.innerHeight) || "—"} · keyboard inset{" "}
            {Math.round(viewport.keyboardInset)} ({viewport.keyboardOpen ? "open" : "closed"})
            · visible {Math.round(viewport.visibleAboveKeyboard) || "—"}
            · tray {TRAY_HEIGHT}px
          </div>
        ) : null}

        <div
          className="proto-scroll"
          style={{
            paddingBottom: trayVisible
              ? (desktop ? 80 : viewport.keyboardInset + TRAY_HEIGHT + 24)
              : 32,
          }}
        >
          {view === "dishes" ? (
            <DishesView
              dishes={data.dishes}
              onBack={() => setView("week")}
              onAdd={(name) => {
                createFromText(focusedDate, focusedMeal, name);
                setView("week");
              }}
              onConfirm={(id) =>
                setData((prev) => ({
                  ...prev,
                  dishes: prev.dishes.map((d) =>
                    d.id === id ? { ...d, verified: true } : d
                  ),
                }))
              }
              onOpenReview={setReviewDish}
            />
          ) : (
            <>
              <button
                type="button"
                className="proto-banner"
                onClick={() => setTestLinesOpen(true)}
              >
                <span>Test real notebook lines</span>
                <strong>20 from Menu.md</strong>
              </button>

              {weekEmpty ? (
                <div className="proto-empty">
                  <h2>Nothing planned for {formatWeekRange(weekStart)} yet.</h2>
                  <div className="proto-empty-actions">
                    <button
                      type="button"
                      className="proto-cta"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          plan: copyWeek(
                            prev.plan,
                            addDays(weekStart, -7),
                            weekStart
                          ),
                        }))
                      }
                    >
                      Start from last week
                    </button>
                    <button
                      type="button"
                      className="proto-btn"
                      onClick={() => focusSlot(dates[0], "breakfast")}
                    >
                      Start typing Monday
                    </button>
                    <button
                      type="button"
                      className="proto-btn"
                      onClick={() => setTestLinesOpen(true)}
                    >
                      Test real notebook lines
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="proto-banner"
                  onClick={() => {
                    if (emptyCount === 0) {
                      focusSlot(today, "breakfast");
                      return;
                    }
                    const next = nextEmptyMeal(
                      data.plan,
                      weekStart,
                      meals,
                      focusedDate,
                      focusedMeal
                    );
                    if (next) focusSlot(next.date, next.meal);
                  }}
                >
                  <span>
                    {emptyCount === 0
                      ? `All ${meals.length * 7} meals planned`
                      : `${emptyCount} empty meals · Jump to next`}
                  </span>
                  <strong>
                    {reviewCount > 0 ? `${reviewCount} to review` : "Week"}
                  </strong>
                </button>
              )}

              {dates.map((date) => {
                const heading = formatDayHeading(date, today);
                const focused = date === focusedDate;
                const day = data.plan[date];
                return (
                  <article
                    key={date}
                    data-date={date}
                    className={`proto-day ${focused ? "is-focused" : ""}`}
                  >
                    <button
                      type="button"
                      className="proto-day-compact"
                      onClick={() => {
                        setFocusedDate(date);
                        if (!meals.includes(focusedMeal)) {
                          setFocusedMeal("breakfast");
                        }
                      }}
                    >
                      <div>
                        <div className="proto-day-title">
                          {heading.weekday} {heading.dateNum}
                          {heading.isToday ? (
                            <span className="proto-today-badge">Today</span>
                          ) : heading.relative ? (
                            <span className="proto-today-badge" style={{ color: "var(--muted-accessible)" }}>
                              {heading.relative}
                            </span>
                          ) : null}
                        </div>
                        {!focused ? (
                          <div className="proto-day-summary">
                            {mealSummary(day, meals)}
                          </div>
                        ) : null}
                      </div>
                      <div className="proto-day-dots" aria-hidden>
                        {meals.map((meal) => (
                          <i
                            key={meal}
                            className={getChips(data.plan, date, meal).length ? "on" : ""}
                            title={MEAL_SHORT[meal]}
                          />
                        ))}
                      </div>
                    </button>
                    <div className="proto-day-expand">
                      <div className="proto-day-expand-inner">
                        {focused
                          ? meals.map((meal) => (
                              <MealTokenRow
                                key={meal}
                                meal={meal}
                                chips={getChips(data.plan, date, meal)}
                                draft={drafts[draftKey(date, meal)] ?? ""}
                                isActive={
                                  inputFocused &&
                                  date === focusedDate &&
                                  meal === focusedMeal
                                }
                                selectedChipId={
                                  date === focusedDate && meal === focusedMeal
                                    ? selectedChipId
                                    : null
                                }
                                highlightedIndex={highlightedIndex}
                                suggestions={suggestions}
                                trayId="proto-suggestion-tray"
                                enterKeyHint={
                                  date === lastDate && meal === lastMeal
                                    ? "done"
                                    : "next"
                                }
                                reserveTraySpace={
                                  desktop &&
                                  trayVisible &&
                                  date === focusedDate &&
                                  meal === focusedMeal
                                }
                                inputRef={(node) => {
                                  const key = draftKey(date, meal);
                                  if (node) inputRefs.current.set(key, node);
                                  else inputRefs.current.delete(key);
                                }}
                                rowRef={(node) => {
                                  const key = draftKey(date, meal);
                                  if (node) rowRefs.current.set(key, node);
                                  else rowRefs.current.delete(key);
                                }}
                                onDraftChange={(value) => setDraft(date, meal, value)}
                                onFocus={() => {
                                  setFocusedDate(date);
                                  setFocusedMeal(meal);
                                  setInputFocused(true);
                                  setHighlightedIndex(-1);
                                }}
                                onBlur={() => {
                                  window.setTimeout(() => {
                                    const active = document.activeElement;
                                    if (
                                      active instanceof HTMLElement &&
                                      active.closest(".proto-tray")
                                    ) {
                                      return;
                                    }
                                    setInputFocused(false);
                                  }, 0);
                                }}
                                onKeyDown={onKeyDown}
                                onChipActivate={(chip) => openChip(date, meal, chip)}
                              />
                            ))
                          : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </div>

        <div
          className="proto-sr-only"
          aria-live={inputFocused ? "polite" : "off"}
          aria-relevant="additions"
        >
          {liveMessage}
        </div>

        <SuggestionTray
          id="proto-suggestion-tray"
          suggestions={suggestions}
          highlightedIndex={highlightedIndex}
          keyboardInset={viewport.keyboardInset}
          desktop={desktop}
          desktopStyle={desktopTray ?? undefined}
          visible={trayVisible}
          onSelect={applySuggestion}
          onPointerDown={() => setInputFocused(true)}
        />

        {toast ? (
          <div className="proto-toast" style={{ bottom: toastBottom }}>
            <span>{toast.message}</span>
            {toast.undo ? (
              <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <ResponsiveSheet
        open={householdOpen}
        onOpenChange={setHouseholdOpen}
        title="Household"
        description="Prototype settings stay on this phone."
      >
        <div className="proto-toggle">
          <div className="proto-toggle-copy">
            <strong>Evening tea & snacks</strong>
            <span>Show extra meal rows on every day</span>
          </div>
          <button
            type="button"
            className={`proto-switch ${data.teaSnacksEnabled ? "is-on" : ""}`}
            role="switch"
            aria-checked={data.teaSnacksEnabled}
            onClick={() =>
              setData((prev) => ({
                ...prev,
                teaSnacksEnabled: !prev.teaSnacksEnabled,
              }))
            }
          >
            <i />
          </button>
        </div>
        <div className="proto-toggle">
          <div className="proto-toggle-copy">
            <strong>Viewport readout</strong>
            <span>Show visualViewport vs innerHeight while typing</span>
          </div>
          <button
            type="button"
            className={`proto-switch ${data.viewportReadout ? "is-on" : ""}`}
            role="switch"
            aria-checked={data.viewportReadout}
            onClick={() =>
              setData((prev) => ({
                ...prev,
                viewportReadout: !prev.viewportReadout,
              }))
            }
          >
            <i />
          </button>
        </div>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => {
            setData((prev) => ({
              ...prev,
              plan: copyWeek(prev.plan, addDays(weekStart, -7), weekStart),
            }));
            setHouseholdOpen(false);
          }}
        >
          <AppIcon name="undo" size={18} />
          Copy from previous week
        </button>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => setTestLinesOpen(true)}
        >
          <AppIcon name="note" size={18} />
          Test real notebook lines
        </button>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => {
            setView("dishes");
            setHouseholdOpen(false);
          }}
        >
          <AppIcon name="warning" size={18} />
          Needs review
          <span className="sub">{reviewCount}</span>
        </button>
        <button type="button" className="proto-action-row danger" onClick={resetLocal}>
          <AppIcon name="trash" size={18} />
          Reset local prototype data
        </button>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={weekPickerOpen}
        onOpenChange={setWeekPickerOpen}
        title="Week"
        description="Weeks run Monday to Sunday."
        compact
      >
        <div className="proto-week-list">
          {weekOptions.map((start) => (
            <button
              key={start}
              type="button"
              className="proto-action-row"
              onClick={() => {
                setWeekStart(start);
                const nextDates = weekDates(start);
                if (!nextDates.includes(focusedDate)) {
                  setFocusedDate(nextDates.includes(today) ? today : nextDates[0]);
                }
                setWeekPickerOpen(false);
              }}
            >
              {formatWeekRange(start)}
              {start === mondayOf(today) ? <span className="sub">This week</span> : null}
              {start === weekStart ? <AppIcon name="check" size={18} /> : null}
            </button>
          ))}
        </div>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={testLinesOpen}
        onOpenChange={setTestLinesOpen}
        title="Test real notebook lines"
        description="20 lines from Menu.md. Loads into the focused day."
      >
        <button
          type="button"
          className="proto-cta"
          onClick={() => {
            const line = NOTEBOOK_LINES[notebookIndex % NOTEBOOK_LINES.length];
            loadNotebookLine(line, focusedDate);
            setNotebookIndex((i) => (i + 1) % NOTEBOOK_LINES.length);
            setTestLinesOpen(false);
          }}
        >
          Load next ({notebookIndex + 1}/{NOTEBOOK_LINES.length})
        </button>
        {NOTEBOOK_LINES.map((line, index) => (
          <button
            key={line.id}
            type="button"
            className="proto-line-row"
            onClick={() => {
              loadNotebookLine(line, focusedDate);
              setNotebookIndex(index);
              setTestLinesOpen(false);
            }}
          >
            <strong>
              {index + 1}. {line.weekday}
            </strong>
            <small>{line.raw}</small>
            <small>{line.why}</small>
          </button>
        ))}
      </ResponsiveSheet>

      <ResponsiveSheet
        open={chipSheetOpen}
        onOpenChange={setChipSheetOpen}
        title={activeChip?.chip.label ?? "Dish"}
        description={
          activeChip?.chip.kind === "unverified"
            ? "Unverified — link an alias or split this chip."
            : activeChip?.chip.kind === "exception"
              ? "Exception for this meal"
              : "Catalog dish"
        }
        compact
      >
        {activeChip?.chip.kind === "unverified" &&
        normalizePhrase(activeChip.chip.label).includes(" ") ? (
          <button type="button" className="proto-action-row" onClick={splitActive}>
            <AppIcon name="split" size={18} />
            Split chip
          </button>
        ) : null}
        {activeChip?.chip.kind !== "exception" ? (
          <button
            type="button"
            className="proto-action-row"
            onClick={() => {
              setLinkQuery("");
              setLinkOpen(true);
            }}
          >
            <AppIcon name="link" size={18} />
            Link alias
          </button>
        ) : null}
        <button
          type="button"
          className="proto-action-row"
          onClick={() => {
            setEditValue(activeChip?.chip.label ?? "");
            setEditOpen(true);
          }}
        >
          <AppIcon name="edit" size={18} />
          Edit
        </button>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => moveActive("earlier")}
        >
          <AppIcon name="arrow-up" size={18} />
          Move earlier
        </button>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => moveActive("later")}
        >
          <AppIcon name="arrow-down" size={18} />
          Move later
        </button>
        <button
          type="button"
          className="proto-action-row"
          onClick={() => {
            if (!activeChip) return;
            setView("dishes");
            setChipSheetOpen(false);
          }}
        >
          <AppIcon name="dishes" size={18} />
          View in Dishes
        </button>
        <button
          type="button"
          className="proto-action-row danger"
          onClick={() => {
            if (!activeChip) return;
            removeChip(activeChip.date, activeChip.meal, activeChip.chip);
          }}
        >
          <AppIcon name="trash" size={18} />
          Remove
        </button>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={linkOpen}
        onOpenChange={setLinkOpen}
        title="Link alias"
        description={
          activeChip
            ? `Save “${activeChip.chip.label}” as a household alias`
            : undefined
        }
        nested
      >
        <label className="proto-search">
          <AppIcon name="search" size={18} />
          <input
            value={linkQuery}
            onChange={(event) => setLinkQuery(event.target.value)}
            placeholder="Search catalog dishes…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        {linkMatches.map(({ dish }) => (
          <button
            key={dish.id}
            type="button"
            className="proto-dish-row"
            onClick={() => linkAlias(dish.id)}
          >
            <strong>{dish.name}</strong>
            <small>
              {dish.aliases.length > 0
                ? `aliases: ${dish.aliases.join(", ")}`
                : "No aliases yet"}
            </small>
          </button>
        ))}
      </ResponsiveSheet>

      <ResponsiveSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit"
        nested
        compact
      >
        <div className="proto-field">
          <label htmlFor="proto-edit-chip">Chip text</label>
          <input
            id="proto-edit-chip"
            value={editValue}
            onChange={(event) => setEditValue(event.target.value)}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <button type="button" className="proto-cta" onClick={saveEdit}>
          Save
        </button>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={Boolean(reviewDish)}
        onOpenChange={(open) => {
          if (!open) setReviewDish(null);
        }}
        title={reviewDish?.name ?? "Dish"}
        description={
          reviewDish?.verified ? "Household catalog dish" : "Needs review"
        }
      >
        {reviewDish ? (
          <>
            <p className="proto-sheet-desc">
              {reviewDish.notes || "No notes"}
            </p>
            {reviewDish.aliases.length > 0 ? (
              <p>Aliases: {reviewDish.aliases.join(", ")}</p>
            ) : (
              <p>No aliases yet</p>
            )}
            {!reviewDish.verified ? (
              <button
                type="button"
                className="proto-cta"
                onClick={() => {
                  const id = reviewDish.id;
                  setData((prev) => ({
                    ...prev,
                    dishes: prev.dishes.map((d) =>
                      d.id === id ? { ...d, verified: true } : d
                    ),
                  }));
                  setReviewDish(null);
                }}
              >
                Confirm as dish
              </button>
            ) : null}
          </>
        ) : null}
      </ResponsiveSheet>
    </div>
  );
}
