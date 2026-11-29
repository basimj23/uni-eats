import { Alert, Platform } from "react-native";

// Alert.alert is a silent no-op on web, so fall back to window.alert there.
// Yes/no prompt that works on web and native.
export function confirm(title: string, message: string, okLabel = "Continue"): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: okLabel, onPress: () => resolve(true) },
      ],
      { onDismiss: () => resolve(false) },
    ),
  );
}

export function notify(title: string, message?: string) {
  if (Platform.OS === "web") window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
