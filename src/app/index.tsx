import { Button, StyleSheet, View } from "react-native";
import { Link } from "expo-router";
import { supabase } from "../../lib/supabase";

// Temporary home: milestone 2 replaces this with the restaurant list.
export default function Index() {
  return (
    <View style={styles.container}>
      <Link href="/profile" style={styles.link}>Edit dietary profile</Link>
      <Button title="Log out" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  link: { fontSize: 18, color: "#208AEF" },
});
