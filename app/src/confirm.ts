// Asks before a destructive action. Native shows an alert with Cancel and the action;
// the web version (confirm.web.ts) uses the browser's dialog, because react-native-web's
// Alert.alert does nothing.
import { Alert } from 'react-native';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Label of the destructive button, e.g. "Delete". */
  action: string;
  cancel?: string;
}

export function confirmAction({ title, message, action, cancel = 'Cancel' }: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
