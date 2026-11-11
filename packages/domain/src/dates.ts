/**
 * Calendar math without a date library. Weeks start on Monday (the app is
 * Scandinavian by design) and every key is a local-time `YYYY-MM-DD` string so
 * that "today" matches what the user sees on their lock screen.
 */

export const DAY_MS = 86_400_000;

export function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function addDays(timestamp: number, days: number): number {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** Monday-based weekday index: Monday = 0 … Sunday = 6. */
export function weekdayIndex(timestamp: number): number {
  return (new Date(timestamp).getDay() + 6) % 7;
}

export function startOfWeek(timestamp: number): number {
  return startOfDay(addDays(timestamp, -weekdayIndex(timestamp)));
}

export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDayKey(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1).getTime();
}
