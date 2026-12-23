import React, { ReactNode } from "react";
import {
  Pressable,
  Text,
  View,
  StyleSheet,
  TextStyle,
  ViewStyle,
  StyleProp,
  ActivityIndicator,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { Platform, platforms } from "./model";
export const colors = {
  bg: "#f7f8fc",
  card: "#ffffff",
  ink: "#252c43",
  muted: "#858b9d",
  purple: "#7560da",
  purpleLight: "#f0ecfc",
  border: "#ebedf4",
  green: "#389d83",
};
export type IconName = React.ComponentProps<typeof Feather>["name"];
export function Icon({
  name,
  size = 19,
  color = colors.muted,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Feather name={name} size={size} color={color} />;
}
export function Txt({
  children,
  style,
  lines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  lines?: number;
}) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const family =
    weight === "700" || weight === "bold"
      ? "DMSans_700Bold"
      : weight === "600"
        ? "DMSans_600SemiBold"
        : weight === "500"
          ? "DMSans_500Medium"
          : "DMSans_400Regular";
  return (
    <Text
      numberOfLines={lines}
      style={[s.text, style, { fontFamily: family, fontWeight: "normal" }]}
    >
      {children}
    </Text>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Button({
  label,
  onPress,
  icon,
  variant = "primary",
  small,
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  small?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const ink =
    variant === "primary"
      ? "#fff"
      : variant === "danger"
        ? "#c14a65"
        : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        small && { paddingVertical: 9, paddingHorizontal: 13, minHeight: 36 },
        variant === "primary"
          ? { backgroundColor: colors.purple }
          : variant === "secondary"
            ? {
                backgroundColor: "#fff",
                borderWidth: 1,
                borderColor: colors.border,
              }
            : variant === "danger"
              ? { backgroundColor: "#fff0f3" }
              : { backgroundColor: "transparent" },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        icon && <Icon name={icon} size={small ? 15 : 17} color={ink} />
      )}
      <Txt style={{ color: ink, fontSize: small ? 12 : 13, fontWeight: "600" }}>
        {label}
      </Txt>
    </Pressable>
  );
}
export function Pill({
  children,
  color = colors.purple,
  bg = colors.purpleLight,
}: {
  children: ReactNode;
  color?: string;
  bg?: string;
}) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Txt style={{ color, fontSize: 10, fontWeight: "600" }}>{children}</Txt>
    </View>
  );
}
export function PlatformBadge({
  platform,
  label = true,
}: {
  platform: Platform;
  label?: boolean;
}) {
  const p = platforms[platform];
  return (
    <View
      style={[s.pill, { backgroundColor: p.bg, flexDirection: "row", gap: 5 }]}
    >
      <Icon
        name={platform === "instagram" ? "instagram" : "music"}
        size={12}
        color={p.color}
      />
      {label && (
        <Txt style={{ fontSize: 10, color: p.color, fontWeight: "600" }}>
          {p.name}
        </Txt>
      )}
    </View>
  );
}
export function SectionHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={s.sectionHead}>
      <View style={{ flex: 1 }}>
        <Txt style={s.sectionTitle}>{title}</Txt>
        {subtitle && (
          <Txt
            style={{
              color: colors.muted,
              fontSize: 11,
              marginTop: 5,
              lineHeight: 17,
            }}
          >
            {subtitle}
          </Txt>
        )}
      </View>
      {action}
    </View>
  );
}
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ alignItems: "center", padding: 36, gap: 13 }}>
      <View
        style={{
          backgroundColor: colors.purpleLight,
          borderRadius: 16,
          padding: 16,
        }}
      >
        <Icon name="inbox" color={colors.purple} size={27} />
      </View>
      <Txt style={{ fontWeight: "700", fontSize: 16, textAlign: "center" }}>
        {title}
      </Txt>
      <Txt
        style={{
          color: colors.muted,
          fontSize: 12,
          lineHeight: 20,
          textAlign: "center",
          maxWidth: 360,
        }}
      >
        {text}
      </Txt>
      {action}
    </View>
  );
}
export const s = StyleSheet.create({
  text: { color: colors.ink, fontSize: 13, fontFamily: "DMSans_400Regular" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 23,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 9,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 43,
  },
  pill: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 20,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", letterSpacing: -0.3 },
  row: { flexDirection: "row", alignItems: "center" },
  field: {
    borderWidth: 1,
    borderColor: "#e3e6ef",
    borderRadius: 9,
    padding: 12,
    fontSize: 13,
    color: colors.ink,
    backgroundColor: "#fff",
    fontFamily: "DMSans_400Regular",
  },
});
