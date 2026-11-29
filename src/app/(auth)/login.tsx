import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { Button, Field, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) notify("Login failed", error.message);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Uni Eats</Text>
      <Text style={styles.tagline}>Cheaper, easier food on campus.</Text>
      <Field placeholder="University email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} />
      <Field placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title={busy ? "Logging in..." : "Log in"} onPress={signIn} disabled={busy} />
      <Link href="/signup" style={styles.link}>No account? Sign up</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: space.xl, gap: space.md, maxWidth: 480, width: "100%", alignSelf: "center" },
  brand: { ...text.title, fontSize: 38, color: colors.primary },
  tagline: { ...text.muted, fontSize: 16, marginBottom: space.lg },
  link: { textAlign: "center", marginTop: space.md, color: colors.primaryDark, fontWeight: "600" },
});
