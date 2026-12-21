<div align="center">

# THE SYSTEM

**A dark-fantasy RPG productivity application that turns daily discipline into measurable progression.**

Complete daily quests, track workouts and study sessions, build habits, allocate attribute points, and advance through Hunter ranks -- all stored locally on your device.

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)

</div>

---

## Overview

The System is a mobile-first, dark-fantasy gamified productivity app. It wraps everyday self-improvement -- workouts, deep study, reading, hydration, sleep, and habit consistency -- inside a structured RPG progression framework.

Every completed activity awards EXP through an idempotent reward ledger, updates six core attributes, advances long-term goals and skill trees, and unlocks higher ranks, titles, and rewards. The app runs in the browser, packages as an Android APK with Capacitor, and keeps all user data locally on the device.

---

## Interface Walkthrough

The following screens illustrate the core flow of the application, moving from the daily dashboard through quest management, attribute analysis, scheduling, the reward economy, and profile configuration.

### 1. Gate -- Hunter Dashboard

The Gate is the primary home screen and command center for each day. It displays your current rank, Capacity Resonance (EXP progress toward the next level), active daily mandate, prioritized trials, and live counters for streak discipline, hydration, and rest. System notifications appear inline at the top of the viewport.

<p align="center">
  <img src="verify-shots/gate.png" alt="Gate - Hunter Dashboard showing Capacity Resonance, daily mandate, active trials, and vitals" width="360" />
</p>

### 2. Quests -- Daily Protocols

The Quests screen organizes daily obligations into time-blocked sections such as Morning Protocols and Afternoon Operations. Each quest card displays its type, difficulty rank, objective progress, and EXP reward. A quick-action button provides direct access to creating new trials.

<p align="center">
  <img src="verify-shots/quests.png" alt="Quests - Daily Protocols organized into morning and afternoon time blocks" width="360" />
</p>

### 3. Stats -- Attribute Matrix

The Stats screen visualizes character growth using a hexagonal radar chart across six attributes: Strength (STR), Agility (AGI), Vitality (VIT), Discipline (DIS), Intelligence (INT), and Focus (FOC). It includes a combined Combat Assessment score, recent stat gain indicators, segmented progress gauges, and controls for spending available stat points.

<p align="center">
  <img src="verify-shots/stats.png" alt="Stats - Attribute Matrix with hexagonal radar chart and stat allocation bars" width="360" />
</p>

### 4. Cycle -- System Control Panel and Challenges

The Cycle screen combines the daily command briefing, scheduled operations, and tiered challenges (Weekly, Monthly, and Personal Record). It also provides quick navigation to the calendar, target goals, and routine planning tools.

<p align="center">
  <img src="verify-shots/cycle.png" alt="Cycle - System Control Panel with daily briefing, scheduled operations, and active challenges" width="360" />
</p>

### 5. Market -- Black Market Shop

The Market is the reward economy where earned EXP can be redeemed for time-limited buffs, focus packs, vitality stabilizers, and covenant items. Items are organized by category, indicate rarity tiers, and display whether your current EXP balance covers the cost.

<p align="center">
  <img src="verify-shots/shop-funded.png" alt="Market - Black Market shop displaying EXP balance and redeemable legendary items" width="360" />
</p>

### 6. Hunter -- Profile and System Settings

The Hunter screen holds the complete character dossier: avatar stage, equipped title, occupation/role, level progress, primary attribute quick-allocation, and shortcuts to the Stat Log, Rank Matrix, Analytics, and Skill Tree. It also centralizes audio, music, haptics, avatar selection, JSON backup/restore, and reset controls.

<p align="center">
  <img src="verify-shots/hunter.png" alt="Hunter - Profile dossier with attributes, record shortcuts, audio settings, and local privacy controls" width="360" />
</p>

---

## Key Features

### Progression and Mechanics
- **Capacity Resonance and Ranks** -- Leveling curve and derived Hunter ranks from E-Rank through S-Rank.
- **Six Core Attributes** -- Strength, Agility, Vitality, Discipline, Intelligence, and Focus with audit logging (`statEngine.ts`).
- **Skill Trees** -- Four trees (Body, Mind, Craft, Will) with prerequisite checks, skill XP leveling, and respec support.
- **Achievements and Dungeon Gates** -- Deterministic achievement catalog (including hidden milestones) and multi-trial boss gates.
- **Idempotent Reward Ledger** -- Synchronous `localStorage`-backed transaction ledger (`rewardLedger.ts`) preventing duplicate rewards.

### Daily Productivity Systems
- **Tasks and Daily Protocols** -- Custom tasks with categories, priorities, difficulty ranks (E to S), deadlines, and recurrence.
- **Habits and Wellness Tracking** -- Streak-tracked habits plus hydration, sleep, and reading trackers.
- **Workout and Study Chambers** -- Custom exercise logging, personal records, stopwatch, and Pomodoro-style focus timer.
- **Goals and Analytics** -- Milestone planning, pacing analysis, conflict detection, and period-over-period performance reports.
- **Journal and Calendar** -- Daily reflections with mood/tags alongside month, week, and agenda calendar views.

### Platform and Data Integrity
- **Local-First Persistence** -- All user data is stored in `localStorage` across logical segments with JSON export/import.
- **Import Guard and Authority Checks** -- Semantic validation of imported backups and central progression validation before state mutations.
- **Smart Notifications** -- In-app banner scheduler with quiet hours, cooldowns, frequency levels, and browser `Notification` API support.
- **Optional Authentication** -- Dynamic Firebase Auth (Google and Email/Password) with a full offline guest mode when unconfigured.
- **Audio and Haptics** -- Self-contained Web Audio API synthesizer for UI and progression cues.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS 4 |
| Icons and Motion | lucide-react, Motion, canvas-confetti |
| Backend / Proxy | Express, Vite middleware (`server.ts`) |
| AI Integration | Google Gemini via `@google/genai` (server-side only) |
| Authentication | Firebase Authentication (optional, Spark plan) |
| Mobile Runtime | Capacitor 8 (Android) |
| Build and Tooling | Vite 8, tsx, Playwright |

---

## Getting Started

### Prerequisites
- Node.js 20 or newer

### Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file from the template:

   ```bash
   cp .env.example .env
   ```

3. Start the development server (Express API proxy + Vite SPA):

   ```bash
   npm run dev
   ```

   The application will be available at `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express server with Vite middleware |
| `npm run build` | Build the production bundle into `dist/` |
| `npm start` | Start the production server |
| `npm run dev:app` | Run Vite alone on port 4173 (without the API proxy) |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run test:v2` | Run the V2 adversarial test suite |

### Environment Variables

All variables are optional. The application runs without them using local storage and offline fallbacks.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-side API key for Gemini-powered assistant and routine generation. Never bundled in the client or APK. |
| `GEMINI_MODEL` | Optional model override (defaults to `gemini-3.8-flash`). |
| `VITE_API_BASE_URL` | HTTPS base URL of the deployed `server.ts` instance for native Android builds. |
| `VITE_FIREBASE_*` | Firebase web configuration for Google and email sign-in. If omitted, the gateway runs in guest mode. |

See [.env.example](.env.example) for the full variable list and [FIREBASE_SETUP.md](FIREBASE_SETUP.md) for authentication setup instructions.

---

## Android Build

```bash
npm run build
npx cap sync android
npx cap open android
```

A prebuilt debug APK is included at the repository root as `TheSystem-Hunter-v2-debug.apk`.

---

## Project Structure

```text
src/
  components/
    screens/        # 24 application screens (Home, Quests, Stats, Cycle, Market, Hunter, etc.)
    common/         # Header, BottomNav, LevelUpModal, notifications, toasts
    boot/           # MonarchSyncScreen boot and re-sync sequence
    auth/           # HunterAuthScreen authentication gateway
    assistant/      # SystemAssistantModal and Arc Reactor visualizer
  context/          # SystemContext global state and progression mutations
  logic/            # Reward ledger, authority checks, analytics, goals, skills, notifications
  services/         # AssistantCore, ToolRegistry, HunterAuth, NotificationService, VoiceEngine
  data/             # Seed JSON/TS definitions and LocalDataManager
  types/            # Shared TypeScript interfaces
  utils/            # NLU fallback, avatar resolver, data transfer, difficulty scaling, sound
  config/           # API base URL and environment helper
server.ts           # Express server with Gemini API proxy and fallback logic
android/            # Capacitor Android project
verify-shots/       # Curated UI screenshots referenced in this README
```

---

## Known Limitations

The AI assistant and routine generator are experimental features:

- Both require a valid server-side `GEMINI_API_KEY` and a reachable `server.ts` instance. Without a key, or inside a standalone Android build without `VITE_API_BASE_URL`, requests fall back to the local NLU or algorithmic routine generator.
- Generated AI responses and tool calls may occasionally be inconsistent.
- Core application features -- quests, tasks, stats, skill trees, shop, journal, workouts, study sessions, notifications, and local auth -- function independently without the AI layer.

---

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm run lint` and `npm run test:v2` before submitting a pull request.
3. Keep changes focused and provide a clear description of the update.

---

## License

No license has been specified for this project. All rights are reserved by the author until a license is added.
