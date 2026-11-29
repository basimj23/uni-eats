import { useState } from "react";
import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";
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
      options: { data: { full_name: name } }, // the DB trigger copies this into profiles
    });
    setBusy(false);
    if (error) notify("Sign up failed", error.message);
    else if (!data.session) notify("Check your email", "Confirm your address, then log in.");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create account</Text>
      <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="University email" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} placeholder="Password (min 6 characters)" secureTextEntry
        value={password} onChangeText={setPassword} />
      <Button title={busy ? "Creating..." : "Sign up"} onPress={signUp} disabled={busy} />
      <Link href="/login" style={styles.link}>Have an account? Log in</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12 },
  link: { textAlign: "center", marginTop: 12, color: "#208AEF" },
});
