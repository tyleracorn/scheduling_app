import type { CalendarNote, CalendarWeek, OccupancyIndicator } from "./calendar-types";

export function monthRange(year: number, month: number) {
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/** Standard month grid: Sunday–Saturday columns (independent of scheduling week start). */
export const CALENDAR_GRID_WEEK_START = 0;

export function buildMonthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const last = new Date(Date.UTC(year, month + 1, 0));
  const startPad = (first.getUTCDay() - CALENDAR_GRID_WEEK_START + 7) % 7;
  const days: (Date | null)[] = [];
  for (let i = 0; i < startPad; i++) days.push(null);
  for (let d = 1; d <= last.getUTCDate(); d++) {
    days.push(new Date(Date.UTC(year, month, d)));
  }
  while (days.length % 7 !== 0) days.push(null);
  const rows: (Date | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    rows.push(days.slice(i, i + 7));
  }
  return rows;
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function weekdayHeaders(): string[] {
  return [...WEEKDAY_LABELS];
}

export function weekdayName(dayIndex: number): string {
  return WEEKDAY_LABELS[dayIndex] ?? "Sun";
}

const DRAFT_AUTO_START_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thur", "Fri", "Sat"];
const DRAFT_AUTO_START_MANUAL = "Manual start, or the day the period starts";

function utcCivilDate(isoDate: string): Date {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
}

/** yyyy-mm-dd (DDD), with Thursday written as Thur. Uses the UTC calendar day. */
export function formatDraftAutoStartDate(isoDate: string): string {
  const date = utcCivilDate(isoDate);
  const weekday = DRAFT_AUTO_START_WEEKDAYS[date.getUTCDay()] ?? "Sun";
  return `${isoDate.slice(0, 10)} (${weekday})`;
}

function shiftUtcDate(isoDate: string, days: number): string {
  const date = utcCivilDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Preview label. Lead days of 0 is manual start or the period's first day. */
export function draftAutoStartPreviewLabel(periodStartDate: string, leadDays: number): string {
  if (leadDays <= 0) {
    return `Draft auto-start: ${DRAFT_AUTO_START_MANUAL}`;
  }
  const autoDate = shiftUtcDate(periodStartDate, -leadDays);
  return `Draft auto-start: ${formatDraftAutoStartDate(autoDate)}`;
}

/**
 * Label for a stored draft_start_at. A missing time, or a UTC date equal to the
 * period start, means lead days was 0.
 */
export function draftAutoStartStoredLabel(
  draftStartAt: string | null | undefined,
  periodStartDate: string,
): string {
  const storedDate = draftStartAt?.slice(0, 10);
  if (!storedDate || storedDate === periodStartDate) {
    return `Draft auto-start: ${DRAFT_AUTO_START_MANUAL}`;
  }
  return `Draft auto-start: ${formatDraftAutoStartDate(storedDate)}`;
}

export type SchedulingWeekBoundary = {
  week: CalendarWeek;
  kind: "start" | "end";
};

/** Mark scheduling-period week boundaries (from settings week start), not calendar columns. */
export function schedulingWeekBoundariesForDay(
  date: Date,
  weeks: CalendarWeek[],
): SchedulingWeekBoundary[] {
  const key = dateKey(date);
  const boundaries: SchedulingWeekBoundary[] = [];
  for (const week of weeks) {
    if (week.week_start_date === key) boundaries.push({ week, kind: "start" });
    if (week.week_end_date === key) boundaries.push({ week, kind: "end" });
  }
  return boundaries;
}

const ACTIVE_PERIOD_STATUSES = new Set(["draft", "open", "assignment", "scheduled"]);

function weeksCoveringDay(date: Date, weeks: CalendarWeek[]): CalendarWeek[] {
  const key = date.toISOString().slice(0, 10);
  return weeks.filter((w) => key >= w.week_start_date && key <= w.week_end_date);
}

/** Prefer in-progress periods over published so draft weeks stay empty until picked. */
function prioritizeWeeksForDay(date: Date, covering: CalendarWeek[]): CalendarWeek[] {
  const key = date.toISOString().slice(0, 10);
  const active = covering.filter((w) => ACTIVE_PERIOD_STATUSES.has(w.period_status));
  const pool = active.length > 0 ? active : covering;
  return [...pool].sort((a, b) => {
    if (a.week_start_date === key && b.week_start_date !== key) return -1;
    if (b.week_start_date === key && a.week_start_date !== key) return 1;
    return a.week_start_date.localeCompare(b.week_start_date);
  });
}

/** All week assignments covering a day (e.g. both households on a handoff day). */
export function assignmentsForDay(
  date: Date,
  weeks: CalendarWeek[],
): { week: CalendarWeek; assignment: NonNullable<CalendarWeek["assignment"]> }[] {
  const covering = prioritizeWeeksForDay(date, weeksCoveringDay(date, weeks));
  const out: { week: CalendarWeek; assignment: NonNullable<CalendarWeek["assignment"]> }[] = [];
  for (const week of covering) {
    if (week.assignment) {
      out.push({ week, assignment: week.assignment });
    }
  }
  return out;
}

export function householdInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

/** Compact calendar badge from stored shortcode, or name-derived fallback. */
export function householdShortLabel(name: string, shortCode?: string | null): string {
  if (shortCode && shortCode.trim()) {
    return shortCode.trim().toUpperCase();
  }
  const match = name.match(/household\s*(\d+)/i);
  if (match) return `H${match[1]}`;
  return householdInitial(name);
}

export function textColorForBackground(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#1e293b" : "#ffffff";
}

/** One representative note per household covering a day (for calendar badges). */
export function noteHouseholdsForDay(date: Date, notes: CalendarNote[]): CalendarNote[] {
  const dayNotes = notesForDay(date, notes);
  const byHousehold = new Map<string, CalendarNote>();
  for (const note of dayNotes) {
    if (!byHousehold.has(note.household_id)) {
      byHousehold.set(note.household_id, note);
    }
  }
  return [...byHousehold.values()].sort((a, b) =>
    a.household_name.localeCompare(b.household_name),
  );
}

export function coveringWeeksForDay(date: Date, weeks: CalendarWeek[]): CalendarWeek[] {
  return prioritizeWeeksForDay(date, weeksCoveringDay(date, weeks));
}

export function weekForDay(date: Date, weeks: CalendarWeek[]): CalendarWeek | null {
  const covering = coveringWeeksForDay(date, weeks);
  return covering[0] ?? null;
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function itemsForDay<T extends { start_date: string; end_date: string }>(
  date: Date,
  items: T[],
): T[] {
  const key = dateKey(date);
  return items.filter((i) => key >= i.start_date && key <= i.end_date);
}

export function notesForDay(date: Date, notes: CalendarNote[]): CalendarNote[] {
  return itemsForDay(date, notes);
}

export function occupancyForDay(date: Date, occupancy: OccupancyIndicator[]): OccupancyIndicator[] {
  return itemsForDay(date, occupancy);
}

export function formatPeriodStatus(status: string): string {
  const labels: Record<string, string> = {
    scheduled: "Scheduled",
    open: "Open for notes",
    draft: "Pick your weeks",
    assignment: "Assign remaining weeks",
    published: "Schedule set",
    archived: "Archived",
  };
  return labels[status] ?? status;
}
