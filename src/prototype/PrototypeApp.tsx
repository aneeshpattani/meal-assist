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
  clearWeek,
  copyWeek,
  getChips,
  isWeekEmpty,
  mealSummary,
  mealsForHousehold,
  moveChip,
  nextMealSlot,
  previousMealSlot,
  rememberRecent,
  setChips,
} from "./plan";
import { ResponsiveSheet } from "./ResponsiveSheet";
import { SettingsView } from "./SettingsView";
import { clearPersisted, loadPersisted, savePersisted } from "./storage";
import { SuggestionTray } from "./SuggestionTray";
import { TabBar } from "./TabBar";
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
  PrototypeTab,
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
  const [focusedDate, setFocusedDate] = useState(() => mondayOf(todayISO()));
  const [expandedDate, setExpandedDate] = useState<string | null>(() =>
    mondayOf(todayISO())
  );
  const [focusedMeal, setFocusedMeal] = useState<MealType>("breakfast");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null);
  const [trayMode, setTrayMode] = useState<"suggestions" | "exceptions">(
    "suggestions"
  );
  const [inputFocused, setInputFocused] = useState(false);
  const [tab, setTab] = useState<PrototypeTab>("menu");
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [weekMenuOpen, setWeekMenuOpen] = useState(false);
  const [copyWeekOpen, setCopyWeekOpen] = useState(false);
  const [copySource, setCopySource] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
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
  const meals = mealsForHousehold(data.teaEnabled, data.snacksEnabled);
  const dates = weekDates(weekStart);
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
    const loaded = loadPersisted();
    setData(loaded);
    const monday = mondayOf(todayISO());
    const slots = mealsForHousehold(loaded.teaEnabled, loaded.snacksEnabled);
    const empty = isWeekEmpty(loaded.plan, monday, slots);
    const nextDates = weekDates(monday);
    const today = todayISO();
    const fallback = empty
      ? nextDates[0]
      : nextDates.includes(today)
        ? today
        : nextDates[0];
    setWeekStart(monday);
    setFocusedDate(fallback);
    setExpandedDate(fallback);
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
      setExpandedDate(date);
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
      const slots = mealsForHousehold(prev.teaEnabled, prev.snacksEnabled);
      const parsed = parseNotebookLine(line.raw, dishes, slots);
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

  const openWeek = (next: string, plan = data.plan) => {
    setWeekStart(next);
    const nextDates = weekDates(next);
    const empty = isWeekEmpty(plan, next, meals);
    const fallback = empty
      ? nextDates[0]
      : nextDates.includes(today)
        ? today
        : nextDates[0];
    setFocusedDate(fallback);
    setExpandedDate(fallback);
  };

  const changeWeek = (delta: number) => {
    openWeek(addDays(weekStart, delta * 7));
  };

  const resetLocal = () => {
    clearPersisted();
    const fresh = emptyPersisted();
    setData(fresh);
    setDrafts({});
    const monday = mondayOf(todayISO());
    setWeekStart(monday);
    setFocusedDate(monday);
    setExpandedDate(monday);
    setFocusedMeal("breakfast");
    setTab("menu");
    setWeekMenuOpen(false);
    setCopyWeekOpen(false);
    setClearConfirmOpen(false);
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

  const trayVisible = inputFocused && tab === "menu";
  const tabBarHidden = !desktop && viewport.keyboardOpen;
  const tabBarSpace = desktop || tabBarHidden ? 0 : 96;
  const toastBottom =
    (trayVisible
      ? desktop
        ? 24
        : viewport.keyboardInset + TRAY_HEIGHT
      : tabBarSpace) + 12;

  const copyableWeeks = weekOptions.filter((start) => {
    if (start === weekStart) return false;
    return !isWeekEmpty(data.plan, start, meals);
  });

  const replicateLastWeek = () => {
    const from = addDays(weekStart, -7);
    setData((prev) => ({
      ...prev,
      plan: copyWeek(prev.plan, from, weekStart),
    }));
    setExpandedDate(weekStart);
    setFocusedDate(weekStart);
    showToast(`Replicated ${formatWeekRange(from)}`);
  };

  const applyCopiedWeek = (from: string) => {
    setData((prev) => ({
      ...prev,
      plan: copyWeek(prev.plan, from, weekStart),
    }));
    setCopyWeekOpen(false);
    setWeekMenuOpen(false);
    setCopySource(null);
    setExpandedDate(weekStart);
    setFocusedDate(weekStart);
    showToast(`Copied ${formatWeekRange(from)}`);
  };

  const clearActiveWeek = () => {
    setData((prev) => ({ ...prev, plan: clearWeek(prev.plan, weekStart) }));
    setClearConfirmOpen(false);
    setWeekMenuOpen(false);
    setDrafts({});
    setExpandedDate(weekStart);
    setFocusedDate(weekStart);
    showToast("Cleared this week");
  };

  const switchTab = (next: PrototypeTab) => {
    setTab(next);
    setInputFocused(false);
    setWeekMenuOpen(false);
  };

  if (!hydrated) {
    return (
      <div className="proto">
        <div className="proto-shell">
          <div className="proto-scroll">Loading prototype…</div>
        </div>
      </div>
    );
  }

  const menuHeader =
    tab === "menu" ? (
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
        <button
          type="button"
          className="proto-icon-btn"
          aria-label="Week menu"
          aria-haspopup="dialog"
          onClick={() => setWeekMenuOpen(true)}
        >
          <AppIcon name="more" size={20} />
        </button>
      </header>
    ) : (
      <header className="proto-topbar proto-topbar-plain">
        <h1 className="proto-topbar-title">
          {tab === "dishes" ? "Dishes" : "Settings"}
        </h1>
      </header>
    );

  return (
    <div className="proto">
      <div className="proto-shell">
        {desktop ? (
          <TabBar
            tab={tab}
            onChange={switchTab}
            reviewCount={reviewCount}
            desktop
          />
        ) : null}
        {menuHeader}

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
              ? desktop
                ? 80
                : viewport.keyboardInset + TRAY_HEIGHT + 24
              : 32 + tabBarSpace,
          }}
        >
          {tab === "dishes" ? (
            <DishesView
              dishes={data.dishes}
              onAdd={(name) => {
                createFromText(focusedDate, focusedMeal, name);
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
          ) : tab === "settings" ? (
            <SettingsView
              teaEnabled={data.teaEnabled}
              snacksEnabled={data.snacksEnabled}
              viewportReadout={data.viewportReadout}
              onTeaChange={(value) =>
                setData((prev) => ({ ...prev, teaEnabled: value }))
              }
              onSnacksChange={(value) =>
                setData((prev) => ({ ...prev, snacksEnabled: value }))
              }
              onViewportReadoutChange={(value) =>
                setData((prev) => ({ ...prev, viewportReadout: value }))
              }
              onOpenNotebookLines={() => setTestLinesOpen(true)}
              onReset={resetLocal}
            />
          ) : (
            <>
              {weekEmpty ? (
                <button
                  type="button"
                  className="proto-replicate"
                  onClick={replicateLastWeek}
                >
                  <span>
                    <strong>Replicate last week</strong>
                    <small>{formatWeekRange(addDays(weekStart, -7))}</small>
                  </span>
                  <AppIcon name="undo" size={18} />
                </button>
              ) : null}

              {dates.map((date) => {
                const heading = formatDayHeading(date, today);
                const open = date === expandedDate;
                const day = data.plan[date];
                return (
                  <article
                    key={date}
                    data-date={date}
                    className={`proto-day ${open ? "is-open" : ""}`}
                  >
                    <button
                      type="button"
                      className="proto-day-compact"
                      aria-expanded={open}
                      onClick={() => {
                        setFocusedDate(date);
                        setExpandedDate((current) =>
                          current === date ? null : date
                        );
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
                            <span
                              className="proto-today-badge"
                              style={{ color: "var(--muted-accessible)" }}
                            >
                              {heading.relative}
                            </span>
                          ) : null}
                        </div>
                        {!open ? (
                          <div className="proto-day-summary">
                            {mealSummary(day, meals)}
                          </div>
                        ) : null}
                      </div>
                      <div className="proto-day-meta">
                        <div className="proto-day-dots" aria-hidden>
                          {meals.map((meal) => (
                            <i
                              key={meal}
                              className={
                                getChips(data.plan, date, meal).length ? "on" : ""
                              }
                              title={MEAL_SHORT[meal]}
                            />
                          ))}
                        </div>
                        <span className="proto-day-chevron">
                          <AppIcon name="caret-right" size={16} />
                        </span>
                      </div>
                    </button>
                    <div className="proto-day-expand">
                      <div className="proto-day-expand-inner">
                        {open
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
                                onDraftChange={(value) =>
                                  setDraft(date, meal, value)
                                }
                                onFocus={() => {
                                  setFocusedDate(date);
                                  setExpandedDate(date);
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
                                onChipActivate={(chip) =>
                                  openChip(date, meal, chip)
                                }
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

        {!desktop ? (
          <TabBar
            tab={tab}
            onChange={switchTab}
            reviewCount={reviewCount}
            hidden={tabBarHidden}
          />
        ) : null}
      </div>

      <ResponsiveSheet
        open={weekMenuOpen}
        onOpenChange={setWeekMenuOpen}
        title="This week"
        description={formatWeekRange(weekStart)}
        compact
      >
        {!weekEmpty ? (
          <button
            type="button"
            className="proto-action-row"
            onClick={() => {
              const last = addDays(weekStart, -7);
              setCopySource(
                copyableWeeks.includes(last)
                  ? last
                  : (copyableWeeks[0] ?? null)
              );
              setCopyWeekOpen(true);
              setWeekMenuOpen(false);
            }}
          >
            <AppIcon name="undo" size={18} />
            Copy from a previous week…
          </button>
        ) : (
          <button
            type="button"
            className="proto-action-row"
            onClick={() => {
              replicateLastWeek();
              setWeekMenuOpen(false);
            }}
          >
            <AppIcon name="undo" size={18} />
            Replicate last week
          </button>
        )}
        <button
          type="button"
          className="proto-action-row danger"
          onClick={() => {
            setClearConfirmOpen(true);
            setWeekMenuOpen(false);
          }}
        >
          <AppIcon name="trash" size={18} />
          Clear this week
        </button>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={copyWeekOpen}
        onOpenChange={(open) => {
          setCopyWeekOpen(open);
          if (!open) setCopySource(null);
        }}
        title="Copy from a previous week"
        description="This replaces the active week's menu."
      >
        {copyableWeeks.length === 0 ? (
          <p className="proto-sheet-desc">No earlier weeks have a menu yet.</p>
        ) : (
          copyableWeeks.map((start) => (
            <button
              key={start}
              type="button"
              className={`proto-action-row ${copySource === start ? "is-on" : ""}`}
              onClick={() => setCopySource(start)}
            >
              {formatWeekRange(start)}
              {start === addDays(mondayOf(today), -7) ? (
                <span className="sub">Last week</span>
              ) : null}
              {copySource === start ? <AppIcon name="check" size={18} /> : null}
            </button>
          ))
        )}
        <button
          type="button"
          className="proto-cta"
          disabled={!copySource}
          onClick={() => {
            if (copySource) applyCopiedWeek(copySource);
          }}
        >
          Replace this week
        </button>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Clear this week?"
        description="Removes every planned meal in the active week. Last week stays intact."
        compact
      >
        <button type="button" className="proto-cta" onClick={clearActiveWeek}>
          Clear this week
        </button>
        <button
          type="button"
          className="proto-btn"
          onClick={() => setClearConfirmOpen(false)}
        >
          Cancel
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
                openWeek(start);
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
            switchTab("dishes");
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
