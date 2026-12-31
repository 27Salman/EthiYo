# Continue EthiYo in Claude Desktop

## First session on Windows

1. Open the Claude desktop app and choose **Code** in the sidebar. Use a Claude account with Code access. Choose the **Local** environment. See [Anthropic's desktop setup guide](https://code.claude.com/docs/en/desktop-quickstart).
2. Choose **Open folder** and select the **EthiYo** repository root. It should contain `CLAUDE.md`, `.claude`, `mobile`, `server` and `web` together. Selecting only the mobile folder leaves out the server and handoff. If the folder is missing, follow the recovery instructions below.
3. For a single working copy, leave **Worktree** off. Confirm the initial branch is `docs/mobile-handoff`. For later sessions resume your current feature branch. If you choose an isolated worktree, save and push its work before archiving it. See [Desktop worktrees](https://code.claude.com/docs/en/desktop#run-a-session-in-its-own-worktree).
4. Use a fresh local Code session. Review the folder trust prompt and keep permission prompts enabled. Claude Code reads [CLAUDE.md](../CLAUDE.md), which imports [project state](PROJECT_STATE.md). You can inspect loaded instructions with `/memory`. See [Claude Code memory](https://code.claude.com/docs/en/memory).
5. Send the following as the first message. It should produce a short status check without editing anything.

```text
/ride-resume
```

If the command is unavailable, use this prompt.

```text
Read CLAUDE.md, docs/PROJECT_STATE.md and mobile/README.md. Verify the checkout,
branch, upstream, recent commits and uncommitted files. Explain what is built,
what was actually tested, and what remains blocked. Recommend one next action.
Do not edit, switch branches, install anything or merge in this review.
```

Expect a mobile-first project, five named reviewers and an Android launch still needing verification at the initial handoff. If Claude describes only a Next.js app, check the selected folder and branch before proceeding.

## Get the first phone running

After the review, send this message.

```text
Help me verify EthiYo on Android using mobile/README.md. Check the current Pixel
emulator and Expo Go state first. Run the isolated launcher, verify that the
EthiYo home screen opens and walk me through creating a test ride. If the
emulator still disconnects, help me use a phone on private Wi-Fi. Preserve
my apps and device data. Report what actually worked. No milestone changes.
```

## Bring the riders into a decision

Use the [project command](../.claude/skills/ride-review/SKILL.md) in Code. Try one prompt at a time.

```text
/ride-review Zoya loses data as the host changes the proposed stop. What should each phone show?
```

```text
Ask rider-kiran and rider-asha to discuss what the host can see after a disconnected rider stops sharing. Let me respond before proposing a fix.
```

| Rider | Bike | Concern |
| --- | --- | --- |
| [Asha](../.claude/agents/rider-asha.md) | Himalayan 450 | Host decisions and missing acknowledgements |
| [Nikhil](../.claude/agents/rider-nikhil.md) | KTM RC 390 | Unnecessary split alerts |
| [Meera](../.claude/agents/rider-meera.md) | Jupiter 125 | Clear and accessible break requests |
| [Kiran](../.claude/agents/rider-kiran.md) | Meteor 350 | Consent during disconnection |
| [Zoya](../.claude/agents/rider-zoya.md) | Revolt RV400 | Range and the last agreed plan |

The [project agents](https://code.claude.com/docs/en/sub-agents) have read-only tools. [Project skills](https://code.claude.com/docs/en/skills) provide the slash commands. If they do not appear, start a fresh local Code session from the repository root. Claude can also read the five profiles and label the responses as role-play. No real rider data is needed.

## Approve and verify one change

Ask for scope, a screen-level acceptance test and trade-offs. Decide which behavior you want. Only after deciding, replace the brackets and send this.

```text
I approve [specific change] for implementation. Verify the dependency branch.
Use a focused feature branch, keep the web client working and run the relevant
checks. Update the docs and project state. Commit, push and open a PR with
test results and a short walkthrough. Wait for my approval before merging.
```

Review the diff and verify the walkthrough. A feature approval and a merge approval are separate decisions.

## End a session without losing progress

1. Before closing a coding session, send the prompt below. For a discussion with no edits, keep a short decision summary for your next prompt.
2. Check the reported branch and commit. If you need another computer to continue, verify that GitHub has the same commit. Uncommitted changes remain only in the local working folder. Avoid editing the same checkout concurrently from two tools.
3. Reopen the same session in the sidebar or select the same folder and feature branch in a new local Code session. Run `/ride-resume`. If files or commits differ, reconcile the discrepancy before editing.
4. The durable record is the checked-in handoff plus Git history. Claude cannot reconstruct an entire earlier chat from the repository. Save any private context separately and share only what is needed.

```text
Before we pause, reconcile docs/PROJECT_STATE.md with what actually changed.
Record decisions I approved, tests run and skipped, unresolved issues and
the next exact action. Remove stale instructions. Keep sensitive details out.
Report the branch, HEAD, upstream, pending files and PR. Tell me what is still
local. Do not merge or discard work.
```

## Recovery and regular chat

If you already have the correct folder, skip cloning. For a fresh copy in a parent folder with no existing EthiYo directory, use PowerShell while the handoff branch exists.

```powershell
git clone --branch docs/mobile-handoff https://github.com/27Salman/EthiYo.git EthiYo
Set-Location EthiYo
git status -sb
```

For a later feature, use its pushed branch instead. If the handoff has been merged and deleted, choose the branch containing both the app and this guide. A ZIP lacks the Git history.

If you only have **Chat**, attach [EthiYo-Desktop.txt](EthiYo-Desktop.txt) and the latest [PROJECT_STATE.md](PROJECT_STATE.md) to the conversation or project. Say “Start the five-rider review.” A single assistant can role-play all five. Attachments are snapshots. Refresh them after changes. Use **Code → Local** for running the project and making Git changes.
