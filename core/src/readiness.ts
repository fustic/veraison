// Exam readiness: how much of the theory bank you have answered and how much of it is
// solid (last answer right), by area; and a daily goal that covers the rest before the
// exam. Map and tasting drills are skills, not the theory paper, so they are left out.

import { SKILL_KINDS, type QuestionSpec } from './quiz.ts';
import type { Review } from './userdb/reviews.ts';

export interface AreaReadiness {
  area: string;
  total: number;
  /** Answered at least once. */
  answered: number;
  /** Last answer right and not yet due again. */
  solid: number;
  /** solid / total, 0–1. */
  share: number;
}

export interface Readiness {
  total: number;
  answered: number;
  solid: number;
  share: number;
  /** Answered before and due again now (including the ones you got wrong). */
  due: number;
  /** Never answered. */
  unseen: number;
  /** Answered for the first time since dayStart (today's new questions so far). */
  newToday: number;
  /** Worst first. */
  areas: AreaReadiness[];
}

/** dayStart: local midnight as an ISO time, to count today's first answers. */
export function readiness(bank: readonly QuestionSpec[], reviews: ReadonlyMap<string, Review>, now: string, dayStart?: string): Readiness {
  const t = Date.parse(now);
  const t0 = dayStart ? Date.parse(dayStart) : Infinity;
  const acc = new Map<string, AreaReadiness>();
  let due = 0;
  let newToday = 0;
  for (const s of bank) {
    if (SKILL_KINDS.has(s.kind)) continue;
    const a = acc.get(s.area) ?? { area: s.area, total: 0, answered: 0, solid: 0, share: 0 };
    a.total++;
    const r = reviews.get(s.id);
    if (r) {
      a.answered++;
      if (r.reps + r.lapses === 1 && Date.parse(r.updatedAt) >= t0) newToday++;
      const isDue = r.state === 'learning' || Date.parse(r.due) <= t;
      if (isDue) due++;
      else a.solid++;
    }
    acc.set(s.area, a);
  }
  const areas = [...acc.values()].map((a) => ({ ...a, share: a.total ? a.solid / a.total : 0 }));
  areas.sort((x, y) => x.share - y.share || y.total - x.total);
  const total = areas.reduce((n, a) => n + a.total, 0);
  const answered = areas.reduce((n, a) => n + a.answered, 0);
  const solid = areas.reduce((n, a) => n + a.solid, 0);
  return { total, answered, solid, share: total ? solid / total : 0, due, unseen: total - answered, newToday, areas };
}

export interface DailyPlan {
  /** Whole days until the exam (0 on the day itself); null without a date. */
  daysLeft: number | null;
  /** New questions a day so every question is seen at least once by the day before the exam. */
  newPerDay: number;
  /** Today's goal still to do: what is due plus what is left of today's new questions. */
  today: number;
}

/** examDate is a calendar date, YYYY-MM-DD, in the device's time zone. */
export function dailyPlan(r: Readiness, examDate: string | null, now: Date): DailyPlan {
  const days = examDate ? daysUntil(examDate, now) : null;
  // Leave the last day for revision only.
  const studyDays = days === null ? 30 : Math.max(1, days - 1);
  // Today's first answers still count towards today's share, so the goal does not move while you work.
  const unseen = r.unseen + r.newToday;
  const newPerDay = unseen ? Math.ceil(unseen / studyDays) : 0;
  const newLeft = days !== null && days <= 1 ? 0 : Math.max(0, newPerDay - r.newToday);
  return { daysLeft: days, newPerDay, today: r.due + newLeft };
}

/** Whole days from today (local) to a YYYY-MM-DD date; negative once it has passed. */
export function daysUntil(date: string, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Is this a real calendar date in YYYY-MM-DD form? */
export function validDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

/** Questions due at a moment (for reminders): answered ones whose due time has come. */
export function dueAt(bank: readonly QuestionSpec[], reviews: ReadonlyMap<string, Review>, at: string): number {
  const t = Date.parse(at);
  let n = 0;
  for (const s of bank) {
    if (SKILL_KINDS.has(s.kind)) continue;
    const r = reviews.get(s.id);
    if (r && Date.parse(r.due) <= t) n++;
  }
  return n;
}
