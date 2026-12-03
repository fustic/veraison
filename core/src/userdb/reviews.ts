// Answer history for practice questions, one review_card row per question id (q:…).
// A short spaced-repetition schedule: a miss comes back within the session, a right
// answer comes back after one day, then at growing intervals. review_card already syncs
// (migration 4), so the history follows the account across devices.

import type { Db, Deps } from './db.ts';

/** again: wrong · hard: partly right (written answers) · good: right. */
export type Grade = 'again' | 'hard' | 'good';
export type ReviewState = 'new' | 'learning' | 'review';

export interface Review {
  cardId: string;
  due: string;
  /** Current interval in days (0 while relearning). */
  stability: number;
  /** 0 (easy for you) … 1 (keeps tripping you up). */
  difficulty: number;
  reps: number;
  lapses: number;
  state: ReviewState;
  updatedAt: string;
}

interface Row {
  card_id: string;
  due: string;
  stability: number | null;
  difficulty: number | null;
  reps: number;
  lapses: number;
  state: ReviewState;
  updated_at: string;
}

const fromRow = (r: Row): Review => ({
  cardId: r.card_id,
  due: r.due,
  stability: r.stability ?? 0,
  difficulty: r.difficulty ?? 0.3,
  reps: r.reps,
  lapses: r.lapses,
  state: r.state,
  updatedAt: r.updated_at,
});

const DAY = 86_400_000;
const RELEARN_MS = 10 * 60_000;

export async function getReviews(db: Db): Promise<Map<string, Review>> {
  const rows = await db.all<Row>("SELECT * FROM review_card WHERE card_id LIKE 'q:%'");
  return new Map(rows.map((r) => [r.card_id, fromRow(r)]));
}

/** The next state after an answer. Pure, so the schedule is easy to test. */
export function schedule(prev: Review | undefined, grade: Grade, now: string): Omit<Review, 'cardId' | 'updatedAt'> {
  const t = Date.parse(now);
  const s = prev?.stability ?? 0;
  const d = prev?.difficulty ?? 0.3;
  const reps = prev?.reps ?? 0;
  const lapses = prev?.lapses ?? 0;
  if (grade === 'again') {
    return { due: new Date(t + RELEARN_MS).toISOString(), stability: 0, difficulty: Math.min(1, d + 0.15), reps, lapses: lapses + 1, state: 'learning' };
  }
  const difficulty = grade === 'good' ? Math.max(0, d - 0.05) : Math.min(1, d + 0.05);
  const stability = grade === 'hard' ? Math.max(1, s * 1.2) : s < 1 ? 1 : s * Math.max(1.5, 2.5 - difficulty);
  return { due: new Date(t + stability * DAY).toISOString(), stability, difficulty, reps: reps + 1, lapses, state: 'review' };
}

export async function recordAnswer(db: Db, cardId: string, grade: Grade, deps: Deps): Promise<Review> {
  const now = deps.clock.now();
  const prevRow = await db.get<Row>('SELECT * FROM review_card WHERE card_id = ?', [cardId]);
  const next = schedule(prevRow ? fromRow(prevRow) : undefined, grade, now);
  await db.run(
    `INSERT INTO review_card (card_id, due, stability, difficulty, reps, lapses, state, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (card_id) DO UPDATE SET due = excluded.due, stability = excluded.stability, difficulty = excluded.difficulty,
       reps = excluded.reps, lapses = excluded.lapses, state = excluded.state, updated_at = excluded.updated_at`,
    [cardId, next.due, next.stability, next.difficulty, next.reps, next.lapses, next.state, now],
  );
  return { cardId, ...next, updatedAt: now };
}
