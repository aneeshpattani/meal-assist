import { emptyPersisted } from "./catalog";
import { STORAGE_KEY, type PrototypePersisted } from "./types";

function isPersisted(value: unknown): value is PrototypePersisted {
  if (!value || typeof value !== "object") return false;
  const v = value as PrototypePersisted;
  return v.version === 1 && Array.isArray(v.dishes) && typeof v.plan === "object";
}

export function loadPersisted(): PrototypePersisted {
  if (typeof window === "undefined") return emptyPersisted();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyPersisted();
    const parsed: unknown = JSON.parse(raw);
    if (!isPersisted(parsed)) return emptyPersisted();
    const base = emptyPersisted();
    const knownIds = new Set(base.dishes.map((d) => d.id));
    const extras = parsed.dishes.filter((d) => !knownIds.has(d.id));
    const merged = base.dishes.map((starter) => {
      const saved = parsed.dishes.find((d) => d.id === starter.id);
      if (!saved) return starter;
      return {
        ...starter,
        aliases: Array.isArray(saved.aliases) ? saved.aliases : [],
        verified: saved.verified ?? true,
      };
    });
    return {
      version: 1,
      dishes: [...merged, ...extras],
      plan: parsed.plan ?? {},
      teaSnacksEnabled: Boolean(parsed.teaSnacksEnabled),
      viewportReadout: Boolean(parsed.viewportReadout),
      recentPicks: parsed.recentPicks ?? {},
    };
  } catch {
    return emptyPersisted();
  }
}

export function savePersisted(state: PrototypePersisted): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota / private mode — prototype still works in-memory.
  }
}

export function clearPersisted(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}
