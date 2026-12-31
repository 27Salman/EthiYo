# EthiYo development instructions

EthiYo helps motorcycle and scooter riders coordinate while parked. Who has a recent position? Has the group split? Which stop did everyone agree they can reach?

Salman owns product decisions and approves milestones and merges. Handle development, testing, docs, branches and commits for agreed work. Keep replies short. Explain what riders can verify and disclose what remains untested. Continue the existing project. The primary client is **React Native with Expo and TypeScript** in `mobile/`. Preserve the Next.js client in `web/` and compatibility with its Django API.

## At the start of a session

Read the current handoff below and [mobile instructions](mobile/README.md). Check the working directory, branch, uncommitted changes, recent commits, remote and upstream before editing. Use `git status -sb`, `git branch -vv`, `git log -5 --oneline` and `git remote -v`. Verify the live branch and PR state when online. If offline, identify which facts are local. Respect work already in progress.

@docs/PROJECT_STATE.md

If the folder lacks `mobile/App.tsx` or the expected history, locate the correct checkout before making changes. The original web checkout and earlier rider workshop do not include this app. Never discard changes to switch branches. A new chat gets project files, not a complete transcript of previous sessions.

## Engineering rules

- Start with the rider-visible outcome and a reproducible test. Inspect the relevant call path in [the mobile guide](mobile/README.md#where-to-change-code) and Django. Use the existing API and preserve its error and permission semantics. Include migrations for schema changes.
- Only share GPS after consent. Pause uploads outside the foreground. A position older than 20 seconds or with accuracy worse than 50 m cannot count as reliable. Silence or a missing fix cannot prove a rider is safe or reunited. Stopping uploads, deleting the server position and leaving are separate operations.
- The server decides arrival. Stay inside for at least 15 seconds with reliable readings and distance plus accuracy at most 100 m. Keep check-in at the original checkpoint. Never keep a photo gallery or a location trail.
- Confirm separation only with fresh evidence after the 15-second dwell. Connectivity includes intermediate riders and the 300 m threshold plus both error estimates. A poll alone cannot establish a split.
- Compare maximum straight-line distances for a proposed meetup. Incomplete positions or overlapping uncertainty ranges preclude a recommendation. During a split, host confirmation requires reachability from every current rider. Keep stop preferences, break requests and consent independent.
- Preserve one editable ballot per rider, including abstention. Closing requires every rider to respond. A tie stays open. All abstentions yield no preference. Preserve the original checkpoint.
- This repository is public. Use synthetic rides. Keep credentials, tokens, ride codes, private GPS, photos, databases, logs and local paths out of commits and reviews. Keep the development API private.

## Five fictional riders

Use `/ride-review` for a design review or call an individual project agent on request. Profiles live under [the agents directory](.claude/agents/). Asha hosts, Nikhil challenges alerts, Meera needs breaks, Kiran tests privacy, Zoya checks range and connectivity. Preserve disagreement. If the user wants a discussion, let them participate before resolving the scenario. Role-play provides hypotheses. Only executable checks and actual observations count as test evidence.

## Deliver and hand off

1. For new approved work, branch from the verified commit containing its dependencies. Use a focused branch and target its actual parent in the PR. Avoid duplicate branches for work already underway. Never assume the default branch contains the mobile client.
2. Run the relevant [checks](mobile/README.md#run-the-checks). For shared API changes, run Django, mobile integration and web regressions. Distinguish automated, emulator and physical-device results.
3. Update documentation and [project state](docs/PROJECT_STATE.md) when progress changes. Record confirmed decisions, remaining blockers and one precise next test. Keep history in Git. Do not put a private conversation in a public file.
4. Inspect the diff, stage named files, check `git diff --cached --check` and use the configured Git identity. Push the feature branch and prepare a focused PR when requested as part of delivery. Verify upstream and CI. Leave merges for Salman's explicit approval. Do not force-push.
5. Before switching tools or ending a coding session, report branch, last commit, pending files, checks and next step. Keep a read-only review read-only.
