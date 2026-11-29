import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActiveOrders } from "../../../components/ActiveOrders";
import { IntakeCard } from "../../../components/IntakeCard";
import { Button, Card, Chip, Pill, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { useLocation } from "../../../lib/useLocation";
import { supabase } from "../../../lib/supabase";
import { distanceKm, formatDistance, walkMinutes } from "../../../utils/distance";

type Restaurant = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  is_campus_cafe: boolean;
  delivery_fee: number;
  latitude: number | null;
  longitude: number | null;
};

// pickup nearby: only show places within this many km (null = any distance)
const RADII: { label: string; km: number | null }[] = [
  { label: "Any", km: null },
  { label: "500 m", km: 0.5 },
  { label: "1 km", km: 1 },
  { label: "2 km", km: 2 },
];

export default function Home() {
  const router = useRouter();
  const { coords, source } = useLocation();
  const [radius, setRadius] = useState<number | null>(null);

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

  // closest first, places without coordinates go last
  const places = (data ?? [])
    .map((r) => ({
      r,
      km: r.latitude != null && r.longitude != null
        ? distanceKm(coords, { latitude: r.latitude, longitude: r.longitude })
        : null,
    }))
    .filter((p) => radius == null || (p.km != null && p.km <= radius))
    .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));

  return (
    <FlatList
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={styles.header}>
          <IntakeCard />
          <ActiveOrders />
          <Button title="Join a group order" variant="secondary" onPress={() => router.push("/group/join")} />

          <Text style={[text.label, styles.section]}>Pickup nearby</Text>
          <View style={styles.chips}>
            {RADII.map((o) => (
              <Chip key={o.label} label={o.label} selected={radius === o.km} onPress={() => setRadius(o.km)} />
            ))}
          </View>
          <Text style={text.muted}>
            {source === "device" ? "Distances from your location." : "Distances from the Faculty of IT, Boszorkány út."}
          </Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.msg}>Nothing that close. Try a bigger distance.</Text>}
      data={places}
      keyExtractor={(p) => p.r.id}
      renderItem={({ item: { r, km } }) => (
        <Pressable onPress={() => router.push({ pathname: "/restaurant/[id]", params: { id: r.id } })}>
          <Card>
            <View style={styles.row}>
              <Text style={[text.heading, styles.name]}>{r.name}</Text>
              {r.is_campus_cafe && <Pill label="Campus café" bg={colors.primarySoft} fg={colors.primaryDark} />}
            </View>
            {r.description && <Text style={text.body}>{r.description}</Text>}
            <View style={styles.meta}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={text.muted}>{r.address ?? "Campus"}</Text>
            </View>
            <View style={styles.meta}>
              {km != null && (
                <>
                  <Ionicons name="walk-outline" size={14} color={colors.primaryDark} />
                  <Text style={styles.distance}>{formatDistance(km)} · {walkMinutes(km)} min walk</Text>
                  <Text style={text.muted}>·</Text>
                </>
              )}
              <Text style={text.muted}>Delivery €{Number(r.delivery_fee).toFixed(2)}</Text>
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: space.xl, color: colors.muted },
  list: { padding: space.lg, gap: space.md, maxWidth: 720, width: "100%", alignSelf: "center" },
  header: { gap: space.md },
  section: { marginTop: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  name: { flex: 1 },
  meta: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: space.xs },
  distance: { color: colors.primaryDark, fontSize: 13, fontWeight: "600" },
});
