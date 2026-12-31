import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, StatusBar } from "react-native";
import * as SecureStore from "expo-secure-store";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { createClient, type Registration } from "./src/api";
import { Home } from "./src/Home";
import { Ride } from "./src/Ride";
import { ink, ui } from "./src/ui";

const origin = (process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://127.0.0.1:8000" : "")).replace(/\/+$/, "");
const devKey = __DEV__ ? process.env.EXPO_PUBLIC_DEV_KEY ?? "" : "";
const client = createClient(__DEV__ || origin.startsWith("https://") ? origin : "", devKey);
const storeKey = "ethiyo.mobile.ride.v1";
const server = origin + "|" + devKey;

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    async function restore() {
      try {
        const data = await SecureStore.getItemAsync(storeKey);
        const session = data && JSON.parse(data);
        setToken(session?.server === server && typeof session.token === "string" ? session.token : "");
      } catch {
        setToken("");
        setNotice("Could not restore the previous ride.");
      }
    }
    restore();
  }, []);
  async function start(input: Registration) {
    const session = await client.register(input);
    try {
      await SecureStore.setItemAsync(storeKey, JSON.stringify({ token: session.token, server }));
    } catch {
      Alert.alert("Secure storage unavailable", "Keep this app open to stay in the ride.");
    }
    setToken(session.token);
  }
  const exit = useCallback((text: string) => {
    setToken("");
    setNotice(text);
    SecureStore.deleteItemAsync(storeKey).catch(() => setNotice("Unable to clear the saved session."));
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={ui.screen}>
        {token === null ? <ActivityIndicator color={ink} /> : token
          ? <Ride client={client} token={token} exit={exit} />
          : <Home start={start} notice={notice} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
