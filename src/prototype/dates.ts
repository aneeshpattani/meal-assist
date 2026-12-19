const DAY_MS = 24 * 60 * 60 * 1000;

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Monday of the week containing `iso` (local time). */
export function mondayOf(iso: string): string {
  const date = parseISODate(iso);
  const day = date.getDay(); // 0 Sun … 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toISODate(date);
}

export function addDays(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * DAY_MS));
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function formatWeekRange(weekStart: string): string {
  const start = parseISODate(weekStart);
  const end = parseISODate(addDays(weekStart, 6));
  const sameMonth = start.getMonth() === end.getMonth();
  const startDay = start.getDate();
  const endDay = end.getDate();
  const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(
    end
  );
  if (sameMonth) {
    return `${startDay}–${endDay} ${monthShort}`;
  }
  const startMonth = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(
    start
  );
  return `${startDay} ${startMonth}–${endDay} ${monthShort}`;
}

export function formatDayHeading(iso: string, today: string): {
  weekday: string;
  dateNum: number;
  isToday: boolean;
  relative: string | null;
} {
  const date = parseISODate(iso);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(
    date
  );
  const dateNum = date.getDate();
  const isToday = iso === today;
  let relative: string | null = null;
  if (iso === today) relative = "Today";
  else if (iso === addDays(today, 1)) relative = "Tomorrow";
  else if (iso === addDays(today, -1)) relative = "Yesterday";
  return { weekday, dateNum, isToday, relative };
}

export function formatDayLong(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(parseISODate(iso));
}
