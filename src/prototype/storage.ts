import { emptyPersisted, mergeDishCatalog } from "./catalog";
import { LEGACY_STORAGE_KEY, STORAGE_KEY, type PrototypePersisted } from "./types";

function isPersisted(value: unknown): value is PrototypePersisted {
  if (!value || typeof value !== "object") return false;
  const v = value as PrototypePersisted;
  return (
    (v.version === 2 || (v as { version?: number }).version === 1) &&
    Array.isArray(v.dishes) &&
    typeof v.plan === "object"
  );
}

function mergeAliases(
  base: PrototypePersisted,
  saved: PrototypePersisted
): PrototypePersisted {
  const savedAny = saved as PrototypePersisted & { teaSnacksEnabled?: boolean };
  return {
    version: 2,
    dishes: mergeDishCatalog(base.dishes, saved.dishes ?? []),
    plan: { ...base.plan, ...(saved.plan ?? {}) },
    teaEnabled: Boolean(savedAny.teaEnabled ?? savedAny.teaSnacksEnabled),
    snacksEnabled: Boolean(savedAny.snacksEnabled ?? savedAny.teaSnacksEnabled),
    viewportReadout: Boolean(saved.viewportReadout),
    recentPicks: saved.recentPicks ?? {},
  };
}

export function loadPersisted(): PrototypePersisted {
  if (typeof window === "undefined") return emptyPersisted();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return emptyPersisted();
    const parsed: unknown = JSON.parse(raw);
    if (!isPersisted(parsed)) return emptyPersisted();
    return mergeAliases(emptyPersisted(), parsed);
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
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
}
