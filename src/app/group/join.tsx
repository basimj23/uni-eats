import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Field, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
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
      <Text style={text.heading}>Join a group order</Text>
      <Text style={text.muted}>Enter the code your host shared with you.</Text>
      <Field style={styles.input} placeholder="e.g. 3F9A1C" autoCapitalize="characters"
        value={code} onChangeText={setCode} />
      <Button title={busy ? "Joining..." : "Join"} onPress={join} disabled={busy || !code.trim()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.xl, gap: space.md, maxWidth: 480, width: "100%", alignSelf: "center" },
  input: { fontSize: 22, letterSpacing: 6, textAlign: "center", color: colors.primaryDark, fontWeight: "700" },
});
