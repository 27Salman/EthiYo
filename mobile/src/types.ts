// Mirrors the current Django group response. Keep the native app independent of Next.js.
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
