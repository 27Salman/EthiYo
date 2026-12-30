"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Check, Coffee, Flag, Plus, Trash2, Vote } from "lucide-react";
import { api, Group, Point, StopPoll } from "./data";
import "./stop-voting.css";

const Map = dynamic(() => import("./Map"), { ssr: false });

type Props = {
  group: Group;
  token: string;
  lost: boolean;
  refresh: () => void;
};

function useRideAction({ token, lost, refresh }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const disabled = lost || saving;
  async function send(url: string, method: "POST" | "PUT" | "DELETE", body?: object) {
    if (disabled) return;
    setSaving(true);
    setError("");
    try {
      await api(url, token, body, method);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return { disabled, send, error };
}

type Draft = { name: string; point: Point | null };
const empty: Draft = { name: "", point: null };

export function NewPoll(props: Props) {
  const { group } = props;
  const [drafts, setDrafts] = useState<Draft[]>([empty]);
  const [index, setIndex] = useState(0);
  const { disabled, send, error } = useRideAction(props);
  const draft = drafts[index];
  const complete = drafts.every((d) => d.name.trim() && d.point);
  function edit(change: Partial<Draft>) {
    setDrafts((list) => list.map((d, i) => i === index ? { ...d, ...change } : d));
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!complete || group.poll) return;
        send("poll", "POST", {
          stops: drafts.map((d) => ({ name: d.name.trim(), ...d.point })),
        });
      }}
    >
      <p>
        The checkpoint <b>{group.target}</b> is included. Add up to three public
        stops. Tap the map to place or move the selected pin.
      </p>
      <div className="draft-tabs">
        {drafts.map((d, i) => (
          <button key={i} type="button" aria-pressed={index === i}
            onClick={() => setIndex(i)}>
            Stop {i + 1} {d.name.trim() && d.point && <Check size={14} />}
          </button>
        ))}
        {drafts.length < 3 && (
          <button type="button" disabled={!complete}
            onClick={() => {
              setDrafts([...drafts, empty]);
              setIndex(drafts.length);
            }}>
            <Plus /> Add stop
          </button>
        )}
      </div>
      <div className="picker stop-picker poll-picker">
        <Map target={group} riders={group.riders} stops={drafts.map((d) => d.point)}
          select={({ lat, lng }) => edit({ point: { lat, lng } })} />
      </div>
      <div className="between">
        <small>
          {draft.point
            ? draft.point.lat.toFixed(5) + ", " + draft.point.lng.toFixed(5)
            : "Place pin " + (index + 1) + " on the map"}
        </small>
        {drafts.length > 1 && (
          <button type="button" className="link" onClick={() => {
            setDrafts(drafts.filter((_, i) => i !== index));
            setIndex(Math.max(0, index - 1));
          }}>
            <Trash2 /> Remove stop
          </button>
        )}
      </div>
      <label>
        Stop {index + 1} name
        <input maxLength={60} value={draft.name} placeholder="Café or fuel station"
          onChange={(e) => edit({ name: e.target.value })} />
      </label>
      <button className="primary wide" disabled={!complete || disabled || !!group.poll}>
        <Vote /> Open vote
      </button>
      {props.lost && <p role="status">Reconnect to open voting.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function StopVoting(props: Props & { start: () => void }) {
  const { group, lost } = props;
  const { count, mine } = group.breaks;
  const { disabled, send, error } = useRideAction(props);
  return (
    <div className="stop-tools">
      <div className="break-bar">
        {count > 0 && (
          <strong role="status">
            {lost ? "Last update · " : ""}
            {count === 1 ? "1 rider needs a break" : count + " riders need a break"}
          </strong>
        )}
        <button disabled={disabled} onClick={() => send("break", "PUT", { requested: !mine })}>
          <Coffee /> {mine ? "Clear my request" : "Request a break"}
        </button>
        {group.host && !group.poll && (
          <button disabled={lost} onClick={props.start}><Vote /> Start stop vote</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {group.poll && <Ballot key={group.poll.id} {...props} poll={group.poll} />}
    </div>
  );
}

function Ballot(props: Props & { poll: StopPoll }) {
  const { group, poll, lost } = props;
  const { disabled, send, error } = useRideAction(props);
  const [clearing, setClearing] = useState(false);
  const url = "poll/" + poll.id;
  const { closed, winner, counts, total, pending, abstained, mine } = poll;
  const tied = !pending && poll.tied;
  const preferred = winner === null ? null : poll.stops[winner];
  const heading = closed ? preferred?.name ?? "No preference" :
    tied ? "Tied vote" : "Where should we stop?";
  return (
    <section className="ballot" aria-label="Stop vote">
      <div className="ballot-summary">
        <div className="over">
          <Vote /> {lost ? "Last known vote" : closed ? "Vote closed" : "Stop vote"}
        </div>
        <h3>{heading}</h3>
        <p role="status">
          {total - pending} of {total} responded · {abstained} abstained
        </p>
        <small>
          {lost ? "Reconnect to check the result or change your vote."
            : closed ? "The result is a preference. The meeting point stays unchanged."
            : tied ? "Change your vote to break the tie. The host can also cancel."
            : "Pick one stop or abstain. You can change your vote until the host closes it."}
        </small>
      </div>
      <div className="ballot-options">
        {poll.stops.map((stop, i) => (
          <button key={i} className="ballot-choice" disabled={disabled || closed}
            aria-label={closed ? stop.name + ", " + counts[i] + " votes" : "Vote for " + stop.name}
            aria-pressed={closed ? undefined : mine === i}
            data-winner={winner === i}
            onClick={() => send(url, "PUT", { choice: i })}>
            <span className="stop-key">{i || <Flag size={14} />}</span>
            <span className="vote-name">{stop.name}</span>
            {(mine === i || winner === i) && <Check aria-hidden="true" />}
            <span>{counts[i]} {counts[i] === 1 ? "vote" : "votes"}</span>
            <i style={{ width: (counts[i] / total) * 100 + "%" }} />
          </button>
        ))}
      </div>
      <div className="ballot-controls">
        {!closed && (
          <button disabled={disabled} aria-pressed={mine === "abstain"}
            onClick={() => send(url, "PUT", { choice: "abstain" })}>
            {mine === "abstain" && <Check />} Abstain
          </button>
        )}
        {group.host && !closed && (
          <button className="primary" disabled={disabled || !!pending || tied}
            onClick={() => send(url, "POST")}>
            Close vote
          </button>
        )}
        {group.host && preferred && winner !== 0 && group.separation && !group.meetup && (
          <button className="primary" disabled={disabled}
            onClick={() => send("meetup", "POST", preferred)}>
            Propose as meetup
          </button>
        )}
        {group.host && (clearing ? (
          <div className="choices">
            <button disabled={disabled} onClick={() => send(url, "DELETE")}>Remove poll</button>
            <button onClick={() => setClearing(false)}>Back</button>
          </div>
        ) : (
          <button disabled={disabled} className="link" onClick={() => setClearing(true)}>
            {closed ? "Clear result" : "Cancel vote"}
          </button>
        ))}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
