// The web build has no reminders (a page cannot wake itself up); the phone app does.
import type { ReminderDay } from './reminders';

export type { ReminderDay };
export const remindersSupported = false;
export const enableReminders = async (): Promise<boolean> => false;
export const cancelReminders = async (): Promise<void> => {};
export const scheduleReminders = async (_days: readonly ReminderDay[]): Promise<void> => {};
