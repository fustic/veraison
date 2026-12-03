// Which questions a quiz asks. Adaptive quizzes put questions you missed first, then ones
// due again, then new questions about what you have studied and about your weakest areas.
// A mock exam ignores the schedule and mirrors the theory paper: 50 multiple-choice
// questions, then 4 short written answers (25 marks each). Map and tasting drills are
// skills with their own quizzes, so they stay out of the quick quiz and the mock.

import { SKILL_KINDS, type QuestionKind, type QuestionSpec } from './quiz.ts';
import type { Review } from './userdb/reviews.ts';

export type QuizMode = 'adaptive' | 'missed' | 'mock' | 'written' | 'map' | 'tasting';

/** The theory paper: 50 multiple-choice questions (1 mark each) and 4 written (25 marks each). */
export const MOCK_MCQ = 50;
export const MOCK_WRITTEN = 4;
export const WRITTEN_MARKS = 25;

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
const MOCK_MIX: Partial<Record<QuestionKind, number>> = {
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
  const theory = bank.filter((s) => !SKILL_KINDS.has(s.kind));
  const mcq = theory.filter((s) => s.format === 'mcq');

  if (mode === 'missed') return pickDistinct(missedSpecs(bank, reviews), count);

  if (mode === 'mock') {
    // `count` is the number of multiple-choice questions; the written part follows them.
    const out: QuestionSpec[] = [];
    for (const [kind, share] of Object.entries(MOCK_MIX)) {
      const ofKind = shuffled(mcq.filter((s) => s.kind === kind), random);
      out.push(...pickDistinct(ofKind, Math.round(share! * count), new Set(out.map(subject))));
    }
    const rest = shuffled(mcq.filter((s) => !out.includes(s)), random);
    out.push(...pickDistinct(rest, count - out.length, new Set(out.map(subject))));
    const part1 = shuffled(out.slice(0, count), random);
    // Hand-written questions read like the exam's; generated ones fill in if there are too few.
    const written = theory.filter((s) => s.format === 'written');
    const part2 = pickDistinct([...shuffled(written.filter((s) => s.authored), random), ...shuffled(written.filter((s) => !s.authored), random)], MOCK_WRITTEN);
    return [...part1, ...part2];
  }

  const pool =
    mode === 'written'
      ? theory.filter((s) => s.format === 'written')
      : mode === 'map'
        ? bank.filter((s) => s.kind === 'map')
        : mode === 'tasting'
          ? bank.filter((s) => s.kind === 'sat')
          : mcq;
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
