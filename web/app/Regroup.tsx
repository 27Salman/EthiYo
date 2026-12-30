"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Check, MapPin, X } from "lucide-react";
import { api, Comparison, dist, Group, Meetup, Point } from "./data";

const Map = dynamic(() => import("./Map"), { ssr: false });

type Props = {
  group: Group;
  token: string;
  lost: boolean;
  refresh: () => void;
};

export function StopPicker({ group, token, lost, refresh }: Props) {
  const [point, setPoint] = useState<Point | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const split = group.separation;
  const included = split?.groups.flat() ?? [];
  const available = !lost && split && !group.meetup;
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (!point || !available || saving) return;
        const name = new FormData(event.currentTarget).get("name");
        setSaving(true);
        setError("");
        try {
          await api("meetup", token, { name, ...point });
          refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <p>
        While parked, tap a known public stop with room to pull over. Everyone
        will see the pin and can check whether they can reach it.
      </p>
      <div className="picker stop-picker">
        <Map
          target={group}
          riders={group.riders.filter((r) => included.includes(r.id))}
          gap={split?.closest}
          meetup={point}
          select={({ lat, lng }) => setPoint({ lat, lng })}
        />
      </div>
      <small>
        {point ? point.lat.toFixed(5) + ", " + point.lng.toFixed(5) : "Tap to place the M pin"}
        {" · "}The flag stays at {group.target}.
      </small>
      <label>
        Stop name
        <input name="name" required maxLength={60} placeholder="Public parking entrance" />
      </label>
      <button className="primary wide" disabled={!available || !point || saving}>
        <MapPin /> {saving ? "Sharing…" : "Share proposed stop"}
      </button>
      {!available && <p role="status">The ride changed. Close this window and check the group.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Distances({ comparison, total }: { comparison: Comparison; total: number }) {
  const { checkpoint, meetup, result, count } = comparison;
  const maximum = Math.max(checkpoint, meetup);
  return (
    <div className="compare">
      <div className="over">Longest straight-line distance</div>
      {(["checkpoint", "meetup"] as const).map((key) => (
        <div className="measure" key={key} data-shorter={key === result}>
          <span>{key === "checkpoint" ? "Checkpoint" : "Proposed stop"}</span>
          <div><i style={{ width: (100 * comparison[key]) / maximum + "%" }} /></div>
          <b>{dist(comparison[key])}</b>
        </div>
      ))}
      <small>
        {{
          meetup: "The proposed stop reduces the maximum by " + dist(checkpoint - meetup) + ".",
          checkpoint: "The checkpoint keeps the maximum shorter.",
          incomplete: "Only " + count + " of " + total + " positions are reliable. No recommendation.",
          uncertain: "Too close to call given GPS accuracy.",
        }[result]}
        {" "}Check road access and range.
      </small>
    </div>
  );
}

export function Regroup({
  group, token, lost, refresh, stop,
}: Props & { stop: Meetup }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [clearing, setClearing] = useState(false);
  const disabled = lost || saving;
  const total = group.riders.length;
  const pending = stop.confirmed ? 0 : total - stop.yes - stop.no;
  async function send(method: "PUT" | "POST" | "DELETE", reachable?: boolean) {
    setSaving(true);
    setError("");
    try {
      const body = reachable === undefined ? undefined : { reachable };
      await api("meetup/" + stop.id, token, body, method);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="regroup" aria-label="Regroup plan">
      <div className="meetup-place">
        <div className="over">
          <span className="pin-key">M</span>
          {lost ? "Last known plan" : stop.confirmed ? "Meetup confirmed" : "Proposed meetup"}
        </div>
        <h3>{stop.name}</h3>
        <small>{stop.lat.toFixed(5)}, {stop.lng.toFixed(5)}</small>
        {!lost && stop.distance !== null && (
          <p>{dist(stop.distance)} from you · straight line</p>
        )}
      </div>
      {lost ? (
        <p>Reconnect to check the current plan.</p>
      ) : stop.confirmed ? (
        <p>Meet at the M pin. Photo check-in stays at <b>{group.target}</b>.</p>
      ) : stop.comparison ? (
        <Distances comparison={stop.comparison} total={total} />
      ) : (
        <p>Comparison paused. No confirmed split. Keep the checkpoint at {group.target}.</p>
      )}
      <div className="meetup-actions">
        {!stop.confirmed && !lost && (
          <>
            <strong role="status">
              {stop.yes === total
                ? "Everyone can reach it"
                : [
                    stop.yes > 0 && stop.yes + " can reach it",
                    stop.no > 0 && stop.no + " can’t",
                    pending > 0 && pending + " pending",
                  ].filter(Boolean).join(" · ")}
            </strong>
            <div className="choices">
              <button
                disabled={disabled}
                aria-pressed={stop.reply === true}
                onClick={() => send("PUT", true)}
              >
                <Check /> I can reach it
              </button>
              <button
                disabled={disabled}
                aria-pressed={stop.reply === false}
                onClick={() => send("PUT", false)}
              >
                <X /> I can’t
              </button>
            </div>
            {group.host && stop.yes === total && stop.comparison ? (
              <button className="primary" disabled={disabled} onClick={() => send("POST")}>
                Confirm meetup
              </button>
            ) : (
              <small>
                {stop.no ? "Keep the checkpoint. A rider can’t reach this stop."
                  : "Keep the checkpoint until everyone agrees and the host confirms."}
              </small>
            )}
          </>
        )}
        {group.host && !lost && (clearing ? (
          <div className="choices">
            <button disabled={disabled} onClick={() => send("DELETE")}>Clear for everyone</button>
            <button onClick={() => setClearing(false)}>Back</button>
          </div>
        ) : (
          <button className="clear-meetup" disabled={disabled} onClick={() => setClearing(true)}>
            {stop.confirmed ? "End meetup" : "Withdraw stop"}
          </button>
        ))}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
