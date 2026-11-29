import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const isWeb = Platform.OS === "web" && typeof window !== "undefined";

// on web each tab gets its own login so I can test two accounts side by side
// separate storage key per tab, otherwise supabase syncs them
// downside: closing the tab logs you out
function tabStorageKey() {
  let id = window.sessionStorage.getItem("uni-eats-tab");
  if (!id) {
    id = Math.random().toString(36).slice(2);
    window.sessionStorage.setItem("uni-eats-tab", id);
  }
  return `sb-auth-${id}`;
}

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: isWeb ? window.sessionStorage : AsyncStorage,
      ...(isWeb && { storageKey: tabStorageKey() }),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// only refresh the token while the app is open
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
