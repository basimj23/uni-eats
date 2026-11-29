import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const isWeb = Platform.OS === "web" && typeof window !== "undefined";

// Web: every browser tab keeps its own login, so two accounts can run side by side while testing.
// A unique storage key per tab also stops Supabase from syncing logins between tabs.
// shortcut: closing a tab logs it out, switch back to the default storage for a real web release.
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

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
