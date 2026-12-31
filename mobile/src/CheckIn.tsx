import { useEffect, useState } from "react";
import { Image, Text } from "react-native";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import type { RideApi } from "./api";
import { Action, message, Notice, Sheet, ui } from "./ui";

function discard(uri?: string) {
  if (uri && uri.startsWith(Paths.cache.uri)) {
    try { new File(uri).delete(); } catch { /* The OS may have evicted the cache file. */ }
  }
}
export function CheckIn({ api, close, done, ready }: {
  api: RideApi; close: () => void; done: () => void; ready: boolean;
}) {
  const [photo, setPhoto] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => discard(photo), [photo]);
  async function capture() {
    setError("");
    setBusy(true);
    try {
      const permission = await Picker.requestCameraPermissionsAsync();
      if (!permission.granted) throw new Error("Allow camera access to check in.");
      const result = await Picker.launchCameraAsync({ mediaTypes: ["images"], exif: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      try {
        const context = ImageManipulator.manipulate(asset.uri);
        if (Math.max(asset.width, asset.height) > 1280) {
          context.resize(asset.width > asset.height ? { width: 1280 } : { height: 1280 });
        }
        const image = await context.renderAsync();
        const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
        if (new File(saved.uri).size > 2_000_000) {
          discard(saved.uri);
          throw new Error("Photo too large. Please retake it.");
        }
        setPhoto(saved.uri);
      } finally { discard(asset.uri); }
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!photo || !ready) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.append("photo", { uri: photo, name: "checkin.jpg", type: "image/jpeg" } as unknown as Blob);
      await api.photo(data);
      done();
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return (
    <Sheet title="Photo check-in" close={() => !busy && close()}>
      <Text style={ui.text}>Take a checkpoint photo while parked. The server checks the image and discards it.</Text>
      {photo && <Image source={{ uri: photo }} style={{ height: 320, borderRadius: 20 }} accessibilityLabel="Photo preview" />}
      <Action label={photo ? "Retake photo" : "Take photo"} onPress={capture} disabled={busy} tone={photo ? "light" : "primary"} />
      {!ready && <Notice text="Waiting for a fresh arrival at the checkpoint." />}
      <Notice text={error} />
      {photo && <Action label="Submit check-in" onPress={submit} disabled={busy || !ready} />}
    </Sheet>
  );
}
