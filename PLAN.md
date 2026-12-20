# SafeZone Alerts — Project Plan

> Working name. A geofenced emergency alert system for organisations
> (campus, compound, event venue). **Demo / organisational use only — not an
> official government alert system.** Every alert screen carries a
> "DEMO – Organisational Alert" label.

## 1. Goal

An admin draws an area on a map, picks a severity, and sends an alert.
Phones inside that area get an alert within seconds and can reply
"I'm safe". The admin sees delivery and safety status live.

Portfolio angle: a working system **plus** a full QA package (test plan,
automated tests, load test report, device matrix, platform-limitations
analysis).

**Budget: $0.** Built and tested on a Windows PC, an iPhone, and the
Android emulator. No Apple Developer account, no Android phone required.

## 2. Test devices

| Device | How the app runs | What it proves |
|---|---|---|
| **iPhone** | Expo Go (free) | All screens, location, geofence check, live alerts while the app is open (Supabase Realtime) |
| **iPhone** | Home Screen web app (PWA, iOS 16.4+) | Background alerts via Web Push when nothing is open — free, but no loud alarm |
| **Android emulator** (Google Play system image) | Development build via `npx expo run:android` (free, local) | Real Firebase push with app closed, loud full-screen alarm, alarm channel, DND behaviour |
| *Optional later:* used Android phone | Same development build | Real OEM battery-saver behaviour, physical silent switch |

## 3. Scope

### MVP (must have)
- Admin login (admin role only)
- Draw polygon or circle on map → choose severity → write message → send
- Mobile app: register device, share approximate location
- **Delivery path A — Realtime (iPhone + Android, app open):** app listens
  for new alerts and shows the full-screen alert screen with vibration
- **Delivery path B — Push (Android emulator, app closed):** Firebase Cloud
  Messaging data message → Notifee alarm channel, full-screen intent, sound
  past silent (with DND-override permission)
- **Delivery path C — Web Push (iPhone, app closed):** PWA alert page added
  to Home Screen receives a standard notification
- "I'm safe" / "Need help" buttons
- Admin dashboard: sent / delivered / opened / safe counts, live, broken
  down by delivery path
- Alert history

### Later (nice to have)
- Shelter / instructions screen per alert, with map
- Scheduled drills ("this is a test")
- Arabic + English (RTL)
- SMS fallback for unreachable devices
- Native iOS push (needs $99/year Apple Developer account) — documented
  as a known gap, not built
- Test on a real Android phone

### Out of scope
- Cell Broadcast or anything that imitates official alerts
- iOS Critical Alerts (needs Apple approval, not given to demo apps)
- Precise continuous tracking (only coarse location)

## 4. Architecture

```
[Admin Dashboard: Next.js + Leaflet draw]          [PWA alert page /alert]
              │  create alert (area, severity, text)        ▲ Web Push (VAPID)
              ▼                                             │
[Supabase: Postgres + PostGIS, Auth, Realtime, Edge Functions]
   devices(id, platform, channel: realtime|fcm|webpush, push_token / web_push_sub,
           last_location geography, updated_at)
   alerts(id, area geography, severity, message, created_by, created_at)
   deliveries(alert_id, device_id, channel, sent_at, delivered_at, opened_at, status)
   responses(alert_id, device_id, state: safe|help, at)
              │
              │  Edge Function "dispatch-alert":
              │   1. SELECT devices WHERE ST_Covers(alert.area, last_location)
              │   2. insert deliveries rows  → Realtime pushes them to open apps   (path A)
              │   3. FCM data message to Android tokens                           (path B)
              │   4. Web Push to PWA subscriptions                                 (path C)
              ▼
[Expo app]  iPhone (Expo Go) ← Realtime
            Android emulator (dev build) ← Realtime + FCM → Notifee alarm
            └── location updates + delivery / open / safe acks → Supabase
```

Key decisions:
- **One language (TypeScript)** across app, dashboard and functions.
- **PostGIS** does the geofence check server-side: one query, easy to test.
- **Three delivery paths, one dispatch function.** Each delivery row records
  its channel, so the dashboard and QA reports can compare them.
- **Expo Go first, dev build second.** Screens and Realtime run in Expo Go on
  the iPhone. Notifee and FCM need native code, so they live in an Android
  development build built locally on this PC (free).
- **Stale-location rule:** devices whose location is older than N minutes are
  flagged "location unknown" on the dashboard instead of silently skipped.

## 5. Tech stack

| Layer | Choice |
|---|---|
| Mobile | Expo (React Native, TypeScript); Expo Go on iPhone, dev build on emulator |
| Live alerts | Supabase Realtime (`@supabase/supabase-js`) |
| Android push | Firebase Cloud Messaging + `@react-native-firebase/messaging` + Notifee |
| iPhone background | PWA in the Next.js app, Web Push with VAPID keys (`web-push` in an Edge Function) |
| Location | expo-location (+ expo-task-manager on Android dev build) |
| Backend | Supabase: Postgres + PostGIS, Auth, Realtime, Edge Functions |
| Dashboard | Next.js (App Router), Leaflet + leaflet-draw, Tailwind |
| Hosting | Vercel (dashboard + PWA, HTTPS needed for Web Push), Supabase cloud |
| Monitoring | Sentry (free tier) |
| Testing | Jest, React Testing Library, Maestro (emulator E2E), Playwright (dashboard E2E), k6 (load) |
| CI | GitHub Actions: lint, typecheck, unit tests on every PR |

## 6. Phases

Time estimates assume part-time work (~2 hours/day).

### Phase 0 — Setup ✅ mostly done
- [x] JDK 17, Android Studio, EAS CLI, Firebase CLI, GitHub CLI installed
- [x] Repo with `apps/mobile` (Expo) and `apps/dashboard` (Next.js)
- [ ] Android Studio Setup Wizard; set `ANDROID_HOME`
- [ ] Create an emulator: Pixel device, **Google Play** system image
- [ ] Accounts: Expo, Supabase, Firebase, GitHub (`eas login`, `firebase login`, `gh auth login`)
- [ ] **Exit check:** starter app opens on iPhone (Expo Go, Camera app scan)
  and on the emulator (press `a` in the Expo terminal)

### Phase 1 — Live alert end-to-end, app open (3–4 days)
- Supabase project, `devices` and `alerts` tables
- App registers the device and subscribes to new alerts (Realtime)
- Alert screen: severity colour, message, vibration, "I'm safe" / "Need help"
- Insert an alert row by hand in Supabase → alert screen appears
- **Exit check:** alert appears on iPhone and emulator within ~2 s

### Phase 2 — Push + loud alarm on Android emulator (4–6 days)
- Switch Android to a development build (`npx expo run:android`)
- Firebase project, FCM token saved to `devices`
- `dispatch-alert` Edge Function sends FCM data message
- Notifee alarm channel: custom sound, max importance, full-screen intent,
  DND override (with permission)
- Permission onboarding screens explaining *why* each permission is needed
- **Exit check:** emulator app closed and screen locked → alarm sounds and
  shows full-screen

### Phase 3 — Location + geofencing (4–6 days)
- Location updates (foreground on iPhone, background on Android dev build)
- PostGIS area column + `ST_Covers` query inside `dispatch-alert`
- Unit tests: on the boundary, just outside, stale location, huge area
- **Exit check:** emulator location set inside the area (Extended Controls →
  Location) gets the alert; iPhone outside the area does not

### Phase 4 — Admin dashboard (5–7 days)
- Admin auth, map with draw tool, severity picker, message form, confirm
  dialog ("This will alert ~N devices, M with unknown location")
- Live delivery and safety counts, split by delivery path
- Alert history page
- Deploy to Vercel
- **Exit check:** full flow from dashboard to both devices and back

### Phase 5 — iPhone background alerts via Web Push (3–4 days)
- `/alert` PWA page in the dashboard app: manifest, service worker,
  "Add to Home Screen" instructions
- Subscribe to Web Push, save subscription in `devices`
- `dispatch-alert` sends Web Push to subscriptions in the area
- **Exit check:** iPhone locked, nothing open → notification arrives; tapping
  it opens the alert page with "I'm safe"

### Phase 6 — Hardening (3–5 days)
- Retries and idempotency (no duplicate alarms on retry)
- Rate limiting and audit log of who sent what
- Row Level Security on every table
- Sentry in app, dashboard and functions

### Phase 7 — QA package (5–7 days) ← the portfolio centrepiece
See section 7.

### Phase 8 — Polish and present (2–3 days)
- README with architecture diagram, screenshots, demo video showing all
  three delivery paths side by side
- Android APK on a GitHub release; dashboard live on Vercel
- Short write-up: what you tested, what broke, what you fixed, and the
  platform limitations you found

**Total: roughly 7–9 weeks part-time.**

## 7. QA plan (portfolio deliverable)

Documents in `qa/`:
- `test-plan.md` — scope, approach, environments, entry/exit criteria, risks
- `test-cases.md` — manual cases with IDs, steps, expected results
- `device-matrix.md` — results per device × delivery path × phone state
- `platform-limitations.md` — iOS vs Android: what each can and can't do
  without paid entitlements, with evidence (screenshots, timings)
- `load-test-report.md` — k6 results with charts
- `bug-log.md` — real bugs found, severity, fix, retest result

Test areas:

| Area | Examples |
|---|---|
| Functional | Send alert → only in-area devices receive; safe/help response recorded |
| Geofence edges | Point on boundary, 1 m outside, polygon with holes, very large area |
| Timing | Send → alert shown, per delivery path (target < 10 s p95), charted |
| Device states | App open / background / closed; locked; silent; DND on; battery saver |
| Delivery paths | Same alert on Realtime vs FCM vs Web Push: arrival rate and delay |
| Network | Offline then reconnect, slow network (emulator network throttling), airplane mode during send |
| Permissions | Location denied / "while using" only, notifications denied, DND access denied, PWA not added to Home Screen |
| Load | k6: 5,000–10,000 simulated devices in area; dispatch time and error rate |
| Security | Non-admin cannot send; RLS blocks reading other users' data; rate limit works |
| Accessibility | VoiceOver / TalkBack on alert screen, large text, severity colour contrast |

Expected iOS findings to document (these are results, not failures):
- Expo Go only gets alerts while the app is open
- Web Push arrives in the background but cannot play an alarm or bypass
  silent / Focus
- Native background push and Critical Alerts need paid / approved Apple
  entitlements

Automation:
- Jest unit tests: geofence logic, severity mapping, retry logic
- Playwright: dashboard draw-and-send flow
- Maestro on the Android emulator: onboarding, alert screen, "I'm safe" flow
- GitHub Actions runs unit + Playwright on every PR

## 8. Accounts and costs

| Item | Cost |
|---|---|
| Supabase, Firebase, Vercel, Sentry, Expo, GitHub (free tiers) | Free |
| Expo Go on iPhone | Free |
| Android emulator + local dev builds | Free |
| Apple Developer Program | **Not needed** ($99/year, only for native iOS push — out of MVP) |
| Used Android phone | Optional, for real-device Android testing later |

## 9. Risks

| Risk | Mitigation |
|---|---|
| Emulator doesn't show real OEM battery-killing (Xiaomi, Oppo) | Note as untested in device matrix; add a real phone later if possible |
| Emulator push needs a Google Play system image | Create the emulator with "Google Play" in the image name |
| iOS Web Push only works after "Add to Home Screen" | Clear in-page instructions; test case for the not-added state |
| Expo SDK newer than App Store Expo Go supports | Check the version shown in Expo Go; pin SDK if needed |
| Stale locations → missed devices | Show "location unknown" count on dashboard before sending |
| Being mistaken for an official alert | Persistent DEMO label, organisation name in every alert, no government branding |
| Battery drain from location | Coarse, significant-change updates only; measure and report in QA |

## 10. Next step

Finish Phase 0: Android Studio Setup Wizard, create the Google Play
emulator, create the free accounts, and open the starter app on both the
iPhone and the emulator.
