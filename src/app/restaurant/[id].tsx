import { FlatList, StyleSheet, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MenuItemCard, type MenuItem } from "../../../components/MenuItemCard";
import { supabase } from "../../../lib/supabase";

export default function Restaurant() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoading } = useQuery({
    queryKey: ["menu", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menu_items").select("*").eq("restaurant_id", id).order("name");
      if (error) throw error;
      return data as MenuItem[];
    },
  });

  if (isLoading) return <Text style={styles.msg}>Loading...</Text>;
  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;

  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => <MenuItemCard item={item} />}
      ListFooterComponent={
        <Text style={styles.disclaimer}>
          Allergen info is provided by restaurants. If you have a severe allergy, check with staff.
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: 24 },
  list: { padding: 16, gap: 12 },
  disclaimer: { color: "#666", fontSize: 12, marginTop: 8 },
});
