import { Alert, Platform } from "react-native";

// Alert.alert is a silent no-op on web, so fall back to window.alert there.
export function notify(title: string, message?: string) {
  if (Platform.OS === "web") window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
