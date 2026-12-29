import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Check,
  Flag,
  Mountain,
  Navigation,
  Users,
  RotateCcw,
  Camera as CameraIcon,
} from "lucide-react";
import Illustration from "./app/Illustration";
import Camera from "./app/Camera";
import { sample, colors, initials, dist } from "./app/data";
function Practice() {
  const [step, set] = useState(0),
    [camera, open] = useState(false);
  const { riders } = sample(step);
  const next = () => {
    open(false);
    set(2);
  };
  return (
    <>
      <header>
        <div className="wrap head">
          <div className="brand">
            <span>
              <Mountain />
            </span>
            RyKoot
          </div>
          <button
            onClick={() => {
              set(0);
              open(false);
            }}
          >
            <RotateCcw />
            Reset demo
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="titlebar">
          <div>
            <div className="over">Practice ride · Simulated GPS</div>
            <h1>Valparai ride</h1>
          </div>
        </div>
        <div className="grid">
          <section className="map">
            <Illustration riders={riders} step={step} />
            <div className="maplabel">
              <span className="dot" />5 riders
            </div>
            <small className="caption">Illustrated route · Practice only</small>
          </section>
          <aside>
            <section className="details">
              <div className="between">
                <div className="over">
                  <Flag />
                  Checkpoint
                </div>
                <span className="state">
                  {["En route", "Arrived", "Checked in"][step]}
                </span>
              </div>
              <h2>Aliyar Dam</h2>
              <p className="distance">
                <Navigation />
                {dist(riders[0].distance)} away · straight line
              </p>
              <div className="progress">
                <div style={{ width: step ? "40%" : "20%" }} />
              </div>
              <div className="between counts">
                <span>{step ? 2 : 1} of 5 arrived</span>
                <strong>{riders[0].points} pts</strong>
              </div>
              {step === 0 ? (
                <button className="wide" onClick={() => set(1)}>
                  Simulate arrival <ArrowRight />
                </button>
              ) : step === 1 ? (
                <>
                  <button className="wide" onClick={() => open(true)}>
                    <CameraIcon />
                    Try camera check-in
                  </button>
                  <button
                    className="wide"
                    style={{ background: "transparent", color: "white" }}
                    onClick={next}
                  >
                    Simulate check-in without camera
                  </button>
                </>
              ) : (
                <div className="success">
                  <Check />
                  +25 practice points earned
                </div>
              )}
            </section>
            <section className="crew">
              <div className="between">
                <h3>Ride crew</h3>
                <Users size={20} />
              </div>
              {riders.map((r, i) => (
                <div className="row" key={i}>
                  <b className="avatar" style={{ background: colors[i] }}>
                    {initials(r.name)}
                  </b>
                  <div className="identity">
                    {r.name}
                    {!i && " (you)"}
                    <small>
                      {r.points
                        ? "Checked in"
                        : r.arrived
                          ? "Arrived"
                          : i === 4
                            ? "Last seen 3 min ago"
                            : "En route"}
                    </small>
                  </div>
                  <strong>
                    {r.points ? <Check /> : i === 4 ? "—" : dist(r.distance)}
                  </strong>
                </div>
              ))}
            </section>
          </aside>
        </div>
        <footer>
          Offline practice only. Start the Django app for real group sessions
          and GPS.
        </footer>
      </main>
      {camera && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => open(false)}
        >
          <div className="between">
            <h2>Practice check-in</h2>
            <button onClick={() => open(false)}>Close</button>
          </div>
          <Camera practice submit={async () => next()} />
          <button className="wide" onClick={next}>
            Simulate without camera
          </button>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("app")!).render(<Practice />);
