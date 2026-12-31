# raise Likhith
A mobile-first, installable personal daily activity tracker. The application is dependency-free: plain HTML, CSS and JavaScript with local-first data persistence. No paid AI services, API keys, Node packages or server are required for daily tracking.

## Features
- Daily dashboard, completion ring, navigation by day, filters, progress bars, sample activities that can all be changed.
- Create custom activities with icons, categories, repeat days, reminders, notes and target types (checkbox, numeric, duration, distance, actual time). Number and time goals support lower or upper boundaries.
- Log actual wake-up time, step counts, water units, duration, distance, and other manual measurements. Use quick-add controls to update a running daily total.
- Edit, pause, resume, reorder and archive activities. Goal edits update today's progress when the measurement type and unit stay the same. Earlier days retain their original goals.
- Calendar history, activity-specific record history, 7/30/90-day completion statistics, perfect-day streaks, mood and journal.
- Personal profile, photo, light/dark/system appearance.
- JSON backup import/export and CSV export.
- PWA manifest, install icons and service worker for offline operation after first online visit.
- Optional Supabase account-based automatic sync and recovery versions.

## Deploy on Vercel (no coding needed)
1. Extract this ZIP. The folder containing `index.html` and `vercel.json` is the project root.
2. Create a new GitHub repository (private is fine). Upload the contents of that folder to the repository root, including the `assets` folder. Commit.
3. Open Vercel, choose to add a new project, and import the GitHub repository.
4. Use the **Other** framework preset (static site), keep root as the folder containing `index.html`, leave build and install commands empty, and use the root directory as output. The included `vercel.json` configures static output and security headers.
5. Deploy. Open its HTTPS URL on the phone.

This source package is not yet deployed to your Vercel account. No Ngrok, Android Studio, APK, or Play Store registration is needed.

### Install on Android
Open the deployed HTTPS URL in Chrome. Tap the three-dot menu and use **Install app** or **Add to Home screen**, depending on browser version. Follow the confirmation. The raise Likhith icon can then launch the app. In the profile you can also choose **Install app**. iOS Safari supports Share → Add to Home Screen.

The first online load is required to cache assets. A PWA is not a native APK; web platform limitations apply.

## Local data, privacy and backup
Data is saved in localStorage under `raise-likhith-data-v1`, on your device/browser for the exact website origin. It persists across normal restarts but can disappear if you clear site data, use private browsing, reset the device, or change the deployment address. It stays local until you enable cloud sync. There is no server login in local-only mode; other people with access to the same unlocked browser profile can see the data. Use Profile → Export backup regularly; import replaces local data after confirmation.

Do not upload your personal JSON backup or credentials to GitHub. The supplied project contains no personal tracking records or keys.

## Optional cloud sync

See the [Supabase Free setup and recovery guide](SUPABASE_SETUP.md). Export JSON on the original browser before linking your tracker.

## Reminders
Reminders are configurable per activity and respect its selected weekdays. Grant browser notification permission under Profile. The app checks due reminders periodically while it is running; it displays a toast and attempts a service-worker notification. Browsers/mobile operating systems may suspend the app or disable timers, so reminders cannot be guaranteed when the app is closed or the phone is sleeping. For critical reminders, use an alarm app. Closed-app push needs additional server-side scheduling and push subscriptions; this version deliberately avoids that infrastructure.

Walking, distance and other wellness measurements are manually entered. This version does not integrate phone sensors or Health Connect. Starter goals are editable examples, not personalized recommendations.

## Local preview and tests
Open `index.html` directly for basic use, or from the project root run:
```
python -m http.server 8000
```
Visit http://localhost:8000. Service workers require HTTPS or localhost.

Core checks: `node tests/core.test.cjs` and `node --check app.js`.

Browser workflow verified: created a custom 45-minute activity, recorded completion, reloaded, confirmed saved data, and inspected the report. Responsive CSS is included, but actual Android home-screen installation and live notifications/cloud backup need device testing after deployment.

## Source files
- index.html, style.css: user interface and responsive layout.
- core.js: schedules, daily records, goals, snapshot history and validation.
- sync.js: reconciliation and device checkpoints.
- app.js: interactions, tracking UI, reminders, profile, backup/restore.
- sw.js, manifest.webmanifest, assets/: app installation and offline shell. Bump the service worker cache version when deploying updates.
- supabase.sql: optional secure cloud backup schema.
- tests/core.test.cjs: dependency-free core tests.

The app uses the bundled DM Sans font under the included SIL Open Font License.

## Monthly and yearly digital reports
Open **Insights → Monthly report / Yearly report** to see a calendar-period review. Select the month or year from the period selector; the current period is marked in progress. Once a month or year closes, its review is available on the next app opening, and the Today dashboard offers a link to the latest completed period. No scheduled server or paid service is necessary.

Reports show completion rate, missed and pending items, perfect days, longest perfect-day streak, days with logged activities, daily/monthly completion charts, individual activity consistency, compatible-unit totals and averages, mood breakdown, reflections count, and an expandable complete ledger. They incorporate historical activity versions, including archived activities. Current periods exclude future dates; today's incomplete items count as pending, not missed.

- **Print / Save PDF:** opens the system print dialog; choose Save as PDF. It includes the complete activity ledger and the report's print layout.
- **Download digital report:** exports a self-contained HTML file with charts, tables and complete ledger, readable offline in a browser.
- **Download CSV:** exports the complete selected-period activity ledger for spreadsheet analysis.
- **Include private notes:** opt in to include saved personal activity notes and journal reflections in the digital/print report, and activity notes in the CSV.

Reports are calculated on demand from your saved local records. They are not sent automatically via email or a closed-app notification. Past reports update if you correct historical entries; download a report at period close if you want to preserve its exact version. Export your JSON data backup regularly.

Additional report tests: `node tests/reports.test.cjs` and `node tests/report-ui.test.cjs`.

## Optional app lock

On the deployed HTTPS site, sign in under Profile > Cloud settings. Save a JSON backup privately first and close older tracker tabs. Go to **Profile > Security & privacy > Set up app lock**. Choose device unlock or password only, save the recovery code somewhere separate, verify your account password, and choose an auto-lock delay. The default is one minute. Each browser profile and website origin has its own lock. The laptop remains unchanged unless you enable it there too.

- Device unlock uses a WebAuthn platform credential with user verification and the PRF extension. The operating system controls fingerprint, face or screen-lock PIN availability. Setup tests the credential before encrypting anything. Use a supported HTTPS domain or localhost for passkeys. A numeric loopback address may work only for password mode. A passkey provider may sync its credential, but the tracker lock setting is never uploaded.
- Account password unlock requires online verification with the original Supabase account. The recovery code also works offline. For email resets add your exact tracker URL to Supabase Authentication > URL Configuration > Redirect URLs. After changing the password, use your passkey or recovery code and disable and re-enable the lock. Changing a password does not decrypt existing offline records. Losing every unlock method leaves only synced data and separate exports recoverable.
- Lock now and auto-lock reload the app. Save open forms first. Sync and browser reminders pause while locked. Timed locks preserve the remaining inactivity window on a normal same-tab reload. Never also permits reloads. Immediate still locks on leaving or reloading. Closing the app, opening another tab or using Lock now requires verification. A one-use ticket lasts up to 15 seconds during navigation. If the browser drops the service worker or cannot complete the handoff, the app asks for verification. Disable the lock in Lock settings to restore ordinary browser storage.
- The tracker, cloud session and IndexedDB sync checkpoints are encrypted locally using XChaCha20-Poly1305 from @noble/ciphers 2.1.1. A random key is wrapped independently for password (PBKDF2-SHA256, 600000 iterations), recovery code and, if enabled, device verification. Account email, project address, lock options and non-sensitive UI preferences remain readable. Use a strong password. This protects records at rest, not an unlocked browser, compromised device, malicious scripts, downloaded exports or Supabase itself. Normal local storage limits apply, including encryption overhead.
- Browser test: install playwright-core outside the site, set NODE_PATH to its node_modules and run `node tests/device-lock.browser.cjs` with Chrome installed. The test uses a virtual authenticator, isolated browser contexts and simulated Supabase Auth.

## Countdowns

On Today, select **Add countdown** below the progress card. Give it a name and choose days from today or a calendar date. The number changes at local midnight. Tap a countdown to edit or delete it. Past dates stay visible until removed. Countdowns do not affect daily goals, streaks or reports.

Existing Supabase users should run the updated supabase.sql once in the same project's SQL Editor to enable countdown sync. Until then, countdowns stay on this device and in JSON backups. Other tracker changes can still sync.
