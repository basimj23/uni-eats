import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActiveOrders } from "../../../components/ActiveOrders";
import { IntakeCard } from "../../../components/IntakeCard";
import { Button, Card, Pill, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { supabase } from "../../../lib/supabase";

type Restaurant = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  is_campus_cafe: boolean;
  delivery_fee: number;
};

export default function Home() {
  const router = useRouter();
  const { data, error, isLoading } = useQuery({
    queryKey: ["restaurants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("restaurants").select("*").order("name");
      if (error) throw error;
      return data as Restaurant[];
    },
  });

  if (isLoading) return <Text style={styles.msg}>Loading...</Text>;
  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;

  return (
    <FlatList
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={styles.header}>
          <IntakeCard />
          <ActiveOrders />
          <Button title="Join a group order" variant="secondary" onPress={() => router.push("/group/join")} />
          <Text style={[text.label, styles.section]}>Restaurants</Text>
        </View>
      }
      data={data}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push({ pathname: "/restaurant/[id]", params: { id: item.id } })}>
          <Card>
            <View style={styles.row}>
              <Text style={text.heading}>{item.name}</Text>
              {item.is_campus_cafe && <Pill label="Campus café" bg={colors.primarySoft} fg={colors.primaryDark} />}
            </View>
            {item.description && <Text style={text.body}>{item.description}</Text>}
            <View style={styles.meta}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={text.muted}>{item.address ?? "Campus"}</Text>
              <Text style={text.muted}>·  Delivery €{Number(item.delivery_fee).toFixed(2)}</Text>
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: space.xl },
  list: { padding: space.lg, gap: space.md, maxWidth: 720, width: "100%", alignSelf: "center" },
  header: { gap: space.md },
  section: { marginTop: space.sm },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  meta: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: space.xs },
});
