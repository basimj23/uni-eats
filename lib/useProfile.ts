import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type DietProfile = {
  diet_tags: string[];
  allergens: string[];
  daily_calorie_target: number | null;
  daily_protein_target: number | null;
};

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles").select("diet_tags, allergens, daily_calorie_target, daily_protein_target").eq("id", user.id).single();
      if (error) throw error;
      return data as DietProfile;
    },
  });
}
