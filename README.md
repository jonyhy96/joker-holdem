# 🃏 JOKER HOLD'EM — AI-Powered Balatro × WePoker Multiplayer Texas Hold'em

> **Play Live**: [https://jokerpoker.ai.studio/](https://jokerpoker.ai.studio/)
>
> **免登录即时联机德州扑克** · Gemini AI 小丑战术教练 × Balatro 街机美学 × WePoker 全环牌桌 · 运行于 **Google AI Studio / Google Cloud Run**

![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-38bdf8)
![AI](https://img.shields.io/badge/AI-Gemini%202.5%20Flash%20%2B%20GTO%20Engine-a855f7)
![Backend](https://img.shields.io/badge/Backend-Node.js%2022%20%2B%20Express%20%2B%20SSE-22c55e)
![Hosting](https://img.shields.io/badge/Live-Google%20AI%20Studio%20%2F%20Cloud%20Run-6366f1)

---

## ✨ What Makes JOKER HOLD'EM Unique · 核心亮点

- **🤖 Gemini AI Joker Coach & Post-Hand Reviewer (`AI 战术参谋 & 毒舌复盘`)**
  - Powered by **Google Gemini (`gemini-2.5-flash`)** with an instant deterministic **GTO Joker Tactical Engine** fallback when no API key is set.
  - **Mid-Hand Tactical Advisor**: Computes pot odds, effective BB depth, hand tier, and custom Wish Card timing using **strictly the requesting player's own hole cards + public board** (100% anti-cheat compliant — never inspects opponents' hidden cards).
  - **Post-Hand Showdown Review**: Delivers witty Balatro-style commentary and actionable poker takeaways after every hand.
- **🪄 3 Tactical Wish / Prop Cards (`三大战术道具卡`)**
  - Every player starts with 3 rare consumables usable anytime during an active hand (max 3 held):
    - `👁️ 窥牌卡 (Peek Opponent)`: Secretly inspect 1 unseen hole card of an active opponent.
    - `🔮 预知卡 (Peek Board)`: Privately foresee the next upcoming community card in the deck.
    - `🌟 许愿卡 (Targeted Wish)`: Wish for a specific suit + rank to swap into your hand — if held by another player, the wish fails and the card is destroyed!
- **🎲 Main-Pot Winner Custom Dice Bonus (`主池赢家定制摇骰子`)**
  - Only Main Pot winners (`wonMainPot === true`, side-pot-only winners excluded) earn a custom dice roll to draw 1–2 prop cards (strictly capped at 3 held).
  - Choose **Standard Die (`1..6`)**, **Balanced Die (`2,2,3,4,5,5`)**, or **Gambler Die (`1,1,1,1,7`)** with big/small (+1 card), rare exact hit (+2 cards), and Gambler `7` backlash rules.
- **🚀 Zero-Login Instant Multiplayer (`免登录 6 位房间码秒开黑`)**
  - Create or join rooms instantly via 6-character codes or `?room=CODE` invite links; fill empty seats with multi-style AI Joker bots (`Tight`, `Balanced`, `Aggressive`, `Tricky`).
  - Up to **8 players simultaneously** on both desktop and mobile portrait viewports with zero overlap, custom emoji/cropped photo avatars, and a fixed-height action dock.
- **⏱️ 30s Server-Synced Timer, 5× 15s Timebank & Anti-Cheat (`倒计时 + 加时卡 + 防作弊`)**
  - Default **30-second** thinking clock synced via server timestamps, **5 Timebank cards** (+15s each), and automatic **check / fold** on timeout.
  - **Server-authoritative anti-cheat**: per-seat cryptographic `seatKey`, `savedPlayerState` preventing leave-and-rejoin card resets, queued mid-hand `pendingRebuy` (credits after hand settlement), duplicate-peek prevention, and API rate limiting.
- **🏆 Live Scoreboard, Anytime Rebuy & Procedural Web Audio SFX**
  - Up to **32 hands** per match with live net-profit leaderboard, rebuy audit logs, and synthesized Web Audio sound effects with self-actor deduplication.

---

## 🏗️ Serverless Architecture · 技术架构

```text
Browser (React 19 + Vite + Procedural Web Audio SFX)
   │  REST API (/api/tables/*) + Real-Time SSE (/api/tables/:code/stream)
   ▼
Google Cloud Run / Google AI Studio (Node.js 22 + Express — server.js)
   ├─ Authoritative Texas Hold'em Engine (shared/pokerEngine.js)
   ├─ Gemini AI Joker Coach + GTO Fallback (shared/aiDealer.js)
   ├─ Per-Room SSE Hub & Server-Side 30s Timeout Scheduler
   └─ Auto-Detect Dual Storage Layer:
        ├─ Cloud Firestore Enterprise (when provisioned in runtime GCP project)
        └─ Real-Time Transactional In-Memory Store (shared/memoryFirestore.js, <2ms SSE)
```

---

## 🚀 Run Locally · 本地一键运行

Works out of the box with **zero cloud setup or credentials required**:

```bash
# 1. Install dependencies
npm install

# 2. Run poker engine unit tests
npm run test:engine

# 3. Build production frontend
npm run build

# 4. Start full-stack server (http://localhost:8080)
# Optional: set GEMINI_API_KEY=your_key to enable live Gemini AI Coach
npm start
```

### Environment Variables (Optional)

- `PORT`: HTTP port (default `8080`)
- `GEMINI_API_KEY`: Enables live Gemini 2.5 Flash responses in the AI Joker Coach (automatically injected on Google AI Studio; falls back gracefully to the built-in GTO Joker Engine if unset)
- `GOOGLE_CLOUD_PROJECT` / `FIRESTORE_DATABASE_ID`: Optional overrides for Cloud Firestore persistence
- `USE_MEMORY_STORE=true`: Force in-memory real-time store
