import type { ReactNode } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";

export const ink = "#103A34", lime = "#C2F776", paper = "#F5F7F2", muted = "#516963";
type ActionProps = {
  label: string; onPress: () => void; icon?: ReactNode; disabled?: boolean;
  tone?: "primary" | "light" | "danger" | "lime"; busy?: boolean; selected?: boolean;
};
export function Action({ label, onPress, icon, disabled, tone = "primary", busy, selected }: ActionProps) {
  const color = tone === "primary" ? "#fff" : tone === "danger" ? "#A43122" : ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, selected, busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [
        ui.button, ui[tone], selected && ui.selected,
        { opacity: disabled || busy ? 0.5 : pressed ? 0.72 : 1 },
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : icon}
      <Text style={{ color, textAlign: "center", fontWeight: "700", flexShrink: 1, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput accessibilityLabel={label} autoCapitalize="words" maxLength={60}
        style={ui.input} placeholderTextColor="#738781" {...props} />
    </View>
  );
}
export function Notice({ text }: { text: string }) {
  return text ? <Text accessibilityRole="alert" style={ui.notice}>{text}</Text> : null;
}
export function Sheet({ title, close, children }: {
  title: string; close: () => void; children: ReactNode;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={ui.screen}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[ui.row, { paddingHorizontal: 22, paddingVertical: 12 }]}>
            <Text style={ui.title}>{title}</Text>
            <Pressable onPress={close} accessibilityLabel="Close" accessibilityRole="button" style={ui.square}>
              <X color={ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function distance(m: number | null) {
  if (m === null) return "No recent fix";
  return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1) + " km";
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { padding: 20, gap: 16, paddingBottom: 32 },
  title: { fontSize: 25, fontWeight: "800", letterSpacing: -0.8, color: ink, flexShrink: 1 },
  heading: { fontSize: 19, lineHeight: 25, fontWeight: "800", color: ink, flexShrink: 1 },
  label: { fontSize: 14, fontWeight: "700", color: ink, flexShrink: 1 },
  text: { fontSize: 14, lineHeight: 21, color: muted, flexShrink: 1 },
  note: { fontSize: 12, lineHeight: 18, color: muted, flexShrink: 1 },
  eyebrow: { color: "#267262", fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", fontWeight: "800" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  card: { padding: 17, borderRadius: 22, backgroundColor: "#fff", borderColor: "#DFE8E1", borderWidth: 1, gap: 12 },
  input: { borderWidth: 1, borderColor: "#C9D7CF", color: ink, backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 15, paddingVertical: 12, minHeight: 52, fontSize: 16 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 50, paddingHorizontal: 13, paddingVertical: 12, borderRadius: 15, gap: 9, borderWidth: 1, borderColor: "transparent" },
  primary: { backgroundColor: ink },
  lime: { backgroundColor: lime },
  light: { backgroundColor: "#fff", borderColor: "#CFDDD5" },
  selected: { backgroundColor: "#DBF5DF", borderColor: "#19826D" },
  danger: { backgroundColor: "#FFEEE7" },
  square: { width: 46, height: 46, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: "#E5ECE6" },
  notice: { backgroundColor: "#FFF1DA", color: "#84390E", padding: 14, borderRadius: 14, lineHeight: 20 },
});
