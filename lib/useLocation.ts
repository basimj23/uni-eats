import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { distanceKm, type Coords } from "../utils/distance";

// Faculty of Engineering and Information Technology, Boszorkány út 2, Pécs
export const CAMPUS: Coords = { latitude: 46.080565, longitude: 18.211856 };

type Where = { coords: Coords; source: "device" | "campus" };

// Uses your device location. If it is refused, fails, or you are nowhere near Pécs
// (a demo from another city), distances are measured from the faculty instead.
export function useLocation(): Where {
  const [where, setWhere] = useState<Where>({ coords: CAMPUS, source: "campus" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const here = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        if (!cancelled && distanceKm(here, CAMPUS) < 30) setWhere({ coords: here, source: "device" });
      } catch {
        // keep the campus fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return where;
}
