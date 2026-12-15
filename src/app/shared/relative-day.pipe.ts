import {Pipe, PipeTransform} from '@angular/core';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "Today", "Yesterday", "3 days ago"; older than 30 days → "Nov 3, 2026".
 * Accepts the API's zone-less LocalDateTime ("2026-12-14T22:16:35"), read as local time.
 */
export function relativeDay(value: string | null | undefined, now: Date = new Date()): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(date)) / DAY_MS);

  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days <= 30) return `${days} days ago`;
  return date.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
}

@Pipe({name: 'relativeDay'})
export class RelativeDayPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return relativeDay(value);
  }
}
