import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Chip, Field, text } from "../../../components/ui";
import { ALLERGENS, DIET_TAGS } from "../../../constants/diet";
import { space } from "../../../constants/theme";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

function ChipGroup({ options, value, onChange }: {
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (o: string) =>
    onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <View style={styles.row}>
      {options.map((o) => (
        <Chip key={o} label={o} selected={value.includes(o)} onPress={() => toggle(o)} />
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
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    notify(error ? "Save failed" : "Saved", error?.message);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={text.label}>About you</Text>
      <Field placeholder="Name" value={name} onChangeText={setName} />
      <Field placeholder="University" value={university} onChangeText={setUniversity} />

      <Text style={[text.label, styles.section]}>Diet</Text>
      <ChipGroup options={DIET_TAGS} value={diet} onChange={setDiet} />

      <Text style={[text.label, styles.section]}>Allergies</Text>
      <ChipGroup options={ALLERGENS} value={allergens} onChange={setAllergens} />

      <Text style={[text.label, styles.section]}>Daily targets</Text>
      <Field placeholder="Calories (kcal)" keyboardType="number-pad" value={calories} onChangeText={setCalories} />
      <Field placeholder="Protein (g)" keyboardType="number-pad" value={protein} onChangeText={setProtein} />

      <Button title={busy ? "Saving..." : "Save"} onPress={save} disabled={busy} style={styles.save} />
      <Button title="Log out" variant="danger" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, gap: space.sm, maxWidth: 560, width: "100%", alignSelf: "center" },
  section: { marginTop: space.lg },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  save: { marginTop: space.lg },
});
