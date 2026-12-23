"use client";

import { useSyncExternalStore } from "react";

// The days on which the site dresses up. Everything is worked out from the
// visitor's own clock, so nothing here needs touching from year to year.

export type HolidayId = "christmas" | "newyear" | "thanksgiving" | "ramadan" | "eid-fitr" | "eid-adha";

export interface Holiday {
  id: HolidayId;
  greeting: string[]; // one entry per line where the lines are stacked
  native?: string; // the same in its own script
  year: number; // the year being celebrated: on 31 December, the next one
  day: string; // e.g. "2026-12-25", so each day greets once per visit
}

const GREETINGS: Record<HolidayId, string[]> = {
  christmas: ["Merry", "Christmas"],
  newyear: ["Happy", "New Year"],
  thanksgiving: ["Happy", "Thanksgiving"],
  ramadan: ["Ramadan", "Kareem"],
  "eid-fitr": ["Eid", "Mubarak"],
  "eid-adha": ["Eid", "Mubarak"],
};
const NATIVE: Partial<Record<HolidayId, string>> = {
  ramadan: "رمضان كريم",
  "eid-fitr": "عيد مبارك",
  "eid-adha": "عيد مبارك",
};

// The date of, say, the second Monday of a month (weekday: 0 is Sunday).
export function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  const first = new Date(year, month, 1).getDay();
  return 1 + ((weekday - first + 7) % 7) + (nth - 1) * 7;
}

// Month and day in the Islamic calendar, from the browser's own tables (Umm
// al-Qura, the one Saudi Arabia publishes). Where the new month waits for the
// moon to be seen, it can begin a day either side of this.
export function islamicDate(now: Date): { month: number; day: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      month: "numeric",
      day: "numeric",
    });
    // A browser without the calendar quietly uses another one.
    if (parts.resolvedOptions().calendar !== "islamic-umalqura") return null;
    const part = (type: string) => Number(parts.formatToParts(now).find((p) => p.type === type)?.value);
    return { month: part("month"), day: part("day") };
  } catch {
    return null;
  }
}
// The first three days from `day` of an Islamic month.
const islamic = (month: number, day: number) => (_m: number, _d: number, _y: number, now: Date) => {
  const at = islamicDate(now);
  return !!at && at.month === month && at.day >= day && at.day < day + 3;
};

// Where two meet, the first in the list wins.
const RULES: Record<HolidayId, (month: number, date: number, year: number, now: Date) => boolean> = {
  // Christmas Eve and Christmas Day.
  christmas: (m, d) => m === 11 && (d === 24 || d === 25),
  // New Year's Eve and New Year's Day.
  newyear: (m, d) => (m === 11 && d === 31) || (m === 0 && d === 1),
  // Canada: the second Monday of October. For the American one as well, add
  // || (m === 10 && d === nthWeekday(y, 10, 4, 4)).
  thanksgiving: (m, d, y) => m === 9 && d === nthWeekday(y, 9, 1, 2),
  "eid-fitr": islamic(10, 1),
  "eid-adha": islamic(12, 10),
  ramadan: islamic(9, 1),
};

function describe(id: HolidayId, now: Date): Holiday {
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    id,
    greeting: GREETINGS[id],
    native: NATIVE[id],
    year: now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear(),
    day: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`,
  };
}

export function holidayOn(now: Date): Holiday | null {
  for (const id of Object.keys(RULES) as HolidayId[])
    if (RULES[id](now.getMonth(), now.getDate(), now.getFullYear(), now)) return describe(id, now);
  return null;
}

// Settled once per page load, so a holiday cannot start or end halfway
// through a visit. ?holiday=christmas (or any other HolidayId) shows one on any
// day, for a look ahead.
let today: Holiday | null | undefined;
export function currentHoliday(): Holiday | null {
  if (today === undefined) {
    const now = new Date();
    const asked = new URLSearchParams(window.location.search).get("holiday");
    today = asked && asked in RULES ? describe(asked as HolidayId, now) : holidayOn(now);
  }
  return today;
}

const never = () => () => {};
// Null on the server and while hydrating: only the visitor's clock knows.
export const useHoliday = () => useSyncExternalStore(never, currentHoliday, () => null);
