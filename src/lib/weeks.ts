// Pay weeks run Monday to Sunday, counted by PICKUP date.
// A week belongs to the month its Sunday falls in.
//  - first week of a month: the previous Sunday is in an earlier month
//  - last week of a month: the next Sunday is in a later month
// Example: Nov 23-29 is the last week of November; Nov 30 - Dec 6 is the first week of December.

export type ISODate = string; // YYYY-MM-DD

const DAY = 86_400_000;

export function parseISO(d: ISODate): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

export function toISO(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  return toISO(new Date(parseISO(d).getTime() + n * DAY));
}

/** Monday of the week containing the date. */
export function weekStart(d: ISODate): ISODate {
  const date = parseISO(d);
  const dow = (date.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(d, -dow);
}

export function weekEnd(start: ISODate): ISODate {
  return addDays(start, 6);
}

export function weekDays(start: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export interface WeekInfo {
  start: ISODate;
  end: ISODate;
  /** YYYY-MM of the month the week belongs to (month of its Sunday) */
  month: string;
  monthName: string;
  isFirstOfMonth: boolean;
  isLastOfMonth: boolean;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function weekInfo(anyDayInWeek: ISODate): WeekInfo {
  const start = weekStart(anyDayInWeek);
  const end = weekEnd(start);
  const month = end.slice(0, 7);
  const prevSun = addDays(end, -7).slice(0, 7);
  const nextSun = addDays(end, 7).slice(0, 7);
  return {
    start,
    end,
    month,
    monthName: MONTHS[Number(month.slice(5, 7)) - 1],
    isFirstOfMonth: prevSun !== month,
    isLastOfMonth: nextSun !== month,
  };
}

/** Week before the one containing `today` (the week paystubs are prepared for on Monday). */
export function previousWeekStart(today: ISODate): ISODate {
  return addDays(weekStart(today), -7);
}

/** "MM-DD-YY" used in paystub file names. */
export function mmddyy(d: ISODate): string {
  return `${d.slice(5, 7)}-${d.slice(8, 10)}-${d.slice(2, 4)}`;
}

/** "M/D" short label. */
export function shortDate(d: ISODate): string {
  return `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
}

export function monthYearFolder(d: ISODate): string {
  return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}
