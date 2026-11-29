import { Button, FlatList, Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActiveOrders } from "../../../components/ActiveOrders";
import { IntakeCard } from "../../../components/IntakeCard";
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
        <>
          <IntakeCard />
          <ActiveOrders />
          <Button title="Join a group order" onPress={() => router.push("/group/join")} />
        </>
      }
      data={data}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => (
        <Pressable style={styles.card}
          onPress={() => router.push({ pathname: "/restaurant/[id]", params: { id: item.id } })}>
          <Text style={styles.name}>{item.name}{item.is_campus_cafe ? " ☕" : ""}</Text>
          {item.description && <Text>{item.description}</Text>}
          <Text style={styles.meta}>
            {item.address ?? "Campus"} · Delivery €{Number(item.delivery_fee).toFixed(2)}
          </Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: 24 },
  list: { padding: 16, gap: 12 },
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 12, padding: 16, gap: 4 },
  name: { fontSize: 18, fontWeight: "700" },
  meta: { color: "#666" },
});
