import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowUpRight, KeyRound, Plus } from "lucide-react-native";
import { Scenery } from "./Scenery";
import { Action, Field, ink, lime, message, Notice, Sheet, ui } from "./ui";
import type { Point } from "./types";
import type { Registration } from "./api";
import { PinPicker } from "./Map";

type Props = { start: (data: Registration) => Promise<void>; notice: string };
export function Home({ start, notice }: Props) {
  const [mode, setMode] = useState<"create" | "join" | null>(null);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={[ui.row, { justifyContent: "flex-start" }]}>
        <Image source={require("../assets/icon.png")} style={{ width: 39, height: 39, borderRadius: 13 }} />
        <Text style={[ui.title, { fontSize: 27, letterSpacing: -1.4 }]}>EthiYo</Text>
      </View>
      <View style={styles.hero}>
        <Scenery />
        <View style={styles.badge}><ArrowUpRight size={14} color={lime} />
          <Text style={styles.badgeLabel}>GROUP RIDES</Text>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.headline}>Ride together.</Text>
        <Text style={styles.desc}>Share your position, find your crew and agree on the next stop.</Text>
      </View>
      <Notice text={notice} />
      <View style={{ gap: 10 }}>
        <Action label="Create a ride" icon={<Plus color={lime} size={21} />} onPress={() => setMode("create")} />
        <Action label="Join with a code" tone="light" icon={<KeyRound color={ink} size={19} />} onPress={() => setMode("join")} />
      </View>
      <Text style={[ui.note, { textAlign: "center" }]}>Sharing starts only when you turn it on.</Text>
      {mode && <Register joining={mode === "join"} start={start} close={() => setMode(null)} />}
    </ScrollView>
  );
}
function Register({ joining, start, close }: {
  joining: boolean; start: Props["start"]; close: () => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const rider = name.trim();
      await start(joining ? { name: rider, code } : {
        name: rider, title: title.trim(), target: target.trim(), ...point!,
      });
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return (
    <Sheet title={joining ? "Join a ride" : "New ride"} close={() => !busy && close()}>
      <Field label="Your name" placeholder="First name or nickname" value={name} onChangeText={setName} maxLength={30} />
      {joining ? (
        <Field label="Ride code" value={code} placeholder="8 characters" maxLength={8} autoCorrect={false}
          autoCapitalize="characters" onChangeText={v => setCode(v.replace(/\s/g, "").toUpperCase())} />
      ) : (
        <>
          <Field label="Ride name" value={title} onChangeText={setTitle} placeholder="Weekend ride" />
          <Field label="Checkpoint" value={target} onChangeText={setTarget} placeholder="Where are you meeting?" />
          <PinPicker point={point} select={setPoint} />
        </>
      )}
      <Text style={ui.note}>Anyone with the code can see the checkpoint and shared positions. Use the app while parked.</Text>
      <Notice text={error} />
      <Action label={joining ? "Join ride" : "Start ride"} onPress={submit} busy={busy}
        disabled={!name.trim() || (joining ? code.length !== 8 : !point || !target.trim() || !title.trim())} />
    </Sheet>
  );
}
const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: 23, gap: 19, maxWidth: 580, width: "100%", alignSelf: "center", justifyContent: "center" },
  hero: { minHeight: 232, maxHeight: 408, flexGrow: 1, aspectRatio: 1.18, width: "100%", borderRadius: 30, overflow: "hidden" },
  badge: { position: "absolute", top: 17, left: 16, flexDirection: "row", alignItems: "center", backgroundColor: ink, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 11, gap: 5 },
  badgeLabel: { color: "#fff", fontWeight: "800", fontSize: 10, letterSpacing: 1.3 },
  headline: { color: ink, fontSize: 41, letterSpacing: -2, fontWeight: "900" },
  desc: { color: "#48625B", fontSize: 17, lineHeight: 25, maxWidth: 370 },
});
