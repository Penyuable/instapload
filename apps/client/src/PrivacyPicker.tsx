import React, { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Button, Card, colors, Icon, Txt, s } from "./ui";
const labels: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Semua orang",
  MUTUAL_FOLLOW_FRIENDS: "Teman saling mengikuti",
  FOLLOWER_OF_CREATOR: "Pengikut",
  SELF_ONLY: "Hanya saya",
};

export function PrivacyPicker({
  value,
  options,
  onChange,
  disabled,
  branded,
}: {
  value: string | null;
  options: string[];
  onChange: (value: string) => void;
  disabled: boolean;
  branded: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel="Privasi TikTok"
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[s.field, s.row, { gap: 10, justifyContent: "space-between" }]}
      >
        <Txt style={{ fontSize: 12, color: value ? colors.ink : colors.muted }}>
          {value ? labels[value] || value : "Pilih privasi TikTok"}
        </Txt>
        <Icon name="chevron-down" size={16} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            padding: 20,
            backgroundColor: "#18251e66",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Card style={{ width: "100%", maxWidth: 390, gap: 10 }}>
            <Txt style={{ fontSize: 17, fontWeight: "700", marginBottom: 8 }}>
              Privasi TikTok
            </Txt>
            {options.map((option) => (
              <Button
                key={option}
                label={labels[option] || option}
                variant={value === option ? "primary" : "secondary"}
                disabled={branded && option === "SELF_ONLY"}
                onPress={() => {
                  onChange(option);
                  setOpen(false);
                }}
              />
            ))}
            {branded && (
              <Txt
                style={{ fontSize: 11, lineHeight: 19, color: colors.muted }}
              >
                Branded content tidak dapat dipublikasikan privat.
              </Txt>
            )}
            <Button
              small
              label="Batal"
              variant="ghost"
              onPress={() => setOpen(false)}
            />
          </Card>
        </View>
      </Modal>
    </>
  );
}
