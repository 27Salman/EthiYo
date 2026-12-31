---
name: ride-resume
description: Reconstruct EthiYo mobile progress and the next verification step from this checkout.
disable-model-invocation: true
---

# Resume EthiYo

Perform a read-only orientation. Do not edit files, install packages, switch branches, start services, push or merge.

1. Read `CLAUDE.md`, `docs/PROJECT_STATE.md` and `mobile/README.md`. Confirm that `mobile/App.tsx` and `server/rides/views.py` exist. If missing, identify the folder or branch mismatch.
2. Run `git status -sb`, `git branch -vv`, `git log -5 --oneline`, `git diff --stat` and `git diff --cached --stat`. Check the repository matches 27Salman/EthiYo without printing credentials. Compare HEAD with the actual upstream using a read-only remote lookup when available. If access is unavailable, label remote status unverified.
3. Check current code and test names for the last task. Distinguish completed work, pending edits, baseline test evidence, device observations and proposals. Prefer live checkout evidence over stale notes. Look for all five rider profiles under `.claude/agents/`.
4. Return up to six short bullets covering branch and sync, pending files, tested behavior, five rider names, the blocker and the next concrete check. State any missing evidence. Leave milestone decisions to Salman.
