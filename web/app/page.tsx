"use client";
import dynamic from "next/dynamic";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Camera as Lens,
  X,
  Flag,
  Mountain,
  Users,
  ArrowRight,
  Plus,
  LocateFixed,
  Copy,
  Check,
  LogOut,
  Play,
  RotateCcw,
  MapPin,
  Navigation,
  Radio,
  Milestone,
  Split,
} from "lucide-react";
import {
  Point,
  Group,
  api,
  dist,
  initials,
  colors,
  sample,
  getPoint,
  gpsOptions,
} from "./data";
import Illustration from "./Illustration";
import Camera from "./Camera";
import { Regroup, StopPicker } from "./Regroup";
import { NewPoll, StopVoting } from "./StopVoting";
const Map = dynamic(() => import("./Map"), { ssr: false });
type Panel = "start" | "join" | "camera" | "leave" | "info" | "meetup" | "poll" | null;

function locationData(p: GeolocationPosition) {
  return {
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    accuracy: p.coords.accuracy,
    captured: p.timestamp,
  };
}
export default function Home() {
  const [token, setToken] = useState("");
  const [live, setLive] = useState<Group | null>(null);
  const [step, setStep] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [target, setTarget] = useState<Point | null>(null);
  const [focus, setFocus] = useState(0);
  const [refreshId, setRefreshId] = useState(0);
  const refreshGroup = () => setRefreshId((id) => id + 1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, busySet] = useState(false);
  const [sharing, share] = useState(false);
  const [gps, setGps] = useState("");
  const [lost, setLost] = useState(false);
  const [copied, copy] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const pendingFix = useRef<Promise<unknown> | null>(null);
  const group = live ?? sample(step);
  const me = group.riders.find((r) => r.id === group.me)!;
  const split = lost ? null : live?.separation;
  const isFresh = !lost && me.age !== null && me.age <= 20;
  const canCheck = me.arrived && isFresh && (!live || sharing);
  const arrived = group.riders.filter(
    (r) => r.points || (!lost && r.arrived && r.age !== null && r.age <= 20),
  ).length;
  function show(p: Panel) {
    setError("");
    setPanel(p);
  }
  function reset() {
    sessionStorage.removeItem("ethiyo");
    setToken("");
    setLive(null);
    share(false);
    setStep(0);
    setGps("");
    setLost(false);
    show(null);
  }
  useEffect(() => {
    setToken(sessionStorage.getItem("ethiyo") || "");
  }, []);
  useEffect(() => {
    if (panel) {
      modal.current?.showModal();
      document.body.style.overflow = "hidden";
    } else modal.current?.close();
    return () => {
      document.body.style.overflow = "";
    };
  }, [panel]);
  useEffect(() => {
    if (!token) return;
    let dead = false,
      timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await api("group", token);
        if (!dead) {
          setLive(next);
          setLost(false);
          setNotice("");
        }
      } catch (e) {
        if (dead) return;
        if ((e as Error).message.startsWith("Ride ended")) {
          reset();
          setNotice("The session ended. Start or join another ride.");
          return;
        }
        setLost(true);
        setNotice("Connection lost. Positions may be outdated. Retrying…");
      }
      if (!dead) timer = setTimeout(refresh, 3000);
    }
    refresh();
    // Restart polling immediately after a network change or a suspended tab.
    // The cleanup below discards any response from the previous polling loop.
    function resume() {
      if (!document.hidden) refreshGroup();
    }
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      dead = true;
      clearTimeout(timer);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [token, refreshId]);
  useEffect(() => {
    if (!sharing || !token) return;
    let dead = false,
      reading = false;
    async function update() {
      if (dead || reading || document.hidden) return;
      reading = true;
      try {
        const p = await getPoint();
        if (dead) return;
        pendingFix.current = api("location", token, locationData(p));
        await pendingFix.current;
        if (!dead)
          setGps("GPS accuracy ±" + Math.ceil(p.coords.accuracy) + " m");
      } catch (e) {
        if (!dead) setGps((e as Error).message);
      } finally {
        reading = false;
      }
    }
    update();
    const id = setInterval(update, 5000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      dead = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, [sharing, token]);
  async function stop() {
    share(false);
    setGps("Removing your last position…");
    busySet(true);
    try {
      await pendingFix.current?.catch(() => {});
      await api("location", token, undefined, "DELETE");
      setGps("Position removed.");
      setLive(await api("group", token));
    } catch {
      setGps("Updates paused. Last position may remain until reconnection.");
    } finally {
      busySet(false);
    }
  }
  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    busySet(true);
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await api(
        panel === "start" ? "start" : "join",
        "",
        panel === "start"
          ? { ...values, lat: target!.lat, lng: target!.lng }
          : values,
      );
      sessionStorage.setItem("ethiyo", res.token);
      setToken(res.token);
      show(null);
      setNotice("Opening ride…");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busySet(false);
    }
  }
  async function submit(blob: Blob) {
    if (live) {
      if (!sharing) throw Error("Enable location sharing first.");
      const position = await getPoint();
      const result = await api("location", token, locationData(position));
      if (!result.arrived)
        throw Error("Wait for a fresh arrival confirmation before submitting.");
      const data = new FormData();
      data.append("photo", blob, "checkin.jpg");
      await api("checkin", token, data);
      setLive(await api("group", token));
    } else setStep(2);
    show(null);
  }
  const status = me.points
    ? "Checked in"
    : canCheck
      ? "Arrived"
      : live && !sharing
        ? "Sharing off"
        : !isFresh
          ? "Waiting for GPS"
          : me.accuracy! > 50
            ? "Weak GPS"
            : me.distance! <= 100
              ? "Checking arrival"
              : "En route";
  return (
    <>
      <header>
        <div className="wrap head">
          <div className="brand">
            <span>
              <Mountain size={24} strokeWidth={2.6} />
            </span>
            EthiYo
          </div>
          <div className="flex">
            {live ? (
              <button onClick={() => show("leave")}>
                <LogOut />
                {group.host ? "End ride" : "Leave ride"}
              </button>
            ) : (
              <>
                <button onClick={() => show("join")}>Join ride</button>
                <button
                  className="primary"
                  onClick={() => {
                    setTarget(null);
                    show("start");
                  }}
                >
                  <Plus />
                  New ride
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {notice && <p role="status">{notice}</p>}
        <div className="titlebar">
          <div>
            <button className="eyebrow" onClick={() => show("info")}>
              {live ? <Radio /> : <Play />}
              {live ? "Group ride" : "Practice ride"} <span>·</span>{" "}
              {live ? "Sharing details" : "Simulated GPS"}
            </button>
            <h1>{group.title}</h1>
          </div>
          {live ? (
            group.code && (
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(group.code!);
                    copy(true);
                    setTimeout(() => copy(false), 1600);
                  } catch {
                    setNotice("Your ride code is " + group.code);
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {group.code}
              </button>
            )
          ) : (
            <button
              className="reset"
              onClick={() => setStep(0)}
              disabled={!step}
            >
              <RotateCcw />
              Reset demo
            </button>
          )}
        </div>
        {split && (
          <section className="separation" aria-label="Separation alert">
            <Split size={22} aria-hidden="true" />
            <div>
              <strong role="status">Riders separated</strong>
              <p>
                {split.closest.map((id) => group.riders.find((r) => r.id === id)!.name).join(" and ")}
                {" "}are {dist(split.distance)} apart.
                {split.groups.flat().length > 2 && (
                  <> This is the shortest gap between {split.groups.length} groups.</>
                )}
                {split.groups.flat().length < group.riders.length && (
                  <> Only {split.groups.flat().length} of {group.riders.length} positions are reliable.</>
                )}
              </p>
              {!group.meetup && <p>Current meeting point · <b>{group.target}</b></p>}
            </div>
            {group.host && !group.meetup && (
              <button onClick={() => show("meetup")}>
                <MapPin /> Compare a stop
              </button>
            )}
          </section>
        )}
        {live && (
          <StopVoting
            group={live}
            token={token}
            lost={lost}
            refresh={refreshGroup}
            start={() => show("poll")}
          />
        )}
        {live?.meetup && (
          <Regroup
            key={live.meetup.id}
            group={live}
            stop={live.meetup}
            token={token}
            lost={lost}
            refresh={refreshGroup}
          />
        )}
        <div className="grid">
          <section className="map">
            {live ? (
              <Map
                target={group}
                riders={group.riders}
                focus={focus}
                disconnected={lost}
                gap={split?.closest}
                meetup={group.meetup}
                stops={group.poll?.stops.slice(1)}
              />
            ) : (
              <Illustration step={step} riders={group.riders} />
            )}
            <div className="maplabel">
              <span className="dot" />
              {group.riders.length}{" "}
              {group.riders.length === 1 ? "rider" : "riders"}
            </div>
            {live ? (
              <button
                className="fit"
                onClick={() => setFocus((f) => f + 1)}
                aria-label="Fit all riders"
              >
                <LocateFixed />
              </button>
            ) : (
              <small className="caption">
                Illustrated route · Practice only
              </small>
            )}
          </section>
          <aside>
            <section className="details">
              <div className="between">
                <div className="over">
                  <Flag />
                  Checkpoint
                </div>
                <span className="state">{status}</span>
              </div>
              <h2>{group.target}</h2>
              <p className="distance">
                <Navigation />
                {isFresh
                  ? dist(me.distance) + " away · straight line"
                  : "No recent position"}
              </p>
              <div className="progress">
                <div
                  style={{ width: (100 * arrived) / group.riders.length + "%" }}
                />
              </div>
              <div className="between counts">
                <span>
                  {arrived} of {group.riders.length} arrived
                </span>
                <strong>{me.points} pts</strong>
              </div>
              {me.points > 0 ? (
                <div className="success">
                  <Check /> +25 {live ? "ride" : "practice"} points earned
                </div>
              ) : canCheck ? (
                <button className="primary wide" onClick={() => show("camera")}>
                  <Lens />
                  {live ? "Photo check-in" : "Try camera check-in"}
                </button>
              ) : !live ? (
                <button className="primary wide" onClick={() => setStep(1)}>
                  Simulate arrival <ArrowRight />
                </button>
              ) : !sharing ? (
                <button
                  disabled={busy}
                  className="primary wide"
                  onClick={() => {
                    setGps("Finding your position…");
                    share(true);
                  }}
                >
                  <LocateFixed />
                  Share my location
                </button>
              ) : (
                <p>
                  Stay within 100 m for 15 seconds. GPS accuracy must be within
                  50 m and fit inside the zone.
                </p>
              )}
              {live && (
                <>
                  {sharing && (
                    <button className="wide" onClick={stop}>
                      Stop sharing
                    </button>
                  )}
                  <small>
                    {gps}{" "}
                    {sharing
                      ? "Keep this tab visible."
                      : "Your live location is off."}
                  </small>
                  {!sharing && !!me.points && (
                    <button className="wide" onClick={() => share(true)}>
                      Resume sharing
                    </button>
                  )}
                  {!sharing && !me.points && (
                    <small>
                      Sharing sends your location to this group until you stop.
                      Park before using your phone.
                    </small>
                  )}
                </>
              )}
            </section>
            <section className="crew">
              <div className="between">
                <h3>Ride crew</h3>
                <Users size={20} />
              </div>
              {group.riders.map((r, i) => {
                const stale = lost || r.age === null || r.age > 20;
                const cluster = split?.groups.findIndex((ids) => ids.includes(r.id)) ?? -1;
                return (
                  <div key={r.id} className="row">
                    <b className="avatar" style={{ background: colors[i % 5] }}>
                      {initials(r.name)}
                    </b>
                    <div className="identity">
                      {r.name} {r.id === group.me && <em>(you)</em>}
                      {cluster >= 0 && <span className="cluster">Group {cluster + 1}</span>}
                      <small>
                        {r.points
                          ? "Checked in"
                          : lost
                            ? "No connection"
                            : r.age === null
                              ? "No position"
                              : stale
                                ? "Last seen " + Math.floor(r.age) + "s ago"
                                : r.arrived
                                  ? "Arrived"
                                  : r.accuracy! > 50
                                    ? "Low accuracy"
                                    : r.distance! <= 100
                                      ? "In zone"
                                      : "En route"}
                        {live && !stale && r.age !== null && r.accuracy !== null &&
                          ` · ${Math.floor(r.age)}s ago · ±${Math.ceil(r.accuracy)} m`}
                      </small>
                    </div>
                    <strong>
                      {r.points ? (
                        <Check size={18} />
                      ) : stale ? (
                        "—"
                      ) : (
                        dist(r.distance)
                      )}
                    </strong>
                  </div>
                );
              })}
            </section>
          </aside>
        </div>
        <footer>
          <Milestone />
          {live
            ? "Location updates require an active tab. Only interact when parked."
            : "Practice uses fictional positions. Start a new ride to use your GPS."}
        </footer>
      </main>
      <dialog
        ref={modal}
        onCancel={(e) => {
          e.preventDefault();
          show(null);
        }}
        aria-labelledby="panel-title"
      >
        <div className="between">
          <h2 id="panel-title">
            {
              {
                start: "New ride",
                join: "Join a ride",
                camera: "Photo check-in",
                meetup: "Compare a stop",
                poll: "Start a stop vote",
                leave: group.host ? "End this ride?" : "Leave this ride?",
                info: "About this ride",
              }[panel || "info"]
            }
          </h2>
          <button
            className="close"
            aria-label="Close"
            onClick={() => show(null)}
          >
            <X />
          </button>
        </div>
        {(panel === "start" || panel === "join") && (
          <form onSubmit={register}>
            <label>
              Your name
              <input name="name" required maxLength={30} placeholder="Salman" />
            </label>
            {panel === "start" ? (
              <>
                <label>
                  Ride name
                  <input
                    name="title"
                    required
                    maxLength={60}
                    placeholder="Sunday ride"
                  />
                </label>
                <label>
                  Checkpoint name
                  <input
                    name="target"
                    required
                    maxLength={60}
                    placeholder="Meet-up spot"
                  />
                </label>
                <div className="between">
                  <small>Tap the map to set the checkpoint.</small>
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={async () => {
                      busySet(true);
                      setError("");
                      try {
                        const p = await getPoint();
                        setTarget({
                          lat: p.coords.latitude,
                          lng: p.coords.longitude,
                        });
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        busySet(false);
                      }
                    }}
                  >
                    <MapPin />
                    Use my GPS
                  </button>
                </div>
                <div className="picker">
                  <Map
                    target={target}
                    select={(p) => setTarget({ lat: p.lat, lng: p.lng })}
                  />
                </div>
                <small>
                  {target
                    ? target.lat.toFixed(5) + ", " + target.lng.toFixed(5)
                    : "No checkpoint selected"}{" "}
                  · 100 m radius
                </small>
              </>
            ) : (
              <label>
                Ride code
                <input
                  name="code"
                  placeholder="8-character code"
                  required
                  maxLength={8}
                  minLength={8}
                />
              </label>
            )}
            <p>
              Anyone with the code can join and see this checkpoint and shared
              positions. Live sharing starts only when you turn it on.
            </p>
            <button
              className="primary wide"
              disabled={busy || (panel === "start" && !target)}
            >
              {panel === "start" ? "Create ride" : "Join ride"}
              <ArrowRight />
            </button>
          </form>
        )}
        {panel === "poll" && live && (
          <NewPoll
            group={live}
            token={token}
            lost={lost}
            refresh={() => {
              show(null);
              refreshGroup();
            }}
          />
        )}
        {panel === "meetup" && live && (
          <StopPicker
            group={live}
            token={token}
            lost={lost}
            refresh={() => {
              show(null);
              refreshGroup();
            }}
          />
        )}
        {panel === "camera" && <Camera submit={submit} practice={!live} />}
        {panel === "leave" && (
          <>
            <p>
              {group.host
                ? "This clears the ride, positions and points for everyone."
                : "Your position and ride points will be deleted."}
            </p>
            <button
              className="primary wide"
              disabled={busy}
              onClick={async () => {
                busySet(true);
                try {
                  await api("leave", token, {});
                  reset();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  busySet(false);
                }
              }}
            >
              {group.host ? "End for everyone" : "Leave ride"}
            </button>
          </>
        )}
        {panel === "info" && (
          <p>
            {live
              ? "Your group can see your latest shared position. After 20 seconds it is marked stale. A dashed line marks a sustained gap over 300 m between groups, allowing for GPS accuracy. It shows straight-line distance. Use Stop sharing to remove your position. The host can end the ride to delete all ride data."
              : "Try Simulate arrival to move your marker to the checkpoint. Practice photos stay on this device. Reset clears your practice points. Use New ride for real GPS and a shared checkpoint."}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
