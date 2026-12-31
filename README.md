# EthiYo 0.1 • Group rides

EthiYo helps motorcycle and scooter riders check who is nearby, detect a split and agree on a reachable stop. The pilot is for parked testing. Never rely on it for emergency coordination or turn-by-turn navigation.

**Continuing development?** Start with the [Claude Desktop walkthrough](docs/CLAUDE_DESKTOP.md), [project state and next check](docs/PROJECT_STATE.md) and [development instructions](CLAUDE.md). The mobile handoff includes the five fictional rider profiles.

## Mobile app

The primary rider app lives in [mobile/](mobile/README.md). It uses React Native and Expo for Android and iOS, with the same Django ride API. To try it on a phone, run `Start-EthiYo-Mobile.cmd` on a trusted private network and scan the QR code with a compatible version of Expo Go. Test rides use a temporary database. [Phone setup and five-rider test](mobile/README.md).

For the Android emulator follow the [Pixel 6a steps](mobile/README.md#pixel-6a-emulator-on-windows). The browser, HTTPS phone tunnel, practice mode and Django admin instructions below apply to the separate web pilot. Run one launcher at a time.

## Web app on Windows with Antigravity

1. Install Git, Node.js 22.12+ or 24 with npm, and Python 3.12 or 3.13 with pip. Open the project folder containing this README in Antigravity.
2. Double-click `Start-EthiYo.cmd` or run `py -3 start.py` in the terminal. If your Python installation has no py launcher, use `python start.py`. The first run downloads the locked npm packages, builds Next.js on your PC, creates a Python virtual environment, installs the backend, and initializes a local SQLite database.
3. Open [EthiYo](http://localhost:8000) in Chrome. Stop the server with Ctrl+C. Press **Simulate arrival** to try the illustrated practice ride. No live position or photo is sent by the practice mode.
4. After edits run `py -3 start.py --build` to rebuild and serve the frontend, or use the development server described below. The local launcher does not publish or push anything.

## Git workflow

Use the included repository history. The stable branch is `main`. For work depending on pending PRs, verify the [branch order](docs/PROJECT_STATE.md#how-the-branches-fit). Preserve existing work and use a focused branch.

1. Check `git status -sb` and the remote. Start from the current dependency branch until all required work lands on main. For a new task on an up-to-date base use `git switch -c feat/your-feature`.
2. Stage relevant files by name, inspect `git diff --cached` and commit one logical change at a time. Use messages such as `fix(api): reject stale location readings`.
3. Run the [mobile checks](mobile/README.md#run-the-checks) for native changes. Test Django and build the web app for shared API changes. Push with `git push -u origin HEAD`. Push further commits to the same branch with `git push`.
4. Open a pull request targeting the verified base. Include test results, remaining limitations and a short manual verification. Wait for Salman’s approval before merging. Avoid force pushes.

Keep local databases, tokens, photos, device logs and virtual environments out of Git.

## Test with real locations

Open [EthiYo](http://localhost:8000/) and choose **New ride**. The initial practice screen uses simulated locations. In **New ride**, the initial map is centered on Kalamassery. It does not locate you automatically. Tap a public meeting spot or select **Use my GPS** to place the shared checkpoint at your current location. Check the orange circle before creating the ride.

Use **Share my location** after joining to send real updates. Two tabs on one device generally report the same position. For a stationary two-device test, connect a phone as described under **Use your Pixel 6a**. For a test away from the laptop, the devices need a shared HTTPS deployment.

If the map shows 403 tiles, check that the browser sends the site origin to OpenStreetMap. Leaflet sets this policy on the tile images only. The local server keeps its same-origin policy for other requests.

## Two phones over HTTPS

Use the optional test launcher for a short ride with trusted testers. Finish the Windows setup first and configure the [ngrok agent](https://ngrok.com/docs/gateway/agent/cli) on this computer. Leave ports 4040 and 8173 available. Never forward port 8000 or the local admin.

From the repository root in PowerShell, install the optional packages once and start a session.

```powershell
.venv\Scripts\python.exe -m pip install -r server/requirements-phone.txt
.venv\Scripts\python.exe server/phone_test.py
```

1. Keep the laptop awake and online. Open `.venv/phone-test.html` on the laptop. Scan the QR code on each phone, or type the HTTPS address. If ngrok shows a [visitor notice](https://ngrok.com/docs/pricing-limits/free-plan-limits), verify that the address matches the card.
2. Enter the 12-digit test access code from the card on both phones. Keep the code private. Use **New ride** on the first phone and **Join ride** on the second with the separate eight-character ride code. Both phones must use the same HTTPS site.
3. While parked, select **Share my location** on both phones. Allow location only when ready. Keep both tabs visible. Compare the two crew lists, test arrival, and verify that **Stop sharing** removes a marker on the other phone.
4. Use **End ride** when finished. Press Ctrl+C in the launcher or remove the generated access card to stop the session early. A session lasts up to two hours. Launch again for a fresh code. Close old test tabs first.

The test uses Waitress on loopback and a separate temporary SQLite database removed on normal shutdown. An interrupted shutdown can leave temporary files behind. Only the access form is public. The client and ride API require a secure session cookie. Admin and demo routes are excluded. The ngrok agent runs with local inspection disabled. [ngrok terminates HTTPS](https://ngrok.com/docs/gateway/endpoints/http) and processes traffic, including any GPS readings and photos you submit. Use test names and public checkpoints. Service quotas apply.

## Test rider separation

Use a live ride with two consenting testers. Pick two public spots roughly 450 m apart in a straight line. While stationary at each spot, enable sharing and keep both screens visible. Allow about 20–30 seconds for fresh readings. Look for **Riders separated**, a dashed line between the nearest riders, and a group number beside each participating rider. The roster distances still refer to the checkpoint. The line shows the gap between riders and does not provide directions.

The server connects two riders when their distance is within 300 m plus both reported GPS errors. A chain of nearby riders counts as one group. When the same split lasts 15 seconds, each participating device must provide a new reading captured and received after that interval. The closest pair across groups determines the displayed gap. Two riders starting far apart can trigger this warning even before they have met.

Regroup within 300 m and check that the warning clears on the next refresh after the new positions arrive. Also try **Stop sharing** on one phone. A reading older than 20 seconds or with an accuracy radius over 50 m is excluded. Membership changes restart confirmation. A missing warning can mean insufficient GPS data. This feature works in the foreground and sends no background notifications.

## Vote on the next stop

After switching to this branch, run `py -3 start.py --build` to apply migrations and rebuild the site. Use **New ride** and **Join ride** in separate sessions. Vote while parked. Voting works without sharing GPS and does not depend on a separation alert.

1. The host selects **Start stop vote**. The original checkpoint is always a choice. Tap a known public stop on the map and name it. Use **Add stop** for up to three alternatives, then **Open vote**. Each number on the ballot matches a purple map pin.
2. Everyone, including the host, selects one stop or **Abstain**. Selecting a different answer replaces the previous one. Each rider sees their own selection and the group totals. A disconnected phone shows the last known vote and must reconnect before answering.
3. **Close vote** becomes available to the host when everyone currently in the ride has answered and there is a single leader. The most votes wins. A tie stays open for changed votes or cancellation. If everyone abstains, closing records no preference. Joining or leaving affects an open vote. Closing freezes the totals and deletes individual ballots.
4. A winner records a preference. The checkpoint and any existing meetup stay in place. During a confirmed split with no current meetup, the host can select **Propose as meetup** for a winning alternative. Everyone must still confirm they can reach it. **Clear result** removes the poll and its pins without removing a proposed meetup.

**Request a break** works independently, even without an open poll. The group sees a count, without names or reasons. **Clear my request** clears only your own request. A vote cannot dismiss it. Like the roster, these updates need a connection and a visible tab.

## Compare a regroup stop

Run `py -3 start.py --build` once after switching to this branch to apply the migration and rebuild the web app. Use two independent browser sessions or the phone setup above. Keep both testers parked.

1. After **Riders separated** appears, the host selects **Compare a stop**, taps a known public place with parking, enters its name and selects **Share proposed stop**. Everyone sees the teal **M** pin. The orange flag stays at the checkpoint.
2. Compare the longest straight-line distance to each place. For example, with one rider at the flag and another 450 m away, a public stop halfway between them could reduce the maximum to 225 m. Check road access, detours, parking, fuel or charging separately. EthiYo has no road routing or charger information.
3. Each rider, including the host, chooses **I can reach it** or **I can’t**. Try declining first. The group sees counts and each rider sees their own answer. A missing or negative reply blocks confirmation. A rider can change their answer before confirmation without sharing GPS.
4. When everyone currently in the ride can reach the stop and the split is still confirmed, the host can select **Confirm meetup**. New arrivals to the ride then see the confirmed plan. Check-in, points and the 100 m zone still belong to the original flag.
5. The host can **Withdraw stop** or **End meetup**, then **Clear for everyone**. This removes the stop and replies. A new proposal starts with no replies. Ending or expiring the ride also clears the plan.

For each place the server finds the farthest rider among reliable positions. It compares the largest distance plus GPS error at one place with the largest distance minus GPS error at the other. If those ranges overlap or any rider lacks a reliable fix, it withholds a recommendation. A lost connection pauses actions on that phone. Losing the split pauses comparison and confirmation. Neither automatically cancels a shared pin or proves everyone is together. Replies record reachability at the time of the answer. They cannot prove everyone has seen a later confirmation.

## Show a real two-session ride

1. Pick **New ride**. Give it a name, enter the checkpoint name and tap the map or choose **Use my GPS**. Use a public location you are comfortable sharing. GPS here sets the shared destination. Your own ongoing location sharing is separate.
2. Choose **Create ride** and copy the eight-character code. In an independent incognito window on the same computer, open the same URL, select **Join ride**, enter a second name and paste the code.
3. Select **Share my location** on the first device and allow location. Keep the page visible. The server receives a fix roughly every 5 seconds and each client refreshes its group every 3 seconds. The map needs internet. If it fails to load, the roster and GPS button can still work.
   The roster shows the age and reported accuracy of fresh GPS readings at the last refresh. After 20 seconds the marker fades and arrival expires until a new arrival is confirmed. The server counts from the earlier of capture and receipt, so delayed uploads cannot extend freshness. If a group refresh fails, all rider markers fade until the connection recovers.

4. Test near the checkpoint while stationary. The server requires a sequence of fresh readings over 15 seconds, each with reported accuracy of 50 m or better and distance plus uncertainty within 100 m. Allow 15–30 seconds for the display. If a laptop gets a broad position estimate, use the Pixel instead. Keep clocks synchronized. A stale reading or a long gap cannot establish arrival.
5. After arrival, **Photo check-in** opens the camera. Review or retake the image, then submit. The other window should show the completed check-in. **Stop sharing** removes your coordinates once the server confirms it. **End ride** on the host deletes all ride records, including points.

## Use your Pixel 6a

Use the Chrome [port forwarding guide](https://developer.chrome.com/docs/devtools/remote-debugging/local-server/). On your own trusted laptop, connect the unlocked Pixel by data cable, enable USB debugging in Developer options, authorize this computer, and open chrome://inspect/#devices on desktop Chrome. Enable USB device discovery. In Port forwarding map device port 8000 to localhost:8000 on your laptop and enable forwarding. Open http://localhost:8000 on the phone. The Pixel and laptop can now act as separate riders. Accept location and camera requests only when needed. Disable forwarding and USB debugging after testing.

This web build relies on an active visible tab. Screen lock, backgrounding, loss of GPS or connectivity can stop updates. This release does not support travelling away from the laptop using USB forwarding.

## Explore in Antigravity

- **web/app/page.tsx** manages the two modes, ride controls and foreground GPS. Start here to trace the buttons.
- **web/app/Map.tsx** displays Leaflet tiles and a 100 m circle. **Illustration.tsx** is a separate practice diagram. **Camera.tsx** captures a frame and stops camera tracks. **data.ts** defines group types and the API helper.
- **server/rides/views.py** contains the location and check-in endpoints. **server/rides/tracking.py** calculates straight-line distance, checks GPS quality and detects separation. The ride stores the current split as rider IDs and a start time. No route history is collected.
- **server/rides/models.py** contains the SQLite tables. One reward per rider record is enforced by a one-to-one relationship. Read **server/rides/tests.py** for examples of invalid submissions.
- The optional standalone demo can be built with `npm run practice` from web from **web/practice.tsx** and shares the same illustration and camera components.

### Editing the frontend

Use Node.js 22.12+ or 24. Keep Django running on port 8000. In a second terminal run these commands from the project root.

```powershell
cd web
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Next.js forwards API requests to Django during development. Stop the dev server before running `npm run build` in web to refresh the local static export on port 8000. Run `npm run practice` to regenerate `EthiYo-Practice.html`. Django runs without automatic reloading, so restart start.py after editing Python.

### Tests

Run `py -3 start.py --test` from the project root for the API tests. Optional browser automation uses synthetic location and camera data, blocks external map tiles and needs the server running on 8000. In another terminal, run the following.

```powershell
.venv\Scripts\python.exe -m pip install playwright
.venv\Scripts\python.exe -m playwright install chromium
.venv\Scripts\python.exe qa\browser_test.py
```

For the five-rider voting and regrouping scenario, run `.venv\Scripts\python.exe qa\browser_test.py --five-riders` with the same server. Five isolated browser sessions simulate a 460 m split. Meera requests a break and abstains. Zoya reconnects and creates a 2–2 tie. Meera changes her vote, giving Hill Café a 3–2 win. Her break request remains active. Zoya can still decline the proposed meetup and Kiran can keep GPS off.

## Scope and data handling

- This is a local single-checkpoint prototype. Do not expose the development server publicly. No real payments, routing, offline navigation, persistent accounts or spoof-proof verification.
- Each tab keeps a guest token in session storage. Closing it can lose host access. Anyone holding the join code can view shared positions and names. Never share your code publicly.
- Only the latest position per participant is stored in server/rides.sqlite3. If you just close the tab, the last position may remain. Stop sharing or end the ride before closing. Abandoned rides expire after 12 hours and are deleted on the next API request. Leaving deletes that participant and their points. Points have no monetary value.
- The server checks freshness and image decodability. It does not verify the scene in a photo, detect forged coordinates or prevent one person joining under another identity. Photo bytes are discarded after validation. The app does not build a gallery.
- Live tiles come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Map requests reveal the viewed area to the provider. Respect its [tile policy](https://operations.osmfoundation.org/policies/tiles/). No prefetching or bulk offline downloads. The demo route is an illustration and has no navigational accuracy.
- Software notices are included under notices. The regular pilot runs locally. Only the optional phone launcher creates an external test endpoint.

## Platform administration

Run `py -3 start.py --admin` once to create your local Django superuser. Enter your own credentials at the prompt. Start the app normally and visit [Django admin](http://127.0.0.1:8000/admin/). The local signing key changes on restart, so sign in again after restarting. No default administrator account ships with this project.

Use the superuser to manage Django staff accounts. For support access, give a staff user only the **view ride** and **view rider** permissions. The admin lists ride summaries with a read-only roster. Guest riders join with a ride code and have no admin access. The screens omit GPS coordinates, invitation codes and credential digests. Ride titles, checkpoint names and participant names may still contain personal information. Keep this local pilot on your own computer.
