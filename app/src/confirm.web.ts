// Web version of confirm.ts: react-native-web's Alert.alert is a no-op, so use the
// browser's own dialog. It has fixed OK/Cancel buttons, so the action label is not shown.
import type { ConfirmOptions } from './confirm';

export type { ConfirmOptions };

export function confirmAction({ title, message }: ConfirmOptions): Promise<boolean> {
  return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
}
