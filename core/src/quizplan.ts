// Which questions a quiz asks. Adaptive quizzes put questions you missed first, then ones
// due again, then new questions about what you have studied and about your weakest areas.
// A mock exam ignores the schedule and mirrors the paper: 50 multiple-choice questions
// across every kind of question.

import type { QuestionKind, QuestionSpec } from './quiz.ts';
import type { Review } from './userdb/reviews.ts';

export type QuizMode = 'adaptive' | 'missed' | 'mock' | 'written';

export interface PlanInput {
  bank: readonly QuestionSpec[];
  reviews: ReadonlyMap<string, Review>;
  /** Study status of content ids (grapes, regions, topics). */
  studied: ReadonlyMap<string, 'seen' | 'studied' | 'mastered'>;
  now: string;
  count: number;
  random: () => number;
}

export interface AreaStat {
  area: string;
  answered: number;
  missed: number;
  /** Share of answers that were wrong, 0–1. */
  missRate: number;
}

/** Areas you answer worst in, worst first (only areas with answers). */
export function weakAreas(bank: readonly QuestionSpec[], reviews: ReadonlyMap<string, Review>): AreaStat[] {
  const acc = new Map<string, { answered: number; missed: number }>();
  for (const s of bank) {
    const r = reviews.get(s.id);
    if (!r) continue;
    const a = acc.get(s.area) ?? { answered: 0, missed: 0 };
    a.answered += r.reps + r.lapses;
    a.missed += r.lapses;
    acc.set(s.area, a);
  }
  return [...acc.entries()]
    .map(([area, a]) => ({ area, ...a, missRate: a.answered ? a.missed / a.answered : 0 }))
    .sort((x, y) => y.missRate - x.missRate || y.missed - x.missed);
}

/** Questions to look at again: last answer wrong, most-missed first. */
export function missedSpecs(bank: readonly QuestionSpec[], reviews: ReadonlyMap<string, Review>): QuestionSpec[] {
  return bank
    .filter((s) => reviews.get(s.id)?.state === 'learning')
    .sort((a, b) => reviews.get(b.id)!.lapses - reviews.get(a.id)!.lapses);
}

// Hand-written questions are closest to the exam, so they take a third of a mock paper
// (as far as there are enough); the rest come from the generated kinds.
const MOCK_MIX: Record<Exclude<QuestionKind, 'written'>, number> = {
  authored: 0.34,
  cause: 0.22,
  'principal-grape': 0.14,
  'grape-region': 0.08,
  'parent-region': 0.07,
  'label-term': 0.07,
  'grape-traits': 0.05,
  synonym: 0.03,
};

export function planQuiz(mode: QuizMode, input: PlanInput): QuestionSpec[] {
  const { bank, reviews, studied, now, count, random } = input;
  const mcq = bank.filter((s) => s.format === 'mcq');

  if (mode === 'missed') return pickDistinct(missedSpecs(bank, reviews), count);

  if (mode === 'mock') {
    const out: QuestionSpec[] = [];
    for (const [kind, share] of Object.entries(MOCK_MIX)) {
      const ofKind = shuffled(mcq.filter((s) => s.kind === kind), random);
      out.push(...pickDistinct(ofKind, Math.round(share * count), new Set(out.map(subject))));
    }
    const rest = shuffled(mcq.filter((s) => !out.includes(s)), random);
    out.push(...pickDistinct(rest, count - out.length, new Set(out.map(subject))));
    return shuffled(out.slice(0, count), random);
  }

  const pool = mode === 'written' ? bank.filter((s) => s.format === 'written') : mcq;
  const weak = new Map(weakAreas(bank, reviews).map((a) => [a.area, a.missRate]));
  const t = Date.parse(now);
  const level = (s: QuestionSpec) => {
    let best = 0;
    for (const id of s.about) {
      const st = studied.get(id);
      best = Math.max(best, st === 'seen' ? 1 : st === 'studied' ? 2 : st === 'mastered' ? 3 : 0);
    }
    return best;
  };
  const score = (s: QuestionSpec) => {
    const r = reviews.get(s.id);
    const jitter = random() * 15;
    if (r) {
      const due = Date.parse(r.due) <= t;
      if (r.state === 'learning') return 100 + r.lapses * 10 + jitter;
      if (due) return 60 + r.difficulty * 20 + jitter;
      return jitter / 15; // answered and not due: only as filler
    }
    const studiedBonus = [0, 10, 25, 15][level(s)]!;
    return 20 + studiedBonus + (s.authored ? 12 : 0) + (weak.get(s.area) ?? 0) * 30 + jitter;
  };
  const ranked = pool.map((s) => ({ s, v: score(s) })).sort((a, b) => b.v - a.v).map((x) => x.s);
  return pickDistinct(ranked, count);
}

const subject = (s: QuestionSpec) => s.about[0] ?? s.id;

/** The first `count` specs, at most one per subject (no two questions on the same region). */
function pickDistinct(ranked: readonly QuestionSpec[], count: number, taken = new Set<string>()): QuestionSpec[] {
  const out: QuestionSpec[] = [];
  for (const s of ranked) {
    if (out.length >= count) break;
    if (taken.has(subject(s))) continue;
    taken.add(subject(s));
    out.push(s);
  }
  return out;
}

function shuffled<T>(xs: readonly T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
