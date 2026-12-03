// Exam date and daily reminder settings (kept on this device), and the reminder schedule
// built from them: for each of the next seven days, what will be due at reminder time and
// that day's share of new questions.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { QuestionSpec } from '../../core/src/quiz.ts';
import { dailyPlan, daysUntil, dueAt, readiness } from '../../core/src/readiness.ts';
import type { Db } from '../../core/src/userdb/db.ts';
import { getReviews, type Review } from '../../core/src/userdb/reviews.ts';
import { getSetting, setSetting } from '../../core/src/userdb/settings.ts';
import { useData } from './data/DataProvider';
import { questionBank } from './quizData';
import { remindersSupported, scheduleReminders, type ReminderDay } from './reminders';

export interface ExamSettings {
  /** YYYY-MM-DD or null. */
  examDate: string | null;
  reminderOn: boolean;
  /** Minutes after midnight. */
  reminderAt: number;
}

const KEYS = { date: 'exam.date', on: 'reminder.on', at: 'reminder.at' } as const;
export const DEFAULT_REMINDER = 19 * 60;

export async function loadExamSettings(db: Db): Promise<ExamSettings> {
  const [date, on, at] = await Promise.all([getSetting(db, KEYS.date), getSetting(db, KEYS.on), getSetting(db, KEYS.at)]);
  return { examDate: date || null, reminderOn: on === '1', reminderAt: at ? Number(at) : DEFAULT_REMINDER };
}

export async function saveExamSettings(db: Db, s: ExamSettings): Promise<void> {
  await setSetting(db, KEYS.date, s.examDate ?? '');
  await setSetting(db, KEYS.on, s.reminderOn ? '1' : '0');
  await setSetting(db, KEYS.at, String(s.reminderAt));
}

/** Settings, re-read whenever the screen comes into focus. */
export function useExamSettings() {
  const { db } = useData();
  const [settings, setSettings] = useState<ExamSettings | null>(null);
  useFocusEffect(
    useCallback(() => {
      void loadExamSettings(db).then(setSettings);
    }, [db]),
  );
  const save = useCallback(
    async (next: ExamSettings) => {
      setSettings(next);
      await saveExamSettings(db, next);
    },
    [db],
  );
  return { settings, save };
}

/** Local midnight today, as an ISO time (for "answered today"). */
export function todayStart(now = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

export function reminderDays(bank: readonly QuestionSpec[], reviews: ReadonlyMap<string, Review>, s: ExamSettings, now = new Date()): ReminderDay[] {
  const r = readiness(bank, reviews, now.toISOString(), todayStart(now));
  const plan = dailyPlan(r, s.examDate, now);
  const out: ReminderDay[] = [];
  for (let i = 0; i < 7; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(s.reminderAt / 60), s.reminderAt % 60);
    const daysLeft = s.examDate ? daysUntil(s.examDate, at) : null;
    if (daysLeft !== null && daysLeft < 0) break;
    out.push({ at, due: dueAt(bank, reviews, at.toISOString()), fresh: s.examDate && (daysLeft ?? 0) > 1 ? plan.newPerDay : 0, daysLeft });
  }
  return out;
}

/** Reschedules the week of reminders from the current answers (or clears them when off). */
export async function refreshReminders(db: Db, bank: readonly QuestionSpec[]): Promise<void> {
  if (!remindersSupported) return;
  const s = await loadExamSettings(db);
  if (!s.reminderOn) return scheduleReminders([]);
  const reviews = await getReviews(db);
  await scheduleReminders(reminderDays(bank, reviews, s));
}

/** Keeps reminders current: on launch, whenever the app comes back, and after a sync. */
export function useReminderRefresh() {
  const { db, content, dataVersion } = useData();
  useEffect(() => {
    if (!remindersSupported) return;
    const run = () => void refreshReminders(db, questionBank(content)).catch((e) => console.warn('Could not schedule reminders', e));
    run();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => sub.remove();
  }, [db, content, dataVersion]);
}
