# EthiYo project state

## Resume here

The next **verification** is to see EthiYo open on Android, then create a synthetic ride. The next **proposed product milestone** is offline coordination. No offline design or new milestone is approved by this file.

The mobile baseline is [PR #9](https://github.com/27Salman/EthiYo/pull/9) at `ebc617b`. The `docs/mobile-handoff` branch contains that implementation plus these instructions and five rider profiles. Use it as the starting checkout until the handoff is integrated. Verify the actual branch and commits each session. Do not reset to the baseline.

## How the branches fit

At the initial handoff, these changes depend on one another in this order. The arrows run from parent to child.

`main` → [#2 live tracking](https://github.com/27Salman/EthiYo/pull/2) → [#3 phone testing](https://github.com/27Salman/EthiYo/pull/3) → [#4 separation](https://github.com/27Salman/EthiYo/pull/4) → [#8 stop voting](https://github.com/27Salman/EthiYo/pull/8) → [#9 mobile](https://github.com/27Salman/EthiYo/pull/9) → `docs/mobile-handoff`.

- [#7 regrouping](https://github.com/27Salman/EthiYo/pull/7) merged into the separation branch. The dependent mobile checkout includes it.
- [#6](https://github.com/27Salman/EthiYo/pull/6) is the earlier workshop based on the web project. Its rider profiles and scenario have been adapted here. Reconcile overlapping docs before considering a merge of both. Leave PR decisions to Salman.
- Only the rename and earlier pilot were on main at handoff. Check current targets before opening or merging any PR. A passing check does not grant approval.

## What exists

- React Native, TypeScript and Expo SDK 58 for Android and iOS. Django REST Framework and SQLite serve both clients. The Windows mobile launcher uses a temporary database. The preserved Next.js app has its own launcher.
- Create and join rides, share a code, pick a native map pin, opt into foreground GPS, view the crew, detect sustained gaps, compare meetup options, vote or abstain, request a break, confirm reachability and take a checkpoint photo. The app supports ending and leaving a ride.
- SecureStore can restore a ride token for the same server session. A cold launch starts with sharing off. During an outage a running app marks the last response stale, blocks coordination writes and polls again. Stopping sharing retries removal while open. There is no durable offline plan, vote queue or guaranteed removal after process death.
- No background tracking, navigation, signed app package or production HTTPS deployment has been verified. Keep the project usable while parked. Use synthetic test data only on development HTTP.

## Evidence and current blocker

At `ebc617b`, local type checking, five mobile tests, 35 Django tests, a five-rider loopback scenario, both platform bundle exports and the web build passed. [Mobile CI](https://github.com/27Salman/EthiYo/actions/runs/52899513671) passed. The API simulation exercised a 2–2 tie, Meera's deciding vote, an independent break request, a split, Kiran's initial refusal, unanimous confirmation, synthetic photo upload, position removal and ride end.

The Windows Pixel 6a API 35 emulator reached the launcher. Expo served manifests and the icon locally. The emulator disconnected during Expo Go installation. No successful app launch was observed. The PC was under memory pressure, but the precise cause is unknown. The local server was stopped. Check the current state before retrying. Do not delete the virtual device, clear its data or terminate other applications as a shortcut.

1. Follow [the Pixel walkthrough](../mobile/README.md#pixel-6a-emulator-on-windows). If resources are tight, use one real phone on a trusted network with test data.
2. Verify the **Create a ride** and **Join with a code** controls, native tiles, a public test pin and a synthetic ride. Deny location, then grant it deliberately. Verify sharing pauses when backgrounded.
3. Use a second device on the same server for position removal, a vote and a break. Check camera permissions and check-in separately. Record device and build, observed outcome and any failure. Do not infer iOS success from Android or count API clients as phones.

## Proposed offline work for discussion

Start with a read-only last confirmed plan. Decide what can persist, for how long, and how to expire it after switching rides or leaving. Acknowledgements, retry policies, background tracking and server changes each need a deliberate decision.

| Scenario | Proposed acceptance check |
| --- | --- |
| Zoya loses signal after a confirmed plan | Show the last confirmed place, its age and an offline label. No live arrival or consensus claim. |
| The host replaces a poll while Zoya is away | Fetch current state before accepting changes. Never apply a response to a different poll. Test duplicate delivery if queuing is later approved. |
| Kiran stops sharing while disconnected | Stop uploads immediately. Distinguish pending deletion from confirmed removal. Reconnection must not restart sharing after a stop. |
| Meera needs a break while others vote | A majority never clears her request or supplies her reachability reply. |

## Maintaining this file

After a meaningful change, revise the active sections above so they still describe the current checkout. Preserve the original test baseline separately from new evidence. Record the latest verified implementation commit or PR, explicit decisions, actual checks, outstanding risks and the next reproducible action. Use `git status -sb` and the final session reply for uncommitted files. A local edit is unavailable on another machine until it is committed and pushed.
