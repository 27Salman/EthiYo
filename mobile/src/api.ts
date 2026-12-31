import type { Group, Point } from "./types";

export type Fix = Point & { accuracy: number; captured: number };
export type Stop = Point & { name: string };
export type Registration = { name: string; code: string } | (Point & {
  name: string; title: string; target: string;
});
export class RideEnded extends Error {}
export class Unreachable extends Error {}

export function createClient(origin: string, devKey = "") {
  async function request<T>(
    route: string, token: string, method: string, body?: object,
  ): Promise<T> {
    if (!origin) throw new Error("Configure the ride server before starting.");
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 12000);
    try {
      const upload = body instanceof FormData;
      const response = await fetch(origin + "/api/" + route, {
        method,
        signal: abort.signal,
        headers: {
          Accept: "application/json",
          ...(devKey && { "X-EthiYo-Dev": devKey }),
          ...(token && { Authorization: "Bearer " + token }),
          ...(body && !upload && { "Content-Type": "application/json" }),
        },
        body: upload ? body : body && JSON.stringify(body),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 403 && route === "group" && data?.detail === "Ride ended or session unavailable.") {
        throw new RideEnded(data.detail);
      }
      if (!data) throw new Unreachable("Check the ride server address and connection.");
      if (!response.ok) {
        const issue = data.detail ?? Object.values(data).flat().find(v => typeof v === "string");
        throw new Error(issue || "Check the details and try again.");
      }
      return data;
    } catch (e) {
      if (e instanceof TypeError || abort.signal.aborted) {
        throw new Unreachable("Can't reach the ride server. Check your connection.");
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    register: (data: Registration) =>
      request<{ token: string }>("code" in data ? "join" : "start", "", "POST", data),
    ride(token: string) {
      const send = (route: string, method: string, data?: object) =>
        request(route, token, method, data);
      return {
        group: () => request<Group>("group", token, "GET"),
        fix: (data: Fix) => request<{ arrived: boolean }>("location", token, "POST", data),
        stop: () => send("location", "DELETE"),
        leave: () => send("leave", "POST"),
        photo: (body: FormData) => send("checkin", "POST", body),
        rest: (requested: boolean) => send("break", "PUT", { requested }),
        openPoll: (stops: Stop[]) => send("poll", "POST", { stops }),
        vote: (id: number, choice: number | "abstain") => send("poll/" + id, "PUT", { choice }),
        closePoll: (id: number) => send("poll/" + id, "POST"),
        clearPoll: (id: number) => send("poll/" + id, "DELETE"),
        propose: (stop: Stop) => send("meetup", "POST", stop),
        reply: (id: number, reachable: boolean) => send("meetup/" + id, "PUT", { reachable }),
        confirm: (id: number) => send("meetup/" + id, "POST"),
        clearMeetup: (id: number) => send("meetup/" + id, "DELETE"),
      };
    },
  };
}

export type RideApi = ReturnType<ReturnType<typeof createClient>["ride"]>;
