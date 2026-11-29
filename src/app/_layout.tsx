import { useEffect, useState } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { colors } from "../../constants/theme";
import { supabase } from "../../lib/supabase";
import { useCartStore } from "../../store/cartStore";

const queryClient = new QueryClient();

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        queryClient.clear(); // don't keep the last user's data around
        useCartStore.getState().clear();
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const segments = useSegments();
  const router = useRouter();
  const inAuth = segments[0] === "(auth)";

  useEffect(() => {
    if (!ready) return;
    if (!session && !inAuth) router.replace("/login");
    else if (session && inAuth) router.replace("/(tabs)");
  }, [ready, session, inAuth, router]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "800", color: colors.text },
          headerTintColor: colors.primary,
          contentStyle: { backgroundColor: colors.bg },
        }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="restaurant/[id]" options={{ title: "Menu" }} />
        <Stack.Screen name="checkout" options={{ title: "Checkout" }} />
        <Stack.Screen name="group/[id]" options={{ title: "Group order" }} />
        <Stack.Screen name="group/join" options={{ title: "Join group order" }} />
      </Stack>
    </QueryClientProvider>
  );
}
