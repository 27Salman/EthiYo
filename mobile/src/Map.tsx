import { useRef, useState, useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Circle, Polyline } from "react-native-maps";
import { LocateFixed, Scan } from "lucide-react-native";
import * as Location from "expo-location";
import type { Group, Point } from "./types";
import { Action, distance, ink, message, Notice, ui } from "./ui";

const coords = (p: Point) => ({ latitude: p.lat, longitude: p.lng });

export async function position() {
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, captured: p.timestamp };
}
export async function permission() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error("Location is off. Allow it in settings or keep using the map without GPS.");
}

type MapProps = {
  group?: Group; lost?: boolean;
  point?: Point | null; select?: (p: Point) => void;
};

export function RideMap({ group, point, select, lost }: MapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const split = lost ? null : group?.separation;
  const checkpoint = group ? coords(group) : null;
  const meet = group?.meetup;
  const alternatives = group?.poll?.stops.slice(1) ?? [];
  const riders = (group?.riders ?? []).flatMap(r =>
    r.lat === null || r.lng === null ? [] : [{ ...r, coordinate: { latitude: r.lat, longitude: r.lng } }]);
  const gap = riders.filter(r => split?.closest.includes(r.id));
  const center = point ?? group ?? { lat: 10.06, lng: 76.32 };
  function fit() {
    if (!map.current || !checkpoint) return;
    const points = [checkpoint, ...riders.map(r => r.coordinate), ...alternatives.map(coords)];
    if (meet) points.push(coords(meet));
    if (points.length === 1) {
      map.current.animateToRegion({ ...checkpoint, latitudeDelta: 0.024, longitudeDelta: 0.024 });
    } else map.current.fitToCoordinates(points, {
      edgePadding: { top: 56, right: 50, bottom: 48, left: 50 }, animated: false,
    });
  }
  // Reframe on plan changes. Preserve the rider's pan/zoom during normal polls.
  useEffect(() => {
    if (ready && !point) fit();
  }, [ready, group?.poll?.id, meet?.id, riders.length, !!split]);
  useEffect(() => {
    if (ready && point) map.current?.animateCamera({ center: coords(point) });
  }, [ready, point?.lat, point?.lng]);
  return (
    <View style={styles.map}>
      <MapView ref={map} style={StyleSheet.absoluteFill} onMapReady={() => setReady(true)}
        initialRegion={{ ...coords(center), latitudeDelta: 0.024, longitudeDelta: 0.024 }}
        onPress={select ? ({ nativeEvent: { coordinate: p } }) => select({ lat: p.latitude, lng: p.longitude }) : undefined}
        toolbarEnabled={false} showsUserLocation={false} rotateEnabled={false}>
        {checkpoint && <Circle center={checkpoint} radius={100} strokeWidth={2} strokeColor="#DF632D" fillColor="#DF632D24" />}
        {checkpoint && <Marker coordinate={checkpoint} title={group!.target} description="Checkpoint" pinColor="#E26232" />}
        {gap.length === 2 && <Polyline coordinates={gap.map(r => r.coordinate)} strokeWidth={3}
          strokeColor="#CB5029" lineDashPattern={[8, 7]} />}
        {riders.map(r => (
          <Marker key={r.id} coordinate={r.coordinate} title={r.name}
            description={lost || (r.age ?? 21) > 20 ? "Last known position" : distance(r.distance) + " from checkpoint"}
            pinColor={r.id === group?.me ? "#0B766A" : "#3766C6"}
            opacity={lost || (r.age ?? 21) > 20 ? 0.45 : 1} />
        ))}
        {alternatives.map((p, i) => (
          <Marker key={i} coordinate={coords(p)} title={p.name} description={"Stop " + (i + 1)} pinColor="#6751B9" />
        ))}
        {meet && <Marker coordinate={coords(meet)} title={meet.name}
          description={meet.confirmed ? "Confirmed meetup" : "Proposed meetup"} pinColor="#0C5147" />}
        {point && <Marker coordinate={coords(point)} title="Selected stop" pinColor="#103A34" />}
      </MapView>
      {group && <Pressable accessibilityRole="button" accessibilityLabel="Show whole ride"
        onPress={fit} style={[ui.square, styles.fit]}><Scan color={ink} size={21} /></Pressable>}
    </View>
  );
}

export function PinPicker({ group, point, select }: MapProps & { select: (p: Point) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function locate() {
    setBusy(true);
    setError("");
    try {
      await permission();
      const { lat, lng } = await position();
      select({ lat, lng });
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 9 }}>
      <RideMap group={group} point={point} select={select} />
      <Text style={ui.note}>{point ? point.lat.toFixed(5) + ", " + point.lng.toFixed(5) : "Tap a public place on the map to set a pin."}</Text>
      <Action label="Use my GPS for the pin" icon={<LocateFixed size={18} color={ink} />}
        tone="light" busy={busy} onPress={locate} />
      <Notice text={error} />
    </View>
  );
}
const styles = StyleSheet.create({
  map: { height: 266, borderRadius: 23, overflow: "hidden", backgroundColor: "#DBE8DD" },
  fit: { position: "absolute", top: 12, right: 12, backgroundColor: "#fff" },
});
