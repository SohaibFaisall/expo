# SafeZone Alerts

> **Demo / organisational alert system — not an official government alert.**

A geofenced emergency alert system for organisations (campus, compound,
event venue). An admin draws an area on a map and sends an alert; phones
inside the area get a loud, full-screen alarm and can reply "I'm safe".

See [PLAN.md](PLAN.md) for scope, architecture and phases.

## Repository layout

| Path | What |
|---|---|
| `apps/mobile` | Expo (React Native, TypeScript) app |
| `apps/dashboard` | Next.js admin dashboard |
| `supabase/` | Database migrations and Edge Functions |
| `qa/` | Test plan, test cases, device matrix, load test reports |

## Prerequisites

- Node.js 22+
- JDK 17 and Android Studio (Android SDK, platform tools, emulator)
- `eas-cli`, `firebase-tools`, GitHub CLI
- A physical Android phone for alarm testing

## Running

```powershell
cd apps/mobile; npx expo start
```

```powershell
cd apps/dashboard; npm run dev
```
