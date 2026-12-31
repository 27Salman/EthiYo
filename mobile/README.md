# EthiYo for Android and iOS

React Native, Expo SDK 58 and TypeScript. The native app uses the existing Django API. The Next.js client remains in [web/](../web) with its own launcher.

For a new development session, open the repository root. See [Claude Desktop setup](../docs/CLAUDE_DESKTOP.md) and [the latest project state](../docs/PROJECT_STATE.md).

## Try it on two phones

1. On Windows, install Python 3.12 or 3.13 and Node.js 22.13+ or 24.3+ with npm. On each phone, install [Expo Go](https://expo.dev/go) with SDK 58 support. Keep the phones and PC on the same trusted private Wi-Fi. Leave ports 8000 and 8081 free.
2. Double-click [Start-EthiYo-Mobile.cmd](../Start-EthiYo-Mobile.cmd). The first run installs the locked packages. Keep that window open. Scan the QR code in Expo Go on Android or with the iPhone camera. Allow local network access if prompted.
3. On one phone, choose **Create a ride**. Name the ride and checkpoint, then tap a public place on the map. **Use my GPS for the pin** sets the meeting point. It does not start live sharing. Select **Start ride**.
4. In **Crew**, share the eight-character code privately. On the other phone, select **Join with a code**. Anyone with the code can see names, shared positions and the plan.
5. While parked, tap **Share my location** on both devices and allow precise location. Check **Crew** for the age and accuracy of each position. Tap the expand icon on **Ride** to fit all the pins. Use **Stop sharing** to delete your position. The host can end the ride from **Crew**.

Press Ctrl+C to stop the session. Restarting the launcher creates a fresh database and a new session key. Reload the app on every phone. The web database is separate.

### Network and privacy

The development launcher serves the API over local HTTP and shares a development bundle through Metro. The rotating header in that bundle only guards against accidental requests. Anyone on the network may be able to read or modify traffic. Use test names, public test locations and non-sensitive photos. Never forward the ports, use public Wi-Fi or expose this setup through a tunnel. For private location data or testing across networks, use a separately secured HTTPS API.

If the PC has several network adapters, run `ipconfig` and pass its Wi-Fi IPv4 address from the repository root, for example `.\Start-EthiYo-Mobile.cmd --host 192.168.1.25`. Check that guests can reach the PC on the private network. Avoid opening public firewall access.

For a local Android USB test with an authorized phone and Android platform tools, run the following from the repository root. Open `exp://127.0.0.1:8081` in Expo Go.

```powershell
adb reverse tcp:8000 tcp:8000
adb reverse tcp:8081 tcp:8081
.\Start-EthiYo-Mobile.cmd --host 127.0.0.1
```

## Pixel 6a emulator on Windows

Use a single Android Studio virtual device first. The tested configuration reached the launcher with a Pixel 6a, API 35, Google Play x86_64. Start the device in Device Manager. Wait for the Android home screen. Drag a corner of the emulator window inward to shrink it. Close unused apps normally if Windows is under memory pressure.

In PowerShell at the repository root, check the Android SDK path and device ID. Adjust the path if Android Studio installed its SDK elsewhere.

```powershell
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"
adb devices
```

Choose the serial whose status is `device`. Replace the example serial below if yours differs. Wait for `sys.boot_completed` to print `1`. If the device is offline, wait for it to reconnect before continuing.

```powershell
$serial = 'emulator-5554'
adb -s $serial shell getprop sys.boot_completed
adb -s $serial shell pm path host.exp.exponent
```

An empty package path means Expo Go may still need installing. With the device ready, run the following in the same terminal.

```powershell
adb -s $serial reverse tcp:8000 tcp:8000
adb -s $serial reverse tcp:8081 tcp:8081
adb -s $serial reverse --list
.\Start-EthiYo-Mobile.cmd --host 127.0.0.1
```

Wait for the Expo menu, then press **a** with only the intended Android device connected. Allow the matching Expo Go installation if prompted. If already installed, open `exp://127.0.0.1:8081` manually in Expo Go if needed. Leave the terminal running. Check that **Create a ride** and **Join with a code** appear. Use a public test pin, create a ride and check **Ride**, **Crew** and **Stops**. Android's extended controls can simulate a location. Treat emulator results separately from real outdoor GPS tests.

- **Expo installation interrupted** — stop the launcher with Ctrl+C and recheck the device and package path. If Android is unresponsive, wait or use one physical phone instead. Repeat both reverse commands after a disconnect. No device wipe is needed for these checks.
- **The app opens but cannot connect** — verify both forwards, stop competing servers and reload the project from the current launcher. Restarting it invalidates previous ride sessions.
- **Two phones** — use the private Wi-Fi steps above for both devices with one server. Do not start a separate temporary database for each rider.

## Where to change code

| User action | Native files | Server or verification |
| --- | --- | --- |
| Create, join and resume | [App.tsx](App.tsx), [Home](src/Home.tsx), [API client](src/api.ts), [wire types](src/types.ts) | [Routes](../server/config/urls.py), [views](../server/rides/views.py), [models](../server/rides/models.py) |
| Share, pause, locate a gap | [Ride and Crew](src/Ride.tsx), [ride state](src/useRide.ts), [native map](src/Map.tsx) | [Tracking](../server/rides/tracking.py), [split tests](../server/rides/test_separation.py) |
| Vote, request a break, compare and confirm | [Stops](src/Stops.tsx) | [Voting](../server/rides/voting.py), [regrouping](../server/rides/regrouping.py) |
| Camera and location permissions | [Check-in](src/CheckIn.tsx), [app config](app.config.js) | [Django tests](../server/rides/tests.py) |
| Exercise the app | [Screen tests](tests/screens.test.tsx), [five riders](tests/integration.mjs) | [Temporary server](dev.py), [mobile CI](../.github/workflows/mobile.yml) |

## What to verify

- **Ride** shows a native map, the checkpoint and 100 m arrival circle, crew positions, proposed stops and the closest gap between separated groups. Positions refresh about every three seconds. While enabled, GPS samples are requested about every five seconds in the foreground. Backgrounding pauses updates and returning resumes them. A saved session can restore the ride on relaunch with sharing off. Closing the app alone can leave a last position on the server.
- **Crew** distinguishes missing, weak and old GPS data. A sustained split requires reliable readings from both sides after 15 seconds. The server accounts for accuracy and links riders within 300 m. These distances are straight-line estimates.
- **Stops** lets the host add up to three alternatives to the checkpoint. Every rider can vote, change a vote, abstain or request a break. A vote cannot move the checkpoint. During a confirmed split, compare a stop with the checkpoint and get a separate reachability reply from everyone before confirming a meetup. Check road access independently.
- **Photo check-in** becomes available at the original checkpoint after 15 seconds of reliable arrival readings. Preview a fresh camera photo and submit it for points. The server validates the JPEG and discards it.
- **Connection loss** marks old data, blocks coordination changes and retries when the app is active. Stopping sharing offline retries position removal while the app stays open. Wait for removal confirmation. Offline synchronization, background tracking and turn-by-turn guidance are outside this build.

## Run the checks

From the repository root in PowerShell, use the same environment as the Windows launcher.

```powershell
.\Start-EthiYo-Mobile.cmd --setup
npm.cmd --prefix mobile run typecheck
npm.cmd --prefix mobile test
.\.venv\Scripts\python.exe mobile/dev.py --test
npm.cmd --prefix mobile run bundle -- --max-workers 2
```

For changes to the shared API, also run these from the root. The web build uses the existing Next.js client. Use `npm.cmd --prefix web ci` on a fresh checkout or after the lockfile changes.

```powershell
.\.venv\Scripts\python.exe server/manage.py check
.\.venv\Scripts\python.exe server/manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe server/manage.py test rides
npm.cmd --prefix web run build
```

On other platforms use `python3 mobile/dev.py --setup` and `.venv/bin/python mobile/dev.py --test`. Use `npm` in place of `npm.cmd`.

The screen tests stub native hardware. The loopback integration test runs the real mobile API client against an isolated Django server. Asha hosts, Nikhil and Asha choose Hill Café, Meera abstains and requests a break, and Kiran and Zoya choose River Gate. Meera breaks the tie. Kiran initially declines the meetup. The test verifies a sustained split, unanimous acceptance, a synthetic JPEG check-in, location deletion and ride termination.

A bundle export checks both platforms. Hardware GPS, camera permissions, map rendering, background transitions and QR pairing still need device testing. A store build needs a deployed HTTPS origin in `EXPO_PUBLIC_API_URL`, an Android Maps key restricted to the signed app in `GOOGLE_MAPS_ANDROID_KEY`, and platform signing. See [Expo's native maps setup](https://docs.expo.dev/versions/latest/sdk/map-view/). Keep signing material and local environment files outside Git.
