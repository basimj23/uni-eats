import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ALLERGENS, DIET_TAGS } from "../../../constants/diet";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

function Chips({ options, value, onChange }: {
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (o: string) =>
    onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <View style={styles.row}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => toggle(o)}
          style={[styles.chip, value.includes(o) && styles.chipOn]}>
          <Text style={value.includes(o) && styles.chipTextOn}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function Profile() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [university, setUniversity] = useState("");
  const [diet, setDiet] = useState<string[]>([]);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (!data) return;
      setName(data.full_name ?? "");
      setUniversity(data.university ?? "");
      setDiet(data.diet_tags);
      setAllergens(data.allergens);
      setCalories(data.daily_calorie_target?.toString() ?? "");
      setProtein(data.daily_protein_target?.toString() ?? "");
    })();
  }, []);

  async function save() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({
      full_name: name,
      university,
      diet_tags: diet,
      allergens,
      daily_calorie_target: calories ? parseInt(calories, 10) : null,
      daily_protein_target: protein ? parseInt(protein, 10) : null,
    }).eq("id", user.id);
    setBusy(false);
    queryClient.invalidateQueries({ queryKey: ["profile"] }); // menus re-filter with the new choices
    notify(error ? "Save failed" : "Saved", error?.message);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />
      <Text style={styles.label}>University</Text>
      <TextInput style={styles.input} value={university} onChangeText={setUniversity} />
      <Text style={styles.label}>Diet</Text>
      <Chips options={DIET_TAGS} value={diet} onChange={setDiet} />
      <Text style={styles.label}>Allergies</Text>
      <Chips options={ALLERGENS} value={allergens} onChange={setAllergens} />
      <Text style={styles.label}>Daily calorie target</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={calories} onChangeText={setCalories} />
      <Text style={styles.label}>Daily protein target (g)</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={protein} onChangeText={setProtein} />
      <Button title={busy ? "Saving..." : "Save"} onPress={save} disabled={busy} />
      <Button title="Log out" color="#c0392b" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 10 },
  label: { fontWeight: "600", marginTop: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: "#ccc", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: "#208AEF", borderColor: "#208AEF" },
  chipTextOn: { color: "#fff" },
});
