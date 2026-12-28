# 🃏 JOKER HOLD'EM — Balatro-Inspired Multiplayer Texas Hold'em

> **免登录即时联机德州扑克** · Balatro 街机美学 × WePoker 全环牌桌体验 · 运行于 **Google Cloud Run + Firestore Enterprise**

![Stack](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-38bdf8)
![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express%20%2B%20SSE-22c55e)
![Database](https://img.shields.io/badge/Database-Cloud%20Firestore-f59e0b)
![Hosting](https://img.shields.io/badge/Deploy-Google%20Cloud%20Run%20%2F%20AI%20Studio-6366f1)

---

## ✨ Core Features · 核心亮点

- **🚀 Zero-Login Instant Rooms (免登录秒开房)**
  - Create a room or join directly via a 6-character room code or `?room=CODE` invite link.
  - Per-seat cryptographic `seatKey` + server-authoritative Firestore Admin SDK (`firestore.rules` denies all direct client DB reads/writes) prevents hole-card peeking or client tampering.
- **🃏 Balatro × WePoker Full-Ring Table UI (小丑牌美学 × 极简全环桌面)**
  - Supports up to **8 players simultaneously** on both desktop and mobile portrait screens without overlap.
  - Crisp 2-zone playing card typography, 4-color deck toggle, luxury lounge backdrop, custom emoji/cropped photo avatars, and a fixed-height action dock so the table never jumps.
- **🪄 3 Tactical Wish / Prop Cards (三大战术道具卡)**
  - Each player starts with 3 one-time tactical cards usable anytime during an active hand (max 3 held):
    - `👁️ 窥牌卡 (Peek Opponent)`: Secretly inspect 1 unseen hole card of an active opponent.
    - `🔮 预知卡 (Peek Board)`: Privately foresee the next upcoming community card in the deck.
    - `🌟 许愿卡 (Targeted Wish)`: Wish for a specific suit & rank to swap into your hand — if held by another player, the wish fails and the card is destroyed!
- **🎲 Main-Pot Winner Custom Dice Bonus (主池赢家定制摇骰子抽卡)**
  - Only Main Pot winners (`wonMainPot === true`, side-pot-only winners excluded) earn a bonus dice roll to draw 1–2 prop cards (capped at 3 held cards).
  - Choose between **Standard Die (`1..6`)**, **Balanced Die (`2,2,3,4,5,5`)**, or **Gambler Die (`1,1,1,1,7`)** with big/small (+1 card), rare exact number (+2 cards), and Gambler `7` backlash rules.
- **⏱️ 30s Turn Timer, 5× 15s Timebank & Anti-Cheat (30 秒思考计时 + 加时卡 + 防作弊)**
  - Server-synced **30-second** turn timer with **5 Timebank cards** (+15s each) per match and automatic **check / fold** on timeout.
  - **Anti-cheat protections**: server-side `savedPlayerState` prevents leave-and-rejoin card farming; mid-hand rebuys queue into `pendingRebuy` and credit only after hand settlement; rate limiting & strict server deadline checks.
- **🏆 Live Scoreboard & Anytime Rebuy (实时积分榜与随时补码)**
  - Up to **32 hands** per match with real-time net profit rankings, cumulative buy-ins, rebuy audit logs, and departed-player ledger.
- **🔊 Rich Procedural Web Audio SFX (自研 Web Audio 合成音效)**
  - Synthesized card deals, chip clinks, check knocks, all-in drops, wish shimmers, dice rattles, and self-actor SFX deduplication.

---

## 🏗️ Architecture · 技术架构

```text
Browser (React 19 + Vite + Web Audio SFX)
   │  REST API (/api/tables/*) + Server-Sent Events (/api/tables/:code/stream)
   ▼
Google Cloud Run (Node.js 22 + Express — server.js)
   ├─ Authoritative Game Engine (shared/pokerEngine.js)
   ├─ Per-Room SSE Hub & Server-Side Turn Timeout Scheduler
   └─ Firebase Admin SDK (server-only access; firestore.rules blocks all direct client access)
        ▼
Cloud Firestore Enterprise (tables / tableSecrets / messages)
```

---

## 🚀 Run Locally · 本地运行

```bash
# 1. Install dependencies
npm install

# 2. Run poker engine unit tests
npm run test:engine

# 3. Build production frontend
npm run build

# 4. Start full-stack server (serves dist/ + /api/*)
npm start
```

### Environment Variables (Optional)

By default `server.js` reads `firebase-applet-config.json`. You can override them in any environment (including Google AI Studio or Cloud Run):

- `PORT`: HTTP port (default `8080`)
- `GOOGLE_CLOUD_PROJECT`: Google Cloud Project ID
- `FIRESTORE_DATABASE_ID`: Firestore database ID (default `(default)` or value in `firebase-applet-config.json`)

---

## ☁️ Import into Google AI Studio & Publish to `*.ai.studio`

1. Open [Google AI Studio](https://aistudio.google.com/) → **Build** mode.
2. Click `+` in the prompt bar → **Import from GitHub** and select this repository.
3. Link your Google Cloud / Firebase project (with Firestore enabled) or let AI Studio provision one and update `firebase-applet-config.json`.
4. Click **Publish** to deploy to Cloud Run and claim your free `*.ai.studio` subdomain!
