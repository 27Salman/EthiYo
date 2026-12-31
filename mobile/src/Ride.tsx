import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Camera, Flag, LocateFixed, Map as MapIcon, Share2, Users, Vote } from "lucide-react-native";
import type { Group, Rider } from "./types";
import type { createClient } from "./api";
import { RideMap } from "./Map";
import { CheckIn } from "./CheckIn";
import { useRide } from "./useRide";
import { Stops } from "./Stops";
import { Action, distance, ink, lime, message, muted, Notice, ui } from "./ui";

const tabs = [
  { label: "Ride", Icon: MapIcon },
  { label: "Crew", Icon: Users },
  { label: "Stops", Icon: Vote },
] as const;

function status(rider: Rider, lost: boolean) {
  if (rider.age === null) return "No position";
  if (lost) return "Last known position";
  if (rider.age > 20) return "Last seen " + Math.floor(rider.age) + "s ago";
  if ((rider.accuracy ?? Infinity) > 50) return "Weak GPS";
  return (rider.arrived ? "Arrived" : distance(rider.distance) + " away") +
    " · " + Math.floor(rider.age) + "s ago · ±" + Math.ceil(rider.accuracy!) + " m";
}

function Crew({ group, lost, leave, busy }: { group: Group; lost: boolean; leave: () => void; busy: boolean }) {
  return (
    <>
      {group.code && <Action label={"Share code  " + group.code} icon={<Share2 size={19} color={lime} />}
        onPress={() => Share.share({ message: "Join my EthiYo ride with code " + group.code })
          .catch(e => Alert.alert("Sharing failed", message(e)))} />}
      <View style={ui.card}>
        <Text style={ui.eyebrow}>{group.riders.length} riders · {group.target}</Text>
        {group.riders.map((r, i) => {
          const cluster = group.separation?.groups.findIndex(ids => ids.includes(r.id)) ?? -1;
          return (
            <View key={r.id} style={ui.row}>
              <View style={[styles.avatar, { backgroundColor: ["#287467","#564E93","#AC502E","#335E83","#475950"][i % 5] }]}>
                <Text style={styles.initial}>{r.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ui.label}>{r.name}{r.id === group.me ? " (you)" : ""}</Text>
                <Text style={ui.note}>{r.points ? "Checked in · " : ""}{status(r, lost)}</Text>
              </View>
              {!lost && cluster >= 0 && <Text style={ui.note}>Group {cluster + 1}</Text>}
            </View>
          );
        })}
      </View>
      <Text style={ui.note}>Anyone holding the code can see names and shared locations. Share it privately.</Text>
      <Action label={group.host ? "End ride" : "Leave ride"} tone="danger" onPress={leave} disabled={busy || lost} />
    </>
  );
}

type Props = { client: ReturnType<typeof createClient>; token: string; exit: (notice: string) => void };
export function Ride({ client, token, exit }: Props) {
  const api = useMemo(() => client.ride(token), [client, token]);
  const state = useRide(api, exit);
  const { group, lost, sharing, busy, removing } = state;
  const [tab, setTab] = useState<string>("Ride");
  const [camera, setCamera] = useState(false);
  if (!group) return (
    <View style={[ui.content, { flex: 1, justifyContent: "center" }]}>
      {lost ? (
        <>
          <Text style={ui.title}>Ride server unavailable</Text>
          <Text style={ui.text}>Reconnect to your ride network. Forgetting the session only removes it from this phone. Shared data may still be on the server.</Text>
          <Action label="Retry" onPress={state.refresh} />
          <Action label="Forget this session" tone="light" onPress={() => Alert.alert("Forget this session?",
            "You may lose host access. This cannot end the ride.", [
              { text: "Cancel", style: "cancel" }, { text: "Forget", onPress: () => exit("Session removed from this phone.") },
            ])} />
        </>
      ) : <ActivityIndicator color={ink} />}
    </View>
  );
  const me = group.riders.find(r => r.id === group.me)!;
  const split = !lost && group.separation;
  const check = !lost && sharing && me.arrived && (me.age ?? Infinity) <= 20 && !me.points;
  const plan = group.meetup;
  const leave = () => Alert.alert(group.host ? "End this ride for everyone?" : "Leave this ride?",
    group.host ? "This deletes the ride, all positions, polls and points." : "This deletes your position, replies and points.", [
      { text: "Cancel", style: "cancel" }, {
        text: group.host ? "End for everyone" : "Leave", style: "destructive",
        onPress: () => state.run(async () => {
          await api.leave();
          exit(group.host ? "Ride ended." : "You left the ride.");
        }),
      },
    ]);
  return (
    <>
      <View style={[ui.row, styles.header]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.eyebrow}>{lost ? "Connection lost" : "Group ride"} · {group.riders.length} riders</Text>
          <Text style={ui.title} numberOfLines={2}>{group.title}</Text>
        </View>
        {group.code && <Pressable accessibilityRole="button" accessibilityLabel="View ride code"
          onPress={() => setTab("Crew")} style={styles.code}><Text style={ui.label}>{group.code}</Text></Pressable>}
      </View>
      <ScrollView key={tab} contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        {lost && <Notice text="Reconnecting. Positions and plans may be outdated." />}
        <Notice text={state.error} />
        {group.breaks.count > 0 && <Notice text={group.breaks.count === 1 ? "1 rider needs a break" : group.breaks.count + " riders need a break"} />}
        {split && <Notice text={"Riders separated · " + split.closest.map(id => group.riders.find(r => r.id === id)?.name).join(" and ") +
          " are " + distance(split.distance) + " apart. " + split.groups.flat().length + " reliable positions."} />}
        {tab === "Ride" ? (
          <>
            <RideMap group={group} lost={lost} />
            {plan && <Action tone="light" label={(lost ? "Last plan" : plan.confirmed ? "Meet at" : "Proposed") + " · " + plan.name}
              onPress={() => setTab("Stops")} />}
            <View style={[ui.card, { backgroundColor: ink, borderWidth: 0 }]}>
              <View style={[ui.row, { justifyContent: "flex-start" }]}>
                <Flag color={lime} size={16} /><Text style={[ui.eyebrow, { color: lime }]}>Checkpoint</Text>
              </View>
              <Text style={[ui.title, { color: "#fff" }]}>{group.target}</Text>
              <Text style={[ui.text, { color: "#DFEDE4" }]}>{status(me, lost)}{me.points ? " · +" + me.points + " pts" : ""}</Text>
              {check && <Action tone="lime" label="Photo check-in" icon={<Camera color={ink} size={19} />}
                disabled={busy} onPress={() => setCamera(true)} />}
              <Action tone={sharing ? "light" : "lime"} label={removing ? "Removing position…" : sharing ? "Stop sharing" : "Share my location"}
                icon={<LocateFixed size={19} color={ink} />} disabled={removing || (!sharing && (lost || busy))}
                onPress={state.toggleSharing} />
              <Text style={[ui.note, { color: "#D1E8DD" }]}>{state.gps || "GPS is off. Share your position with the crew while this app is open."}</Text>
              {!sharing && !removing && me.lat !== null && <Action label="Remove last position" tone="light"
                disabled={busy || lost} onPress={() => state.run(api.stop)} />}
            </View>
            <Text style={ui.note}>Orange flag · Checkpoint. Purple pins · Stop choices. Distances are straight-line. Stay within 100 m for 15 seconds with good GPS to check in. Only interact while parked.</Text>
          </>
        ) : tab === "Crew" ? (
          <Crew group={group} lost={lost} busy={busy} leave={leave} />
        ) : (
          <Stops group={group} api={api} state={state} />
        )}
      </ScrollView>
      <View style={styles.nav}>
        {tabs.map(({ label, Icon }) => (
          <Pressable key={label} accessibilityRole="tab" accessibilityLabel={label}
            accessibilityState={{ selected: label === tab }} style={[styles.tab, label === tab && { backgroundColor: "#DDF2D6" }]}
            onPress={() => { state.clearError(); setTab(label); }}>
            <Icon color={label === tab ? ink : muted} size={20} />
            <Text style={ui.label}>{label}</Text>
            {label === "Stops" && (group.poll || plan || group.breaks.count > 0) && <View style={styles.dot} />}
          </Pressable>
        ))}
      </View>
      {camera && <CheckIn api={api} ready={!!check} close={() => setCamera(false)}
        done={() => { setCamera(false); state.refresh(); }} />}
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
  code: { padding: 12, backgroundColor: "#E0ECE2", borderRadius: 13 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  initial: { color: "#fff", fontWeight: "800" },
  nav: { backgroundColor: "white", padding: 10, flexDirection: "row", borderTopWidth: 1, borderColor: "#E1E8E1" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 16, paddingVertical: 9 },
  dot: { backgroundColor: "#F08341", width: 8, height: 8, borderRadius: 5, top: 10, right: "29%", position: "absolute" },
});
