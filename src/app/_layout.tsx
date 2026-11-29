import { useEffect, useState } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const segments = useSegments();
  const router = useRouter();
  const inAuth = segments[0] === "(auth)";

  useEffect(() => {
    if (!ready) return;
    if (!session && !inAuth) router.replace("/login");
    else if (session && inAuth) router.replace("/");
  }, [ready, session, inAuth, router]);

  if (!ready) return null;

  return (
    <Stack>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="index" options={{ title: "Uni Eats" }} />
      <Stack.Screen name="profile" options={{ title: "Dietary profile" }} />
    </Stack>
  );
}
