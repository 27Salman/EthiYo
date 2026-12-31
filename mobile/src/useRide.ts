import { AppState } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { RideEnded, type RideApi } from "./api";
import type { Group } from "./types";
import { permission, position } from "./Map";
import { message } from "./ui";

export function useRide(api: RideApi, exit: (notice: string) => void) {
  const [group, setGroup] = useState<Group>();
  const [active, setActive] = useState(AppState.currentState === "active");
  const [lost, setLost] = useState(false);
  const [error, setError] = useState("");
  const [gps, setGps] = useState("");
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [revision, setRevision] = useState(0);
  const pending = useRef<Promise<unknown> | null>(null);
  const enabled = useRef(false);
  const locked = useRef(false);
  const refresh = useCallback(() => setRevision(n => n + 1), []);

  useEffect(() => {
    const listener = AppState.addEventListener("change", next => {
      setActive(next === "active");
      if (next !== "active") setLost(true);
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    if (!active) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const data = await api.group();
        if (dead) return;
        setGroup(data);
        setLost(false);
      } catch (e) {
        if (dead) return;
        if (e instanceof RideEnded) {
          exit("Ride ended or session expired.");
          return;
        }
        setLost(true);
      }
      if (!dead) timer = setTimeout(poll, 3000);
    }
    poll();
    return () => { dead = true; clearTimeout(timer); };
  }, [api, exit, active, revision]);

  useEffect(() => {
    if (!sharing || !active) return;
    let dead = false;
    let reading = false;
    async function update() {
      if (dead || reading || pending.current || !enabled.current || AppState.currentState !== "active") return;
      reading = true;
      try {
        const fix = await position();
        if (dead || !enabled.current || AppState.currentState !== "active") return;
        if (!fix.accuracy || fix.accuracy < 0) throw new Error("Waiting for GPS accuracy.");
        // Do not start a second upload if the user backgrounds and reopens mid-request.
        pending.current = api.fix({ ...fix, accuracy: fix.accuracy });
        try { await pending.current; }
        finally { pending.current = null; }
        if (!dead) setGps("Accuracy ±" + Math.ceil(fix.accuracy) + " m · Keep EthiYo open.");
      } catch (e) {
        if (!dead) setGps(message(e));
      } finally {
        reading = false;
      }
    }
    update();
    const timer = setInterval(update, 5000);
    return () => { dead = true; clearInterval(timer); };
  }, [api, sharing, active]);

  // A delayed in-flight fix must finish before removing the last shared position.
  useEffect(() => {
    if (!removing || !active) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout>;
    async function remove() {
      try {
        await pending.current?.catch(() => {});
        if (dead) return;
        await api.stop();
        if (dead) return;
        setRemoving(false);
        setGps("Position removed.");
        refresh();
      } catch {
        if (dead) return;
        setGps("Sharing paused. Last position may remain. Retrying while this app is open.");
        timer = setTimeout(remove, 5000);
      }
    }
    remove();
    return () => { dead = true; clearTimeout(timer); };
  }, [api, removing, active, refresh]);

  async function run(action: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      refresh();
    } catch (e) { setError(message(e)); }
    finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function toggleSharing() {
    if (sharing) {
      enabled.current = false;
      setSharing(false);
      setGps("Removing your last position…");
      setRemoving(true);
    } else if (!removing) {
      run(async () => {
        await permission();
        enabled.current = true;
        setGps("Finding your position…");
        setSharing(true);
      });
    }
  }
  return { group, lost, busy, error, sharing, gps, removing, toggleSharing,
    refresh, run, clearError: () => setError("") };
}
export type RideState = ReturnType<typeof useRide>;
