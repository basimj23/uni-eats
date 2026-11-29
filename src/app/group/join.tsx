import { useState } from "react";
import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

export default function JoinGroup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    const { data, error } = await supabase.rpc("join_group_cart", { code });
    setBusy(false);
    if (error) return notify("Could not join", error.message);
    router.replace({ pathname: "/group/[id]", params: { id: data } });
  }

  return (
    <View style={styles.container}>
      <Text>Enter the code your host shared with you.</Text>
      <TextInput style={styles.input} placeholder="e.g. 3F9A1C" autoCapitalize="characters"
        value={code} onChangeText={setCode} />
      <Button title={busy ? "Joining..." : "Join"} onPress={join} disabled={busy || !code.trim()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, fontSize: 20, letterSpacing: 4 },
});
