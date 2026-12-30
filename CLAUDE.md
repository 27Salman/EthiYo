# EthiYo

Help a group of motorcycle and scooter riders answer three questions while parked.
Who do we have a recent position for? Are we still together? Where have we agreed to meet?

Salman owns product decisions and approves milestones. Continue the existing app. Keep
updates short, explain what a rider will see and give one way to verify the change.

## Work with the five riders

In Claude Desktop's Code tab, select Local and open the folder containing this
file and `.claude`. Start a fresh session and try one of the prompts below.
The same prompts work when you launch `claude` from this folder in a terminal.

~~~text
/ride-review
/ride-review What if the group votes for a café that one rider cannot reach?
Ask rider-kiran to review what the other phones show after I stop sharing.
Ask rider-meera and rider-asha to discuss a tie over the next stop. Let me propose a compromise.
~~~

The five fictional riders each have a separate voice, bike and reason to disagree.
Use [the shared ride](.claude/skills/ride-review/SKILL.md) to test an idea before building.
For a conversation, delegate to the named riders, preserve their roles across turns
and leave space for the user's reply. Rider feedback generates hypotheses. Verify them against
the code, automated tests and consenting testers. A simulated vote cannot approve work.

For regular Claude Desktop chat, attach [EthiYo-Desktop.txt](docs/EthiYo-Desktop.txt)
to a chat or add it to an EthiYo project's files. Say "Start the five-rider review."
One assistant plays all five roles in this version. It needs no terminal or repository access.

## Start with the checkout

Read `README.md`, run `git status -sb`, check the remote and inspect recent history.
Confirm the base branch and open PRs before deciding what exists. At handoff, the
following work is split across branches. Recheck after merges.

| Area | Where to look | What to preserve |
| --- | --- | --- |
| Checkpoint pilot | `main` | Create or join with a code, opt into foreground GPS, view the live map and roster, arrive, check in, stop sharing, leave or end the ride. Practice uses simulated data. |
| GPS quality | PR #2, `feat/live-tracking` | Show accuracy and age. A delayed reading cannot become fresh just because it arrived now. |
| Phone tests | PR #3, `feat/phone-testing`, based on #2 | A temporary gated HTTPS test with isolated data. Keep it separate from normal local development. |
| Separation | PR #4, `feat/separation-detection`, based on #3 | Confirm a sustained split between groups using reliable fixes. A gap on the map is a straight-line distance. |
| Regrouping | PR #7 merged into `feat/separation-detection` | Compare the checkpoint with a host-pinned stop. Withhold the recommendation when positions are incomplete or distance ranges overlap. Every current rider must say they can reach it before host confirmation. Photo check-in stays at the checkpoint. |
| Stop voting | PR #8, `feat/stop-voting`, based on #4 | One editable preference or abstention per rider. A tie keeps the poll open. Break requests and meetup consent stay separate from the result. |

## Product direction

Use these as design questions for the next approved milestone.

- **Live tracking and separation.** Can riders distinguish a real split from missing
  data, drift, intentional privacy or a locked phone? Silence alone says nothing about safety.
- **Intelligent regrouping.** Can both groups reach a proposed public meeting point?
  The first version compares the longest straight-line distance. Riders must check
  road access, parking, detours and range. A geometric midpoint may be inaccessible.
- **Stop voting.** Distinguish a preference from a necessary break. Explore ties,
  abstentions, late replies and a rider who cannot reach the winning stop.
- **Offline coordination.** Explore showing the last agreed plan with its age, marking
  unsent changes and reconciling retries on reconnect. Never imply live consensus
  without a server acknowledgement. Respect a rider's decision to stop sharing.

## Engineering boundaries

- Trace the mobile flow through `web/app/page.tsx`, `data.ts`, `Map.tsx` and
  `Camera.tsx`. Next.js exports to `web/out`. Django serves it and the API.
  Read `server/rides/views.py`, `models.py`, tests and `tracking.py` where present.
- Keep the server authoritative. The pilot checks arrival over 15 seconds with
  accuracy at most 50 m and distance plus accuracy at most 100 m. Test stale fixes
  and boundary values. Keep the map, copy, API and tests consistent.
- Design interactions for parked use. Keep a readable roster when tiles fail.
  Use real map tiles for the live view and preserve attribution. No bulk tile downloads.
- Use synthetic data for automated tests. Preserve explicit sharing consent, latest
  position only, photo disposal and end-of-ride cleanup. Keep codes, credentials,
  coordinates from real rides, photos, databases and tunnel URLs out of public Git.

## Deliver a change

1. For approved work, branch from updated `main` unless an agreed dependency needs
   a different base. Keep unrelated work and pending PRs separate.
2. Write a reproducible acceptance case and run it on the relevant branch.
   On Windows use `py -3 start.py --test` for Django and `npm.cmd run build` in
   `web` for Next.js. Use `npm.cmd ci` there first on a fresh checkout.
3. For ride changes, serve with `py -3 start.py --build` and follow the browser
   setup in `README.md`. Run `.venv\Scripts\python.exe qa\browser_test.py` from
   the root in another terminal. On the voting branch, add `--five-riders` for
   the split, tie, reconnect, changed vote and meetup. Report real-device testing separately
   and only when performed.
4. Update relevant docs, review the staged diff and use the configured Git identity.
   Push a focused branch, open a PR with checks and limitations, and wait for
   Salman's approval to merge. Avoid force pushes.
