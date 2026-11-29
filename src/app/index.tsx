import { useEffect, useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import { supabase } from "../../lib/supabase";

// Temporary connection test (milestone 0): replace with the real home screen.
export default function Index() {
  const [text, setText] = useState("Loading...");

  useEffect(() => {
    supabase
      .from("restaurants")
      .select("name")
      .then(({ data, error }) =>
        setText(error ? `Error: ${error.message}` : data.map((r) => r.name).join("\n") || "No rows"),
      );
  }, []);

  return (
    <View style={styles.container}>
      <Text>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
