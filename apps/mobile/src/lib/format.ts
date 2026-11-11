import { dayKey } from '@do/domain';

const dateFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'long' });

export function dayHeading(timestamp: number, now: number = Date.now()): string {
  if (dayKey(timestamp) === dayKey(now)) return 'Today';
  if (dayKey(timestamp) === dayKey(now - 86_400_000)) return 'Yesterday';
  return dateFormatter.format(timestamp);
}

export function monthHeading(timestamp: number): string {
  return monthFormatter.format(timestamp);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function greeting(now: number = Date.now()): string {
  const hour = new Date(now).getHours();
  if (hour < 5) return 'late night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}
