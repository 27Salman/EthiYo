// Run via dev.py --test. Exercise the native client's actual requests against isolated Django.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { createClient, RideEnded } from "../src/api.ts";

const { EXPO_PUBLIC_API_URL: origin, EXPO_PUBLIC_DEV_KEY: key } = process.env;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.ok(key);
assert.equal((await fetch(origin + "/api/group")).status, 404);
assert.equal((await fetch(origin + "/admin/", { headers: { "X-EthiYo-Dev": key } })).status, 404);

const api = createClient(origin, key);
const pin = metres => ({ lat: 10 + metres / 111195, lng: 76 });
const { token } = await api.register({ title: "Five riders", name: "Asha", target: "River Gate", ...pin(0) });
const host = api.ride(token);
const { code } = await host.group();
const riders = [host];
for (const name of ["Nikhil", "Meera", "Kiran", "Zoya"]) {
  const joined = api.ride((await api.register({ name, code })).token);
  assert.equal((await joined.group()).code, null);
  riders.push(joined);
}

async function locate() {
  for (const [i, rider] of riders.entries()) {
    await rider.fix({ ...pin([760, 800, 300, 280, 50][i]), captured: Date.now(), accuracy: 5 });
  }
}
await locate();
const start = Date.now();
assert.equal((await host.group()).separation, null);
const [,, meera, kiran, zoya] = riders;
await meera.rest(true);
const options = [{ name: "Hill Café", ...pin(425) }, { name: "Fuel station", ...pin(600) }];
await assert.rejects(kiran.openPoll(options), /Only the host/);
await host.openPoll(options);
const { poll } = await host.group();
assert.equal(poll.pending, 5);
await assert.rejects(host.closePoll(poll.id), /Wait for each/);
for (const [i, rider] of riders.entries()) {
  await rider.vote(poll.id, [1, 1, "abstain", 0, 0][i]);
}
await assert.rejects(host.closePoll(poll.id), /tied/);
await meera.vote(poll.id, 1);
await host.closePoll(poll.id);
for (const rider of riders) {
  const group = await rider.group();
  assert.deepEqual(group.poll.counts, [2, 3, 0]);
  assert.equal(group.poll.winner, 1);
  assert.equal(group.breaks.count, 1);
  assert.equal(group.meetup, null);
  assert.equal(group.target, "River Gate");
}
console.log("Five riders agreed 3–2 after a tie. Meera's break request remains active.");

await wait(Math.max(0, start + 8000 - Date.now()));
await locate();
await wait(Math.max(0, start + 16000 - Date.now()));
await locate();
const group = await host.group();
assert.deepEqual(group.separation.groups.map(g => g.length), [2, 3]);
await host.propose(group.poll.stops[group.poll.winner]);
const { meetup } = await meera.group();
assert.equal(meetup.comparison.result, "meetup");
for (const rider of riders) await rider.reply(meetup.id, rider !== kiran);
await assert.rejects(host.confirm(meetup.id), /Every rider/);
await kiran.reply(meetup.id, true);
await host.confirm(meetup.id);
for (const rider of riders) assert.equal((await rider.group()).meetup.confirmed, true);

const data = new FormData();
data.append("photo", new Blob([Buffer.from(process.env.TEST_JPEG, "base64")], { type: "image/jpeg" }), "checkin.jpg");
await zoya.photo(data);
assert.ok((await host.group()).riders.find(r => r.name === "Zoya").points > 0);
await kiran.stop();
assert.equal((await host.group()).riders.find(r => r.name === "Kiran").lat, null);
await meera.leave();
assert.equal((await host.group()).riders.length, 4);
await host.leave();
await assert.rejects(zoya.group(), RideEnded);
console.log("Split detection, unanimous reachability, check-in, location removal and ride end passed.");
