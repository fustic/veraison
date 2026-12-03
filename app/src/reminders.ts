// Daily study reminder on the phone: local notifications only, nothing leaves the device.
// A notification's text is fixed when it is scheduled, so the next week of reminders is
// rescheduled with fresh counts whenever the app opens or a quiz ends.
import * as Notifications from 'expo-notifications';

export const remindersSupported = true;

export interface ReminderDay {
  /** When to show it. */
  at: Date;
  /** Questions due at that moment. */
  due: number;
  /** New questions for that day's goal (0 without an exam date). */
  fresh: number;
  /** Days until the exam at that moment, or null. */
  daysLeft: number | null;
}

/** Asks for permission if needed; true when reminders can be shown. */
export async function enableReminders(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  return asked.granted;
}

export async function cancelReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function scheduleReminders(days: readonly ReminderDay[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  for (const d of days) {
    if (d.at.getTime() <= Date.now()) continue;
    const total = d.due + d.fresh;
    if (total === 0) continue;
    const exam = d.daysLeft !== null && d.daysLeft >= 0 ? (d.daysLeft === 0 ? 'Exam today. ' : `${d.daysLeft} day${d.daysLeft === 1 ? '' : 's'} to the exam. `) : '';
    const body = d.due && d.fresh ? `${d.due} to review and ${d.fresh} new.` : d.due ? `${d.due} question${d.due === 1 ? '' : 's'} to review.` : `${d.fresh} new questions today.`;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Veraison', body: `${exam}${body}` },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d.at },
    });
  }
}
