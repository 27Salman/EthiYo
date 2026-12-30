export type Point = { lat: number; lng: number };
export type StopPoll = {
  id: number;
  stops: (Point & { name: string })[];
  closed: boolean;
  counts: number[];
  total: number;
  pending: number;
  abstained: number;
  tied: boolean;
  winner: number | null;
  mine: number | "abstain" | null;
};
export type Comparison = {
  checkpoint: number;
  meetup: number;
  count: number;
  result: "checkpoint" | "meetup" | "incomplete" | "uncertain";
};
export type Meetup = Point & {
  id: number;
  name: string;
  distance: number | null;
} & (
  | { confirmed: true }
  | {
      confirmed: false;
      yes: number;
      no: number;
      reply: boolean | null;
      comparison: Comparison | null;
    }
);
export type Rider = {
  id: number;
  name: string;
  arrived: boolean;
  points: number;
  lat: number | null;
  lng: number | null;
  distance: number | null;
  accuracy: number | null;
  age: number | null;
};
export type Group = Point & {
  title: string;
  target: string;
  code: string | null;
  me: number;
  host: boolean;
  riders: Rider[];
  meetup: Meetup | null;
  poll: StopPoll | null;
  breaks: { count: number; mine: boolean };
  separation: {
    groups: number[][];
    closest: [number, number];
    distance: number;
  } | null;
};
export const colors = ["#2365ed", "#0b776c", "#8054bd", "#bf571c", "#59656c"];
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
export const dist = (d: number | null) =>
  d === null
    ? "—"
    : d >= 1000
      ? (d / 1000).toFixed(1) + " km"
      : Math.round(d) + " m";
export function sample(step: number): Group {
  return {
    title: "Valparai ride",
    target: "Aliyar Dam",
    code: null,
    me: 1,
    host: false,
    meetup: null,
    poll: null,
    breaks: { count: 0, mine: false },
    separation: null,
    lat: 10.486,
    lng: 76.97,
    riders: ["Salman", "Arjun", "Maya", "Fahad", "Joel"].map((name, i) => ({
      id: i + 1,
      name,
      distance: [step ? 12 : 1800, 20, 740, 3200, 4700][i],
      age: i === 4 ? 180 : 1,
      accuracy: 10,
      lat: null,
      lng: null,
      arrived: i === 1 || (!i && step > 0),
      points: !i && step === 2 ? 25 : 0,
    })),
  };
}
export async function api(
  url: string,
  token = "",
  body?: object,
  method = body ? "POST" : "GET",
) {
  const file = body instanceof FormData;
  const res = await fetch("/api/" + url, {
    method,
    cache: "no-store",
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body && !file ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 403 && url === "group")
    throw Error("Ride ended or session unavailable.");
  const data = await res
    .json()
    .catch(() => ({ detail: "Server unavailable. Retry shortly." }));
  if (!res.ok)
    throw Error(data.detail || Object.values(data)[0] || "Please try again.");
  return data;
}
export const gpsOptions = {
  enableHighAccuracy: true,
  timeout: 12000,
  maximumAge: 0,
};
export function getPoint(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation)
      return reject(Error("GPS requires localhost or HTTPS."));
    navigator.geolocation.getCurrentPosition(
      resolve,
      () =>
        reject(
          Error("Location unavailable. Allow location access and try again."),
        ),
      gpsOptions,
    );
  });
}
