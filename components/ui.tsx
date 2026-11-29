import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, radius, shadow, space } from "../constants/theme";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, { box: ViewStyle; color: string }> = {
  primary: { box: { backgroundColor: colors.primary }, color: "#fff" },
  secondary: { box: { backgroundColor: colors.primarySoft }, color: colors.primaryDark },
  danger: { box: { backgroundColor: colors.dangerSoft }, color: colors.danger },
  ghost: { box: { backgroundColor: "transparent" }, color: colors.primaryDark },
};

export function Button({ title, onPress, disabled, variant = "primary", compact, style }: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: Variant;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        v.box,
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.45 },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: v.color }]}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.field, props.style]} />;
}

export function Pill({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  awaiting_group: { label: "Waiting for the others to pay", bg: colors.warnSoft, fg: colors.warn },
  placed: { label: "Order placed", bg: colors.primarySoft, fg: colors.primaryDark },
  preparing: { label: "Being prepared", bg: colors.warnSoft, fg: colors.warn },
  ready: { label: "Ready, come and collect!", bg: colors.primary, fg: "#fff" },
  collected: { label: "Collected", bg: colors.border, fg: colors.muted },
  delivered: { label: "Delivered", bg: colors.border, fg: colors.muted },
  cancelled: { label: "Cancelled", bg: colors.dangerSoft, fg: colors.danger },
};

export function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, bg: colors.border, fg: colors.muted };
  return <Pill label={s.label} bg={s.bg} fg={s.fg} />;
}

export const text = StyleSheet.create({
  title: { fontSize: 26, fontWeight: "800", color: colors.text },
  heading: { fontSize: 18, fontWeight: "700", color: colors.text },
  body: { fontSize: 15, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  label: { fontSize: 13, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 },
});

const styles = StyleSheet.create({
  button: { paddingVertical: 14, paddingHorizontal: space.xl, borderRadius: radius.sm, alignItems: "center" },
  buttonCompact: { paddingVertical: 9, paddingHorizontal: space.lg },
  buttonText: { fontSize: 15, fontWeight: "700" },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.xs,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.text },
  chipTextOn: { color: "#fff", fontWeight: "600" },
  field: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 12,
    paddingHorizontal: space.md,
    fontSize: 15,
    color: colors.text,
  },
  pill: { alignSelf: "flex-start", borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10 },
  pillText: { fontSize: 12, fontWeight: "700" },
});
