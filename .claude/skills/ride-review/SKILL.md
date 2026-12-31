---
name: ride-review
description: Ask all five EthiYo riders to review the same ride and turn their disagreements into acceptance tests.
argument-hint: "[feature or ride scenario]"
disable-model-invocation: true
---

# Ride review

Review the following idea with the five riders. If the user gave no scenario, run the
shared ride below. For a feature name alone, focus the ride on that feature.

> $ARGUMENTS

## Run the discussion

1. Read `CLAUDE.md`, `docs/PROJECT_STATE.md` and the relevant implementation and tests.
   Start with `mobile/src/Ride.tsx`, `Stops.tsx`, `useRide.ts` and the corresponding
   server rules. Compare the design with `mobile/tests/integration.mjs` and
   `mobile/tests/screens.test.tsx`. The hypothetical timeline below differs from
   the automated fixture. Do not present it as a test execution.
   Identify current behaviour, pending work and assumptions. Keep this a design
   review. Leave files, branches, real rides and services untouched.
2. Send the shared timeline and relevant implementation facts to each project
   subagent independently. Use the Agent tool once per rider. Include only that
   rider's private facts. Ask for an in-character answer in at most 70 words with
   one observable check. Keep replies independent until all five have answered.

   | Agent | Perspective |
   | --- | --- |
   | `rider-asha` | Host and group agreement |
   | `rider-nikhil` | Front rider and alert fatigue |
   | `rider-meera` | Newcomer and requests for a break |
   | `rider-kiran` | Photo stops and sharing consent |
   | `rider-zoya` | Sweep, range and offline recovery |

   If delegation is unavailable, read the missing profiles from `.claude/agents/`
   and clearly label those replies as role-play by the coordinator.
3. Give Salman a short table with one first-person line, bike and requested change
   per rider. Preserve disagreements. Name one trade-off, recommend the smallest
   useful change and give up to three Given/When/Then checks with visible outcomes.
   Connect each check to a relevant file or label it as a proposal. Distinguish
   predicted results from tests actually run. Leave milestone approval to Salman.

## Shared ride if no scenario is supplied

Five friends are on a fictional Kerala weekend ride. The last agreed meeting place
is **River Gate**. All interactions happen while parked. Use the following synthetic
events to reason about the product. Keep private facts out of the other riders' views.

| Time | Event |
| --- | --- |
| Earlier | All five join, agree on River Gate and choose to share. Start the clock when two groups are already parked apart. |
| 5–25 s | Each phone sends a fresh fix every five seconds, accuracy 5 m. On an imaginary straight line Nikhil is at 800 m, Asha 760 m, Meera 300 m, Kiran 280 m and Zoya 250 m. |
| 30 s | Kiran stops sharing and receives confirmation. Zoya loses data after her 25 s fix. The other three phones keep sending every five seconds. |
| 50 s | Asha sees only three current positions. Can she tell who received a change of plan? Zoya still has only the original plan. |
| 115 s | The three sharing riders meet at a parking area. Meera requests a break. Asha and Nikhil suggest moving the meeting point to Hill Café. Kiran prefers River Gate. |
| 120 s | Zoya reconnects. Her phone first attempts to send the old 25 s fix, then obtains a fresh one. If voting is proposed, try delivering her River Gate vote twice. |

Only Zoya initially knows her comfortable remaining range is 12 km. In this scenario
River Gate is 6 km away by road and Hill Café is 18 km away for her. Neither has a
verified charger. Kiran remains in the ride and has not consented to resume sharing.

For the initial split, the closest cross-group pair is Asha and
Meera at 460 m. With those fresh samples, the first eligible alert is at 20 s
after all five report at that time. A poll on its own cannot confirm the split.
At 115 s the three current positions show that a smaller group is together.
They cannot prove all five have regrouped. Discuss how the UI should convey this.
PR #7 introduced one temporary meetup with a reply from each rider. PR #8 adds
editable stop preferences, abstention and independent break requests. A vote
cannot confirm reachability. Check the current branch before describing what
works. Offline queuing remains a proposal. Distinguish a stale screen in an open
app from a relaunch without a connection. Test both cases in any offline design.
