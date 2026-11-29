import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { Button, Field, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signUp() {
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }, // trigger copies this into profiles
    });
    setBusy(false);
    if (error) notify("Sign up failed", error.message);
    else if (!data.session) notify("Check your email", "Confirm your address, then log in.");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Create account</Text>
      <Text style={styles.tagline}>It takes a minute.</Text>
      <Field placeholder="Full name" value={name} onChangeText={setName} />
      <Field placeholder="University email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} />
      <Field placeholder="Password (min 6 characters)" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title={busy ? "Creating..." : "Sign up"} onPress={signUp} disabled={busy} />
      <Link href="/login" style={styles.link}>Have an account? Log in</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: space.xl, gap: space.md, maxWidth: 480, width: "100%", alignSelf: "center" },
  brand: { ...text.title, fontSize: 32, color: colors.primary },
  tagline: { ...text.muted, fontSize: 16, marginBottom: space.lg },
  link: { textAlign: "center", marginTop: space.md, color: colors.primaryDark, fontWeight: "600" },
});
