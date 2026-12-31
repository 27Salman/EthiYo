import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Coffee, MapPin, Vote } from "lucide-react-native";
import type { Group, Point } from "./types";
import type { RideApi, Stop } from "./api";
import type { RideState } from "./useRide";
import { Action, distance, Field, ink, message, Notice, Sheet, ui } from "./ui";
import { PinPicker } from "./Map";

type Props = { group: Group; state: RideState; api: RideApi };
type Kind = "meetup" | "poll";

function NewStop({ kind, close, group, api, state }: Props & { kind: Kind; close: () => void }) {
  const poll = kind === "poll";
  const [previous, setPrevious] = useState<Stop[]>([]);
  const [name, setName] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = !state.lost && (poll ? !group.poll : group.separation && !group.meetup);
  const current = point && name.trim() ? { ...point, name: name.trim() } : null;
  async function save() {
    if (!current || !valid) return;
    setBusy(true);
    try {
      if (poll) await api.openPoll([...previous, current]);
      else await api.propose(current);
      state.refresh();
      close();
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return (
    <Sheet title={poll ? "Start a stop vote" : "Compare a stop"} close={() => !busy && close()}>
      <Text style={ui.text}>{poll
        ? "The checkpoint is included. Add up to three public stops."
        : "Pick a public place with parking. Everyone will see the proposed pin."}</Text>
      {previous.map((s, i) => (
        <Action key={i} tone="light" label={"Remove " + s.name}
          onPress={() => setPrevious(previous.filter((_, j) => i !== j))} />
      ))}
      <Field label={"Stop " + (previous.length + 1) + " name"} placeholder="Hill Café" value={name} onChangeText={setName} />
      <PinPicker group={group} point={point} select={setPoint} />
      {poll && previous.length < 2 && <Action tone="light" label="Add another stop"
        disabled={!current || busy} onPress={() => {
          if (current) setPrevious([...previous, current]);
          setPoint(null);
          setName("");
        }} />}
      {previous.length > 0 && <Action tone="light" label="Back to previous stop" onPress={() => {
        const { name: last, lat, lng } = previous[previous.length - 1];
        setName(last);
        setPoint({ lat, lng });
        setPrevious(previous.slice(0, -1));
      }} />}
      <Notice text={valid ? error : "Ride changed or disconnected. Check the latest plan."} />
      <Action label={poll ? "Open vote" : "Share proposed stop"} onPress={save} disabled={!current || !valid} busy={busy} />
    </Sheet>
  );
}

function confirmRemoval(title: string, action: () => void) {
  Alert.alert(title, "This clears it for everyone.", [
    { text: "Back", style: "cancel" }, { text: "Clear", style: "destructive", onPress: action },
  ]);
}

function Ballot({ group, state, api }: Props) {
  const p = group.poll!;
  const top = p.winner === null ? null : p.stops[p.winner];
  const blocked = state.lost || state.busy;
  const tied = p.tied && !p.pending;
  return (
    <View style={ui.card}>
      <Text style={ui.eyebrow}>{p.closed ? "Vote closed" : "Stop vote"}</Text>
      <Text style={ui.heading}>{p.closed ? top?.name ?? "No preference" : tied ? "Tied vote" : "Where should we stop?"}</Text>
      <Text style={ui.text}>{p.total - p.pending} of {p.total} responded · {p.abstained} abstained</Text>
      {p.stops.map((stop, i) => {
        const count = p.counts[i];
        const selected = p.mine === i || p.winner === i;
        return (
          <Action key={i} tone="light" label={stop.name + " · " + count + (count === 1 ? " vote" : " votes")}
            selected={selected} icon={<MapPin color={i === 0 ? "#D66833" : "#6553AF"} size={17} />}
            disabled={blocked || p.closed}
            onPress={() => state.run(() => api.vote(p.id, i))} />
        );
      })}
      {!p.closed && <Action label="Abstain" tone="light" selected={p.mine === "abstain"}
        disabled={blocked} onPress={() => state.run(() => api.vote(p.id, "abstain"))} />}
      <Text style={ui.note}>{p.closed ? "The result is a preference. Your checkpoint stays the same."
        : tied ? "Change your vote to break the tie. The host can also cancel."
        : "Choose a stop or abstain. Everyone can change their answer until the host closes voting."}</Text>
      {group.host && !p.closed && <Action label="Close vote" disabled={blocked || !!p.pending || tied}
        onPress={() => state.run(() => api.closePoll(p.id))} />}
      {group.host && top && p.winner !== 0 && group.separation && !group.meetup &&
        <Action label="Propose as meetup" disabled={blocked} onPress={() => state.run(() => api.propose(top))} />}
      {group.host && <Action tone="light" disabled={blocked} label={p.closed ? "Clear result" : "Cancel vote"}
        onPress={() => confirmRemoval("Remove this poll?", () => state.run(() => api.clearPoll(p.id)))} />}
    </View>
  );
}

function MeetupCard({ group, state, api }: Props) {
  const m = group.meetup!;
  const blocked = state.lost || state.busy;
  const c = !state.lost && !m.confirmed ? m.comparison : null;
  return (
    <View style={ui.card}>
      <Text style={ui.eyebrow}>{state.lost ? "Last known plan" : m.confirmed ? "Confirmed meetup" : "Proposed meetup"}</Text>
      <Text style={ui.heading}>{m.name}</Text>
      <Text style={ui.note}>{m.lat.toFixed(5)}, {m.lng.toFixed(5)}</Text>
      {!state.lost && m.distance !== null && <Text style={ui.text}>{distance(m.distance)} from you · straight line</Text>}
      {m.confirmed ? <Text style={ui.text}>Photo check-in stays at {group.target}.</Text> : (
        <>
          {c ? (
            <>
              <Text style={ui.label}>Longest straight-line distance</Text>
              <Text style={ui.text}>Checkpoint {distance(c.checkpoint)} · Proposed {distance(c.meetup)}</Text>
              <Text style={ui.note}>{{
                incomplete: "Only " + c.count + " reliable positions. No recommendation.",
                uncertain: "GPS uncertainty makes this too close to call.",
                meetup: "The proposed stop reduces the maximum distance.",
                checkpoint: "The checkpoint keeps the maximum distance shorter.",
              }[c.result]} Check road access and range.</Text>
            </>
          ) : <Text style={ui.text}>Comparison paused. Check the current split and connectivity.</Text>}
          <Text style={ui.label}>{m.yes} can reach it · {m.no} can’t · {group.riders.length - m.yes - m.no} pending</Text>
          <Action label="I can reach it" tone="light" selected={m.reply === true} disabled={blocked}
            onPress={() => state.run(() => api.reply(m.id, true))} />
          <Action label="I can’t reach it" tone="light" selected={m.reply === false} disabled={blocked}
            onPress={() => state.run(() => api.reply(m.id, false))} />
          {group.host && <Action label="Confirm meetup" disabled={blocked || !c || m.yes !== group.riders.length}
            onPress={() => state.run(() => api.confirm(m.id))} />}
        </>
      )}
      {group.host && <Action label={m.confirmed ? "End meetup" : "Withdraw stop"} tone="light" disabled={blocked}
        onPress={() => confirmRemoval("Remove this meetup?", () => state.run(() => api.clearMeetup(m.id)))} />}
    </View>
  );
}

export function Stops(props: Props) {
  const { state, group, api } = props;
  const [editor, setEditor] = useState<Kind | null>(null);
  const blocked = state.busy || state.lost;
  return (
    <>
      <Action tone="light" label={group.breaks.mine ? "Clear my request" : "Request a break"}
        icon={<Coffee color={ink} size={19} />} disabled={blocked}
        onPress={() => state.run(() => api.rest(!group.breaks.mine))} />
      {group.meetup ? <MeetupCard {...props} /> : group.separation && group.host &&
        <Action label="Compare a stop" disabled={blocked} onPress={() => setEditor("meetup")} />}
      {group.poll ? <Ballot {...props} /> : (
        <View style={ui.card}>
          <Vote size={25} color={ink} />
          <Text style={ui.heading}>Next stop</Text>
          <Text style={ui.text}>{group.host ? "Ask the crew to choose between the checkpoint and up to three stops."
            : "When the host opens a vote, your choices will appear here."}</Text>
          {group.host && <Action label="Start stop vote" disabled={blocked} onPress={() => setEditor("poll")} />}
        </View>
      )}
      <Text style={ui.note}>View pins on the Ride map. A vote never dismisses a break request or confirms that someone can reach a stop.</Text>
      {editor && <NewStop {...props} kind={editor} close={() => setEditor(null)} />}
    </>
  );
}
