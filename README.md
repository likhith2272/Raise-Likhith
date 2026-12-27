# raise Likhith
A mobile-first, installable personal daily activity tracker. The application is dependency-free: plain HTML, CSS and JavaScript with local-first data persistence. No paid AI services, API keys, Node packages or server are required for daily tracking.

## Features
- Daily dashboard, completion ring, navigation by day, filters, progress bars, sample activities that can all be changed.
- Create custom activities with icons, categories, repeat days, reminders, notes and target types (checkbox, numeric, duration, distance, actual time). Number and time goals support lower or upper boundaries.
- Log actual wake-up time, step counts, water units, duration, distance, and other manual measurements. Use quick-add controls to update a running daily total.
- Edit, pause, resume, reorder and archive activities. Historical records store a goal snapshot; edits do not rewrite old entries, including an entry already saved today.
- Calendar history, activity-specific record history, 7/30/90-day completion statistics, perfect-day streaks, mood and journal.
- Personal profile, photo, light/dark/system appearance.
- JSON backup import/export and CSV export.
- PWA manifest, install icons and service worker for offline operation after first online visit.
- Optional Supabase account-based manual cloud backup and restore.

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
Data is saved in localStorage under `raise-likhith-data-v1`, on your device/browser for the exact website origin. It persists across normal restarts but can disappear if you clear site data, use private browsing, reset the device, or change the deployment address. It is not automatically shared across devices. There is no server login in local-only mode; other people with access to the same unlocked browser profile can see the data. Use Profile → Export backup regularly; import replaces local data after confirmation.

Do not upload your personal JSON backup or credentials to GitHub. The supplied project contains no personal tracking records or keys.

## Optional cloud backup
You do not need Supabase just to use the tracker. If you want to back up and restore across devices:
1. Create a Supabase project and run the included `supabase.sql` in its SQL Editor. This creates a user-owned backups table with row-level access control.
2. In raise Likhith, open Profile → Cloud settings.
3. Enter the project HTTPS URL and its **public anon/publishable key**, never a secret or service-role key.
4. Create an email/password account or sign in. If email confirmation is required, confirm it first.
5. Use **Back up this device** to upload the current snapshot, or **Restore cloud backup** to replace this browser's data with the cloud snapshot.
6. To move phones, sign into the same project/account and restore. Export a local backup before restoring or uploading, because the application uses explicit snapshot replacement, not automatic conflict merging.

Cloud calls connect only to the configured Supabase project, and data is transmitted only when you choose backup. Supabase free-tier limits and policies may change. This optional connection has been implemented but not live-tested against a real Supabase project.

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
