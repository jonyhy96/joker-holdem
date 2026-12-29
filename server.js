import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  BOT_ROSTER,
  INITIAL_TIMEBANK_CARDS,
  INTER_HAND_COOLDOWN_MS,
  MAX_WISH_CARDS,
  applyPlayerAction,
  applyTimebankCard,
  applyTurnTimeout,
  applyWinnerDiceRoll,
  applyWishCard,
  createInitialWishCards,
  decideBotAction,
  evaluateHand,
  generateRoomCode,
  getTotalWishCards,
  startNewHand,
} from './shared/pokerEngine.js';

import { createMemoryFirestore } from './shared/memoryFirestore.js';
import { generateAiCoachAnalysis, isGeminiConfigured } from './shared/aiDealer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : {};

let db = null;
let storageMode = 'initializing';
let storageDetail = '';

async function detectGcpRuntimeProject() {
  const envProj = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';
  if (envProj) return envProj.trim();
  try {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/project/project-id',
      {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: AbortSignal.timeout(600),
      }
    );
    if (res.ok) return (await res.text()).trim();
  } catch {
    // Not running on GCP or metadata server unreachable
  }
  return '';
}

async function initDatabase() {
  if (process.env.USE_MEMORY_STORE === 'true') {
    db = createMemoryFirestore();
    storageMode = 'memory';
    storageDetail = 'env-forced';
    console.log(`[storage] mode=${storageMode} (${storageDetail})`);
    return;
  }

  const runtimeProject = await detectGcpRuntimeProject();
  const hasExplicitCreds = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);

  if (!runtimeProject && !hasExplicitCreds) {
    db = createMemoryFirestore();
    storageMode = 'memory';
    storageDetail = 'local-no-gcp-credentials';
    console.log(`[storage] mode=${storageMode} (${storageDetail})`);
    return;
  }

  // Never cross-project into firebase-applet-config.json when deployed inside a DIFFERENT GCP project
  // (such as Google AI Studio's managed Cloud Run project).
  const isSameProject =
    Boolean(runtimeProject) &&
    Boolean(firebaseConfig.projectId) &&
    runtimeProject === firebaseConfig.projectId;
  const targetProjectId = runtimeProject || firebaseConfig.projectId || undefined;
  const targetDbId =
    process.env.FIRESTORE_DATABASE_ID ||
    (isSameProject ? firebaseConfig.firestoreDatabaseId : '(default)') ||
    '(default)';

  try {
    const adminApp =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp(targetProjectId ? { projectId: targetProjectId } : {});
    const candidateDb = getFirestore(adminApp, targetDbId);

    // Probe Firestore access with a short timeout; gracefully fall back if DB is not provisioned or denied
    await Promise.race([
      candidateDb.collection('tables').limit(1).get(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Firestore probe timed out')), 2500)
      ),
    ]);

    db = candidateDb;
    storageMode = 'firestore';
    storageDetail = `${targetProjectId || 'default'}/${targetDbId}`;
    console.log(`[storage] mode=${storageMode} (${storageDetail})`);
  } catch (err) {
    db = createMemoryFirestore();
    storageMode = 'memory';
    storageDetail = `fallback:${String(err?.message || err).slice(0, 90)}`;
    console.warn(`[storage] Firestore unavailable (${storageDetail}); using real-time in-memory store`);
  }
}

const dbReadyPromise = initDatabase();

const app = express();
app.use(express.json({ limit: '128kb' }));

// Ensure storage layer is initialized before handling any API or SSE route
app.use('/api/', async (_req, _res, next) => {
  try {
    await dbReadyPromise;
    next();
  } catch (err) {
    next(err);
  }
});

// Lightweight anti-flood rate limiter for state-mutating API calls
const rateBuckets = new Map();
app.use('/api/', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const ip =
    String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
      .split(',')[0]
      .trim();
  const key = `${ip}:${req.path}`;
  const now = Date.now();
  const windowMs = 2000;
  const maxHits = 25;
  let bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 1, resetAt: now + windowMs };
    rateBuckets.set(key, bucket);
  } else {
    bucket.count += 1;
    if (bucket.count > maxHits) {
      return res.status(429).json({ error: '操作过于频繁，请稍候再试' });
    }
  }
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  return next();
});

function sanitizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function sanitizePlayerId(raw) {
  const clean = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  return clean.length >= 6 ? clean : '';
}

function sanitizeNickname(raw, fallback = '牌手') {
  const clean = String(raw || '').trim().slice(0, 20);
  return clean || fallback;
}

function sanitizeAvatar(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Allow client-compressed raster image data URIs (JPEG/PNG/WebP, max ~24KB)
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 26_000 ? trimmed : '';
  }
  // Otherwise allow short emoji / symbol avatars
  const clean = trimmed.replace(/[<>"'&]/g, '').slice(0, 12);
  return clean;
}

function generateSeatKey() {
  return crypto.randomBytes(16).toString('hex');
}

function pickOpenSeatIndex(seats, maxPlayers) {
  const used = new Set(seats.map((s) => s.seatIndex));
  for (let i = 0; i < maxPlayers; i++) {
    if (!used.has(i)) return i;
  }
  return -1;
}

function verifySeatAccess(secret, playerId, seatKey) {
  if (!secret || !playerId || !seatKey) return false;
  const expected = secret.seatKeys && secret.seatKeys[playerId];
  if (!expected || typeof expected !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(String(seatKey));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function buildPrivateHandForPlayer(table, secret, playerId) {
  if (!table || !secret || !playerId) return null;
  const cards = (secret.holeCardsByUid && secret.holeCardsByUid[playerId]) || [];
  const evaluation =
    cards.length > 0 ? evaluateHand([...cards, ...(table.communityCards || [])]) : null;
  const wishIntel =
    (secret.wishIntelByUid && secret.wishIntelByUid[playerId]) || {
      peekedOpponents: {},
      peekedBoard: null,
    };
  return {
    tableId: table.code,
    handNumber: table.handNumber || 0,
    cards,
    evaluation,
    wishIntel,
    updatedAt: table.updatedAt || Date.now(),
  };
}

function serializeMessages(docs) {
  return docs
    .map((d) => {
      const data = d.data();
      const ts =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Number(data.createdAt) || Date.now();
      return {
        id: d.id,
        tableId: data.tableId,
        ownerId: data.ownerId,
        senderName: data.senderName,
        text: data.text,
        kind: data.kind || 'chat',
        createdAt: ts,
      };
    })
    .reverse();
}

// ============================================================================
// Real-Time Room SSE Hub (backed directly by Firestore onSnapshot)
// ============================================================================

const roomHubs = new Map();

function getOrCreateHub(code) {
  let hub = roomHubs.get(code);
  if (hub) {
    if (hub.cleanupTimer) {
      clearTimeout(hub.cleanupTimer);
      hub.cleanupTimer = null;
    }
    return hub;
  }

  hub = {
    code,
    clients: new Set(),
    table: null,
    tableLoaded: false,
    secret: null,
    messages: [],
    unsubTable: null,
    unsubSecret: null,
    unsubMessages: null,
    cleanupTimer: null,
    timeoutTimer: null,
    timeoutInFlight: false,
  };

  const broadcastState = () => {
    if (!hub.tableLoaded) return;
    for (const client of hub.clients) {
      sendClientSnapshot(client, hub);
    }
  };

  const tableRef = db.collection('tables').doc(code);
  const secretRef = db.collection('tableSecrets').doc(code);
  const msgQuery = tableRef.collection('messages').orderBy('createdAt', 'desc').limit(40);

  hub.unsubTable = tableRef.onSnapshot(
    (snap) => {
      hub.tableLoaded = true;
      hub.table = snap.exists ? snap.data() : null;
      scheduleTurnTimeout(hub);
      broadcastState();
    },
    (err) => console.error(`Table snapshot error [${code}]:`, err.message)
  );

  hub.unsubSecret = secretRef.onSnapshot(
    (snap) => {
      hub.secret = snap.exists ? snap.data() : null;
      broadcastState();
    },
    (err) => console.error(`Secret snapshot error [${code}]:`, err.message)
  );

  hub.unsubMessages = msgQuery.onSnapshot(
    (snap) => {
      hub.messages = serializeMessages(snap.docs);
      for (const client of hub.clients) {
        writeSse(client.res, 'messages', { messages: hub.messages });
      }
    },
    (err) => console.error(`Messages snapshot error [${code}]:`, err.message)
  );

  roomHubs.set(code, hub);
  return hub;
}

function scheduleTurnTimeout(hub) {
  if (!hub) return;
  if (hub.timeoutTimer) {
    clearTimeout(hub.timeoutTimer);
    hub.timeoutTimer = null;
  }
  const table = hub.table;
  if (!table || table.status !== 'playing') return;
  const activeSeat = (table.seats || []).find((s) => s.seatIndex === table.activeSeatIndex);
  if (!activeSeat || activeSeat.isBot) return;
  const deadline = Number(table.turnDeadline) || 0;
  if (!deadline) return;

  const delayMs = Math.max(150, deadline - Date.now() + 250);
  hub.timeoutTimer = setTimeout(() => {
    hub.timeoutTimer = null;
    executeServerTurnTimeout(hub.code).catch((err) => {
      console.error(`Auto timeout error [${hub.code}]:`, err.message);
    });
  }, delayMs);
}

async function executeServerTurnTimeout(code) {
  const hub = roomHubs.get(code);
  if (hub?.timeoutInFlight) return null;
  if (hub) hub.timeoutInFlight = true;
  try {
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);
    return await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) return null;
      const existingSecret = secretSnap.data();
      const out = applyTurnTimeout(tableSnap.data(), existingSecret, Date.now());
      if (!out.timedOut) return out;
      out.secret.seatKeys = existingSecret.seatKeys || {};
      out.secret.savedPlayerState = existingSecret.savedPlayerState || {};
      tx.set(tableRef, out.table);
      tx.set(secretRef, out.secret);
      return out;
    });
  } finally {
    if (hub) hub.timeoutInFlight = false;
  }
}

function scheduleHubCleanup(code) {
  const hub = roomHubs.get(code);
  if (!hub || hub.clients.size > 0) return;
  hub.cleanupTimer = setTimeout(() => {
    const current = roomHubs.get(code);
    if (!current || current.clients.size > 0) return;
    if (current.timeoutTimer) {
      clearTimeout(current.timeoutTimer);
      current.timeoutTimer = null;
    }
    current.unsubTable?.();
    current.unsubSecret?.();
    current.unsubMessages?.();
    roomHubs.delete(code);
  }, 15_000);
}

function writeSse(res, eventName, payload) {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // Client socket already closed
  }
}

function sendClientSnapshot(client, hub) {
  if (!hub.tableLoaded) return;
  if (!hub.table) {
    writeSse(client.res, 'closed', { code: hub.code });
    return;
  }
  const authorized = verifySeatAccess(hub.secret, client.playerId, client.seatKey);
  const myHand = authorized
    ? buildPrivateHandForPlayer(hub.table, hub.secret, client.playerId)
    : null;
  writeSse(client.res, 'state', {
    table: hub.table,
    myHand,
    serverTime: Date.now(),
  });
}

// ============================================================================
// REST + SSE Endpoints (No Login Required — Room Code + Per-Seat Key)
// ============================================================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'joker-holdem',
    storage: storageMode,
    aiCoach: isGeminiConfigured() ? 'gemini' : 'engine',
    ts: Date.now(),
  });
});

app.get('/api/tables', async (_req, res) => {
  try {
    const snap = await db
      .collection('tables')
      .where('isPublic', '==', true)
      .limit(20)
      .get();
    const tables = snap.docs
      .map((d) => {
        const t = d.data();
        return {
          code: t.code,
          name: t.name,
          hostName: t.hostName,
          status: t.status,
          smallBlind: t.smallBlind,
          bigBlind: t.bigBlind,
          startingChips: t.startingChips,
          maxPlayers: t.maxPlayers,
          maxHands: t.maxHands || 32,
          handNumber: t.handNumber || 0,
          seatCount: Array.isArray(t.seats) ? t.seats.length : 0,
          updatedAt: t.updatedAt || 0,
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return res.json({ tables });
  } catch (err) {
    console.error('List tables error:', err);
    return res.status(500).json({ error: '加载公开牌桌失败' });
  }
});

app.post('/api/tables', async (req, res) => {
  try {
    const {
      playerId: rawPlayerId,
      nickname = '',
      avatar: rawAvatar = '',
      name = '好友德州局',
      smallBlind = 10,
      bigBlind = 20,
      startingChips = 2000,
      maxPlayers = 6,
      maxHands = 32,
      isPublic = true,
      botCount = 0,
    } = req.body || {};

    const playerId = sanitizePlayerId(rawPlayerId) || `p_${crypto.randomBytes(8).toString('hex')}`;
    const displayName = sanitizeNickname(nickname, `牌手${playerId.slice(-4).toUpperCase()}`);
    const cleanAvatar = sanitizeAvatar(rawAvatar);
    const cleanName = String(name).trim().slice(0, 40) || '好友德州局';
    const sb = Math.max(5, Math.min(5000, Math.floor(Number(smallBlind) || 10)));
    const bb = Math.max(sb * 2, Math.min(10000, Math.floor(Number(bigBlind) || sb * 2)));
    const chips = Math.max(bb * 10, Math.min(1_000_000, Math.floor(Number(startingChips) || 2000)));
    const maxP = Math.max(2, Math.min(8, Math.floor(Number(maxPlayers) || 6)));
    const maxH = Math.max(1, Math.min(32, Math.floor(Number(maxHands) || 32)));
    const botsToAdd = Math.max(0, Math.min(maxP - 1, Math.floor(Number(botCount) || 0)));

    let code = generateRoomCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await db.collection('tables').doc(code).get();
      if (!existing.exists) break;
      code = generateRoomCode();
    }

    const now = Date.now();
    const seatKey = generateSeatKey();

    const seats = [
      {
        uid: playerId,
        name: displayName,
        avatar: cleanAvatar,
        seatIndex: 0,
        chips,
        totalBuyIn: chips,
        rebuyCount: 0,
        rebuyTotal: 0,
        bet: 0,
        totalBet: 0,
        inHand: false,
        folded: false,
        allIn: false,
        hasActed: false,
        isBot: false,
        wishCards: createInitialWishCards(),
        timebankCards: INITIAL_TIMEBANK_CARDS,
        pendingRebuy: 0,
        lastAction: '已入座',
        lastActionKind: '',
        revealedCards: [],
        handRankName: '',
        handScore: 0,
        winAmount: 0,
        roleBadge: '',
      },
    ];

    for (let i = 0; i < botsToAdd; i++) {
      const bot = BOT_ROSTER[i % BOT_ROSTER.length];
      seats.push({
        uid: `${bot.id}_${code}_${i}`,
        name: bot.name,
        avatar: bot.avatar,
        botStyle: bot.style,
        tagline: bot.tagline,
        seatIndex: i + 1,
        chips,
        totalBuyIn: chips,
        rebuyCount: 0,
        rebuyTotal: 0,
        bet: 0,
        totalBet: 0,
        inHand: false,
        folded: false,
        allIn: false,
        hasActed: false,
        isBot: true,
        wishCards: { peek_opponent: 0, peek_board: 0, swap_card: 0 },
        timebankCards: 0,
        pendingRebuy: 0,
        lastAction: bot.tagline,
        lastActionKind: '',
        revealedCards: [],
        handRankName: '',
        handScore: 0,
        winAmount: 0,
        roleBadge: '',
      });
    }

    const tableDoc = {
      code,
      name: cleanName,
      hostId: playerId,
      hostName: displayName,
      isPublic: Boolean(isPublic),
      status: 'waiting',
      street: 'waiting',
      smallBlind: sb,
      bigBlind: bb,
      startingChips: chips,
      maxPlayers: maxP,
      maxHands: maxH,
      matchFinished: false,
      matchRankings: [],
      rebuyLog: [],
      departedLedger: [],
      handNumber: 0,
      pot: 0,
      currentBet: 0,
      minRaise: bb,
      dealerIndex: -1,
      activeSeatIndex: -1,
      playerIds: [playerId],
      seats,
      communityCards: [],
      pots: [],
      winners: [],
      lastEvent: null,
      actionLog: [
        {
          id: `${now}_init`,
          text: `${displayName} 创建了牌桌「${cleanName}」（3 张许愿卡 · 5 张加时卡 · 30秒思考）`,
          type: 'hand',
          ts: now,
        },
      ],
      showdownAt: 0,
      turnDurationMs: 0,
      turnDeadline: 0,
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(db.collection('tables').doc(code), tableDoc);
    batch.set(db.collection('tableSecrets').doc(code), {
      tableId: code,
      handNumber: 0,
      deck: [],
      holeCardsByUid: {},
      wishIntelByUid: {},
      savedPlayerState: {},
      seatKeys: { [playerId]: seatKey },
      updatedAt: now,
    });
    await batch.commit();

    return res.status(201).json({
      code,
      playerId,
      seatKey,
      table: tableDoc,
      myHand: null,
      serverTime: Date.now(),
    });
  } catch (err) {
    console.error('Create table error:', err);
    return res.status(500).json({ error: err.message || '创建牌桌失败' });
  }
});

app.post('/api/tables/:code/join', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    if (code.length < 4) {
      return res.status(400).json({ error: '请输入有效的房间码' });
    }
    const rawPlayerId = req.body?.playerId;
    const existingSeatKey = req.body?.seatKey || '';
    const playerId = sanitizePlayerId(rawPlayerId) || `p_${crypto.randomBytes(8).toString('hex')}`;
    const displayName = sanitizeNickname(
      req.body?.nickname,
      `牌手${playerId.slice(-4).toUpperCase()}`
    );
    const hasAvatarField = req.body && Object.prototype.hasOwnProperty.call(req.body, 'avatar');
    const cleanAvatar = sanitizeAvatar(req.body?.avatar || '');

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const result = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error(`找不到房间 ${code}，请检查房间码`), { status: 404 });
      }

      const table = snap.data();
      const secret = secretSnap.exists
        ? secretSnap.data()
        : {
            tableId: code,
            handNumber: 0,
            deck: [],
            holeCardsByUid: {},
            wishIntelByUid: {},
            savedPlayerState: {},
            seatKeys: {},
          };
      if (!secret.seatKeys) secret.seatKeys = {};
      if (!secret.savedPlayerState) secret.savedPlayerState = {};

      const existingSeat = table.seats.find((s) => s.uid === playerId);
      if (existingSeat) {
        if (verifySeatAccess(secret, playerId, existingSeatKey)) {
          let dirty = false;
          if (req.body?.nickname && displayName && existingSeat.name !== displayName) {
            existingSeat.name = displayName;
            if (table.hostId === playerId) table.hostName = displayName;
            dirty = true;
          }
          if (hasAvatarField && cleanAvatar !== (existingSeat.avatar || '')) {
            existingSeat.avatar = cleanAvatar;
            dirty = true;
          }
          if (dirty) {
            table.updatedAt = Date.now();
            tx.set(tableRef, table);
          }
          return {
            table,
            playerId,
            seatKey: existingSeatKey,
            myHand: buildPrivateHandForPlayer(table, secret, playerId),
          };
        }
        throw Object.assign(new Error('座位凭证失效，请刷新页面重新入座'), { status: 403 });
      }

      const openIndex = pickOpenSeatIndex(table.seats, table.maxPlayers);
      if (openIndex === -1) {
        throw Object.assign(new Error('该牌桌已满员'), { status: 400 });
      }

      // Anti-cheat: restore previously remaining Wish & Timebank cards if player left and rejoined
      const saved = secret.savedPlayerState[playerId];
      const restoredWishCards = saved?.wishCards
        ? {
            peek_opponent: Math.max(0, Math.floor(Number(saved.wishCards.peek_opponent) || 0)),
            peek_board: Math.max(0, Math.floor(Number(saved.wishCards.peek_board) || 0)),
            swap_card: Math.max(0, Math.floor(Number(saved.wishCards.swap_card) || 0)),
          }
        : createInitialWishCards();
      const restoredTimebank =
        saved && Number.isFinite(Number(saved.timebankCards))
          ? Math.max(0, Math.min(INITIAL_TIMEBANK_CARDS, Math.floor(Number(saved.timebankCards))))
          : INITIAL_TIMEBANK_CARDS;

      const now = Date.now();
      const newSeatKey = generateSeatKey();
      const newSeat = {
        uid: playerId,
        name: displayName,
        avatar: cleanAvatar,
        seatIndex: openIndex,
        chips: table.startingChips,
        totalBuyIn: table.startingChips,
        rebuyCount: 0,
        rebuyTotal: 0,
        bet: 0,
        totalBet: 0,
        inHand: false,
        folded: table.status === 'playing',
        allIn: false,
        hasActed: false,
        isBot: false,
        wishCards: restoredWishCards,
        timebankCards: restoredTimebank,
        pendingRebuy: 0,
        lastAction: table.status === 'playing' ? '观战中（下局加入）' : '已入座',
        lastActionKind: '',
        revealedCards: [],
        handRankName: '',
        handScore: 0,
        winAmount: 0,
        roleBadge: '',
      };

      table.seats = [...table.seats, newSeat].sort((a, b) => a.seatIndex - b.seatIndex);
      table.playerIds = [...new Set([...(table.playerIds || []), playerId])];
      table.actionLog = [
        ...(table.actionLog || []),
        { id: `${now}_join`, text: `${displayName} 加入了牌桌`, type: 'info', ts: now },
      ].slice(-24);
      table.updatedAt = now;

      secret.seatKeys[playerId] = newSeatKey;
      secret.updatedAt = now;

      tx.set(tableRef, table);
      tx.set(secretRef, secret);

      return {
        table,
        playerId,
        seatKey: newSeatKey,
        myHand: null,
      };
    });

    return res.json({ code, ...result, serverTime: Date.now() });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || '加入牌桌失败' });
  }
});

// Update seated player's nickname and/or avatar in real time (synced to whole table via SSE)
app.post('/api/tables/:code/profile', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const hasNickname = req.body && Object.prototype.hasOwnProperty.call(req.body, 'nickname');
    const hasAvatar = req.body && Object.prototype.hasOwnProperty.call(req.body, 'avatar');

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const updated = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      requireValidSeat(secretSnap.data(), playerId, seatKey);

      const table = snap.data();
      const seat = table.seats.find((s) => s.uid === playerId && !s.isBot);
      if (!seat) {
        throw Object.assign(new Error('你当前不在牌桌中'), { status: 403 });
      }

      const oldName = seat.name;
      if (hasNickname) {
        const cleanName = sanitizeNickname(req.body.nickname, '');
        if (!cleanName) {
          throw Object.assign(new Error('昵称不能为空'), { status: 400 });
        }
        seat.name = cleanName;
        if (table.hostId === playerId) {
          table.hostName = cleanName;
        }
        for (const w of table.winners || []) {
          if (w.uid === playerId) w.name = cleanName;
        }
      }
      if (hasAvatar) {
        seat.avatar = sanitizeAvatar(req.body.avatar);
      }

      const now = Date.now();
      if (hasNickname && seat.name !== oldName) {
        table.actionLog = [
          ...(table.actionLog || []),
          { id: `${now}_prof`, text: `🪪 ${oldName} 更名为 ${seat.name}`, type: 'info', ts: now },
        ].slice(-24);
      }
      table.updatedAt = now;
      tx.set(tableRef, table);
      return table;
    });

    return res.json({ table: updated });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '修改资料失败' });
  }
});

app.get('/api/tables/:code/state', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.query.playerId);
    const seatKey = String(req.query.seatKey || '');

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);
    const [tableSnap, secretSnap, msgSnap] = await Promise.all([
      tableRef.get(),
      secretRef.get(),
      tableRef.collection('messages').orderBy('createdAt', 'desc').limit(40).get(),
    ]);

    if (!tableSnap.exists) {
      return res.status(404).json({ error: '牌桌已关闭' });
    }

    const table = tableSnap.data();
    const secret = secretSnap.exists ? secretSnap.data() : null;
    const authorized = verifySeatAccess(secret, playerId, seatKey);
    const myHand = authorized ? buildPrivateHandForPlayer(table, secret, playerId) : null;

    return res.json({
      table,
      myHand,
      messages: serializeMessages(msgSnap.docs),
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || '获取牌桌状态失败' });
  }
});

app.get('/api/tables/:code/stream', (req, res) => {
  const code = sanitizeRoomCode(req.params.code);
  const playerId = sanitizePlayerId(req.query.playerId);
  const seatKey = String(req.query.seatKey || '');

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const hub = getOrCreateHub(code);
  const client = { res, playerId, seatKey };
  hub.clients.add(client);

  if (hub.tableLoaded) {
    sendClientSnapshot(client, hub);
  }
  if (hub.messages.length > 0) {
    writeSse(res, 'messages', { messages: hub.messages });
  }

  const pingInterval = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(pingInterval);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(pingInterval);
    hub.clients.delete(client);
    scheduleHubCleanup(code);
  });
});

function requireValidSeat(secret, playerId, seatKey) {
  if (!verifySeatAccess(secret, playerId, seatKey)) {
    throw Object.assign(new Error('座位身份校验失败，请重新加入房间'), { status: 403 });
  }
}

app.post('/api/tables/:code/leave', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists) return;

      let table = tableSnap.data();
      let secret = secretSnap.exists
        ? secretSnap.data()
        : {
            tableId: code,
            deck: [],
            holeCardsByUid: {},
            wishIntelByUid: {},
            savedPlayerState: {},
            seatKeys: {},
          };

      requireValidSeat(secret, playerId, seatKey);

      const seat = table.seats.find((s) => s.uid === playerId);
      if (!seat) return;

      if (table.status === 'playing' && seat.inHand && !seat.folded) {
        if (table.activeSeatIndex === seat.seatIndex) {
          const out = applyPlayerAction(table, secret, playerId, 'fold');
          table = out.table;
          secret = out.secret;
        } else {
          seat.folded = true;
          seat.hasActed = true;
          seat.lastAction = '已离开';
        }
      }

      const leavingSeat = table.seats.find((s) => s.uid === playerId) || seat;
      const finalChips = (leavingSeat.chips || 0) + Math.max(0, Math.floor(Number(leavingSeat.pendingRebuy) || 0));

      // Anti-cheat: remember remaining Wish Cards & Timebank Cards so leave+rejoin cannot reset them
      if (!leavingSeat.isBot) {
        if (!secret.savedPlayerState) secret.savedPlayerState = {};
        secret.savedPlayerState[playerId] = {
          wishCards: leavingSeat.wishCards
            ? {
                peek_opponent: Math.max(0, Math.floor(Number(leavingSeat.wishCards.peek_opponent) || 0)),
                peek_board: Math.max(0, Math.floor(Number(leavingSeat.wishCards.peek_board) || 0)),
                swap_card: Math.max(0, Math.floor(Number(leavingSeat.wishCards.swap_card) || 0)),
              }
            : createInitialWishCards(),
          timebankCards:
            leavingSeat.timebankCards !== undefined && leavingSeat.timebankCards !== null
              ? Math.max(0, Math.floor(Number(leavingSeat.timebankCards)))
              : INITIAL_TIMEBANK_CARDS,
        };
      }

      if ((table.handNumber || 0) > 0) {
        const ledger = Array.isArray(table.departedLedger) ? [...table.departedLedger] : [];
        const existingIdx = ledger.findIndex((d) => d.uid === leavingSeat.uid);
        const snapEntry = {
          uid: leavingSeat.uid,
          name: leavingSeat.name,
          chips: finalChips,
          totalBuyIn: leavingSeat.totalBuyIn ?? table.startingChips ?? 2000,
          rebuyCount: leavingSeat.rebuyCount || 0,
          rebuyTotal: leavingSeat.rebuyTotal || 0,
          isBot: false,
        };
        if (existingIdx >= 0) ledger[existingIdx] = snapEntry;
        else ledger.push(snapEntry);
        table.departedLedger = ledger;
      }

      table.seats = table.seats.filter((s) => s.uid !== playerId);
      table.playerIds = table.seats.filter((s) => !s.isBot).map((s) => s.uid);
      if (secret.seatKeys) delete secret.seatKeys[playerId];
      if (secret.holeCardsByUid) delete secret.holeCardsByUid[playerId];
      if (secret.wishIntelByUid) delete secret.wishIntelByUid[playerId];

      const remainingHumans = table.seats.filter((s) => !s.isBot);
      if (remainingHumans.length === 0) {
        tx.delete(tableRef);
        tx.delete(secretRef);
        return;
      }

      if (table.hostId === playerId) {
        table.hostId = remainingHumans[0].uid;
        table.hostName = remainingHumans[0].name;
      }

      const now = Date.now();
      table.actionLog = [
        ...(table.actionLog || []),
        { id: `${now}_leave`, text: `${leavingSeat.name} 离开了牌桌`, type: 'info', ts: now },
      ].slice(-24);
      table.updatedAt = now;

      tx.set(tableRef, table);
      tx.set(secretRef, secret);
    });

    return res.json({ ok: true });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || '离开牌桌失败' });
  }
});

app.post('/api/tables/:code/bots', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const { mode = 'add', botUid = '' } = req.body || {};

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const updatedTable = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      requireValidSeat(secretSnap.data(), playerId, seatKey);

      const table = snap.data();
      if (table.hostId !== playerId) {
        throw Object.assign(new Error('只有房主可以管理 AI 小丑'), { status: 403 });
      }
      if (table.status === 'playing') {
        throw Object.assign(new Error('牌局进行中无法增减 AI，请等本手结束'), { status: 400 });
      }

      const now = Date.now();
      if (mode === 'remove') {
        const target = botUid
          ? table.seats.find((s) => s.uid === botUid && s.isBot)
          : [...table.seats].reverse().find((s) => s.isBot);
        if (!target) {
          throw Object.assign(new Error('当前没有可移除的 AI'), { status: 400 });
        }
        table.seats = table.seats.filter((s) => s.uid !== target.uid);
        table.actionLog = [
          ...(table.actionLog || []),
          { id: `${now}_rmbot`, text: `移除了 AI 牌手 ${target.name}`, type: 'info', ts: now },
        ].slice(-24);
      } else {
        const openIndex = pickOpenSeatIndex(table.seats, table.maxPlayers);
        if (openIndex === -1) {
          throw Object.assign(new Error('座位已满，无法继续添加 AI'), { status: 400 });
        }
        const existingNames = new Set(table.seats.map((s) => s.name));
        const candidate =
          BOT_ROSTER.find((b) => !existingNames.has(b.name)) ||
          BOT_ROSTER[table.seats.length % BOT_ROSTER.length];
        const botSeat = {
          uid: `${candidate.id}_${code}_${now % 10000}`,
          name: candidate.name,
          avatar: candidate.avatar,
          botStyle: candidate.style,
          tagline: candidate.tagline,
          seatIndex: openIndex,
          chips: table.startingChips,
          totalBuyIn: table.startingChips,
          rebuyCount: 0,
          rebuyTotal: 0,
          bet: 0,
          totalBet: 0,
          inHand: false,
          folded: false,
          allIn: false,
          hasActed: false,
          isBot: true,
          wishCards: { peek_opponent: 0, peek_board: 0, swap_card: 0 },
          timebankCards: 0,
          pendingRebuy: 0,
          lastAction: candidate.tagline,
          lastActionKind: '',
          revealedCards: [],
          handRankName: '',
          handScore: 0,
          winAmount: 0,
          roleBadge: '',
        };
        table.seats = [...table.seats, botSeat].sort((a, b) => a.seatIndex - b.seatIndex);
        table.actionLog = [
          ...(table.actionLog || []),
          { id: `${now}_addbot`, text: `AI 牌手 ${candidate.name} 入座`, type: 'info', ts: now },
        ].slice(-24);
      }

      table.updatedAt = now;
      tx.set(tableRef, table);
      return table;
    });

    return res.json({ table: updatedTable, serverTime: Date.now() });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || '操作失败' });
  }
});

app.post('/api/tables/:code/start', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      const existingSecret = secretSnap.data();
      requireValidSeat(existingSecret, playerId, seatKey);

      const table = snap.data();
      const isSeated = table.seats.some((s) => s.uid === playerId);
      if (!isSeated) {
        throw Object.assign(new Error('请先入座牌桌'), { status: 403 });
      }
      if (table.status === 'playing') {
        throw Object.assign(new Error('本手牌局仍在进行中'), { status: 400 });
      }
      if (table.status === 'waiting' && table.hostId !== playerId) {
        throw Object.assign(new Error('等待房主开始第一局'), { status: 403 });
      }

      // Enforce clean inter-hand cooldown right after showdown so previous events & SFX never collide with the new deal
      if (table.status === 'showdown' && table.showdownAt) {
        const sinceShowdown = Date.now() - Number(table.showdownAt);
        if (sinceShowdown >= 0 && sinceShowdown < INTER_HAND_COOLDOWN_MS) {
          const waitSec = Math.max(1, Math.ceil((INTER_HAND_COOLDOWN_MS - sinceShowdown) / 1000));
          throw Object.assign(new Error(`本手结算中，请 ${waitSec} 秒后再发下一手`), {
            status: 409,
          });
        }
      }

      // Give hand winners a 15-second protected window to roll their bonus dice before others can cut them off
      if (
        table.status === 'showdown' &&
        table.diceBonus &&
        table.diceBonus.handNumber === table.handNumber
      ) {
        const elapsedMs = Date.now() - (table.diceBonus.createdAt || 0);
        const pendingOtherWinners = (table.diceBonus.eligibleUids || []).filter((uid) => {
          if (uid === playerId) return false;
          if (table.diceBonus.rolls && table.diceBonus.rolls[uid]) return false;
          const s = (table.seats || []).find((seat) => seat.uid === uid);
          return s && !s.isBot && getTotalWishCards(s.wishCards) < MAX_WISH_CARDS;
        });
        if (pendingOtherWinners.length > 0 && elapsedMs < 15_000) {
          const remainSec = Math.max(1, Math.ceil((15_000 - elapsedMs) / 1000));
          const names = pendingOtherWinners
            .map((uid) => (table.seats || []).find((s) => s.uid === uid)?.name || '赢家')
            .join('、');
          throw Object.assign(
            new Error(`请稍等，赢家 ${names} 正在摇骰子抽道具卡（${remainSec}秒后可发下一手）`),
            { status: 409 }
          );
        }
      }

      const nowStart = Date.now();
      for (const s of table.seats) {
        if (s.isBot && s.chips <= 0) {
          const added = table.startingChips;
          s.chips = added;
          s.totalBuyIn = (s.totalBuyIn ?? table.startingChips) + added;
          s.rebuyCount = (s.rebuyCount || 0) + 1;
          s.rebuyTotal = (s.rebuyTotal || 0) + added;
          table.rebuyLog = [
            ...(table.rebuyLog || []),
            {
              id: `${nowStart}_botrebuy_${s.seatIndex}`,
              uid: s.uid,
              name: s.name,
              amount: added,
              count: s.rebuyCount,
              totalBuyIn: s.totalBuyIn,
              ts: nowStart,
            },
          ].slice(-50);
        }
      }

      const dealt = startNewHand(table, playerId);
      dealt.secret.seatKeys = existingSecret.seatKeys || {};
      dealt.secret.savedPlayerState = existingSecret.savedPlayerState || {};

      tx.set(tableRef, dealt.table);
      tx.set(secretRef, dealt.secret);
      return dealt;
    });

    return res.json({
      table: out.table,
      myHand: buildPrivateHandForPlayer(out.table, out.secret, playerId),
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || '发牌失败' });
  }
});

app.post('/api/tables/:code/action', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const { action, amount = 0 } = req.body || {};

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) {
        throw Object.assign(new Error('牌桌数据不存在'), { status: 404 });
      }
      const existingSecret = secretSnap.data();
      requireValidSeat(existingSecret, playerId, seatKey);

      const next = applyPlayerAction(tableSnap.data(), existingSecret, playerId, action, amount);
      next.secret.seatKeys = existingSecret.seatKeys || {};
      next.secret.savedPlayerState = existingSecret.savedPlayerState || {};

      tx.set(tableRef, next.table);
      tx.set(secretRef, next.secret);
      return next;
    });

    return res.json({
      table: out.table,
      myHand: buildPrivateHandForPlayer(out.table, out.secret, playerId),
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '行动失败' });
  }
});

// Use 1 Timebank Card (+15s thinking time, 5 cards per match)
app.post('/api/tables/:code/timebank', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) {
        throw Object.assign(new Error('牌桌数据不存在'), { status: 404 });
      }
      requireValidSeat(secretSnap.data(), playerId, seatKey);

      const next = applyTimebankCard(tableSnap.data(), playerId, Date.now());
      tx.set(tableRef, next.table);
      return next;
    });

    return res.json({
      table: out.table,
      remaining: out.remaining,
      turnDeadline: out.turnDeadline,
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '使用加时卡失败' });
  }
});

// Fallback endpoint for client-side timeout trigger (server strictly enforces turnDeadline)
app.post('/api/tables/:code/timeout', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) {
        throw Object.assign(new Error('牌桌数据不存在'), { status: 404 });
      }
      const existingSecret = secretSnap.data();
      requireValidSeat(existingSecret, playerId, seatKey);

      const resTimeout = applyTurnTimeout(tableSnap.data(), existingSecret, Date.now());
      if (!resTimeout.timedOut) {
        return resTimeout;
      }
      resTimeout.secret.seatKeys = existingSecret.seatKeys || {};
      resTimeout.secret.savedPlayerState = existingSecret.savedPlayerState || {};
      tx.set(tableRef, resTimeout.table);
      tx.set(secretRef, resTimeout.secret);
      return resTimeout;
    });

    return res.json({
      timedOut: Boolean(out.timedOut),
      action: out.action || null,
      table: out.table,
      myHand: buildPrivateHandForPlayer(out.table, out.secret, playerId),
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '超时结算失败' });
  }
});

// Use one of the player's 3 Wish Cards at any time during a hand
app.post('/api/tables/:code/wish', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const { cardType, targetUid = '', cardIndex, wishSuit = '', wishRank = 0 } = req.body || {};

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) {
        throw Object.assign(new Error('牌桌数据不存在'), { status: 404 });
      }
      const existingSecret = secretSnap.data();
      requireValidSeat(existingSecret, playerId, seatKey);

      const next = applyWishCard(tableSnap.data(), existingSecret, playerId, cardType, {
        targetUid,
        cardIndex,
        wishSuit,
        wishRank,
      });
      next.secret.seatKeys = existingSecret.seatKeys || {};
      next.secret.savedPlayerState = existingSecret.savedPlayerState || {};

      tx.set(tableRef, next.table);
      tx.set(secretRef, next.secret);
      return next;
    });

    return res.json({
      table: out.table,
      myHand: buildPrivateHandForPlayer(out.table, out.secret, playerId),
      reveal: out.reveal,
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '发动许愿卡失败' });
  }
});

// Host-only: reset everyone's 3 Wish Cards & 5 Timebank Cards between hands for a fresh match
app.post('/api/tables/:code/reset-wishes', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const updated = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      const existingSecret = secretSnap.data() || { tableId: code, seatKeys: {} };
      requireValidSeat(existingSecret, playerId, seatKey);

      const table = snap.data();
      if (table.hostId !== playerId) {
        throw Object.assign(new Error('只有房主可以重置全场许愿卡'), { status: 403 });
      }
      if (table.status === 'playing') {
        throw Object.assign(new Error('请等待本手结束后重置许愿卡'), { status: 400 });
      }

      for (const s of table.seats) {
        s.chips = table.startingChips;
        s.totalBuyIn = table.startingChips;
        s.rebuyCount = 0;
        s.rebuyTotal = 0;
        s.pendingRebuy = 0;
        s.bet = 0;
        s.totalBet = 0;
        s.inHand = false;
        s.folded = false;
        s.allIn = false;
        s.hasActed = false;
        s.revealedCards = [];
        s.handRankName = '';
        s.winAmount = 0;
        s.lastAction = '新一轮就位';
        s.lastActionKind = '';
        if (!s.isBot) {
          s.wishCards = createInitialWishCards();
          s.timebankCards = INITIAL_TIMEBANK_CARDS;
        } else {
          s.timebankCards = 0;
        }
      }
      const now = Date.now();
      table.status = 'waiting';
      table.street = 'waiting';
      table.handNumber = 0;
      table.matchFinished = false;
      table.matchRankings = [];
      table.rebuyLog = [];
      table.departedLedger = [];
      table.pot = 0;
      table.currentBet = 0;
      table.communityCards = [];
      table.pots = [];
      table.winners = [];
      table.diceBonus = null;
      table.activeSeatIndex = -1;
      table.showdownAt = 0;
      table.turnDeadline = 0;
      table.turnDurationMs = 0;
      table.actionLog = [
        ...(table.actionLog || []),
        {
          id: `${now}_rwish`,
          text: `✨ 房主开启新一轮（上限 ${table.maxHands || 32} 局）：重置筹码、3 张许愿卡与 5 张加时卡！`,
          type: 'wish',
          ts: now,
        },
      ].slice(-24);
      table.updatedAt = now;

      // Clear saved player state so returning players also get fresh cards for the new match
      existingSecret.savedPlayerState = {};
      existingSecret.updatedAt = now;

      tx.set(tableRef, table);
      tx.set(secretRef, existingSecret);
      return table;
    });

    return res.json({ table: updated, serverTime: Date.now() });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '重置许愿卡失败' });
  }
});

// Hand winner custom dice roll to draw up to 1-2 prop cards (capped at 3 total held cards)
app.post('/api/tables/:code/dice-roll', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const diceId = String(req.body?.diceId || 'standard');
    const betType = String(req.body?.betType || 'big');
    const targetNumber =
      req.body?.targetNumber !== undefined && req.body?.targetNumber !== null
        ? Number(req.body.targetNumber)
        : null;

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      requireValidSeat(secretSnap.data(), playerId, seatKey);

      const { table: nextTable, result } = applyWinnerDiceRoll(
        snap.data(),
        playerId,
        diceId,
        betType,
        targetNumber
      );
      tx.set(tableRef, nextTable);
      return { table: nextTable, result };
    });

    return res.json({
      table: out.table,
      result: out.result,
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '摇骰子失败' });
  }
});

app.post('/api/tables/:code/bot-step', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const out = await db.runTransaction(async (tx) => {
      const [tableSnap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!tableSnap.exists || !secretSnap.exists) return null;

      const table = tableSnap.data();
      const secret = secretSnap.data();
      requireValidSeat(secret, playerId, seatKey);

      if (table.status !== 'playing') return null;

      const activeSeat = table.seats.find((s) => s.seatIndex === table.activeSeatIndex);
      if (!activeSeat || !activeSeat.isBot) return null;

      const botCards = (secret.holeCardsByUid && secret.holeCardsByUid[activeSeat.uid]) || [];
      const move = decideBotAction(table, activeSeat, botCards);
      const next = applyPlayerAction(table, secret, activeSeat.uid, move.action, move.amount);
      next.secret.seatKeys = secret.seatKeys || {};
      next.secret.savedPlayerState = secret.savedPlayerState || {};

      tx.set(tableRef, next.table);
      tx.set(secretRef, next.secret);
      return next;
    });

    if (!out) return res.json({ stepped: false, serverTime: Date.now() });

    return res.json({
      stepped: true,
      table: out.table,
      myHand: buildPrivateHandForPlayer(out.table, out.secret, playerId),
      serverTime: Date.now(),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'AI 行动失败' });
  }
});

app.post('/api/tables/:code/rebuy', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const rawAmount = req.body?.amount;
    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);

    const updated = await db.runTransaction(async (tx) => {
      const [snap, secretSnap] = await Promise.all([tx.get(tableRef), tx.get(secretRef)]);
      if (!snap.exists) {
        throw Object.assign(new Error('找不到该房间'), { status: 404 });
      }
      requireValidSeat(secretSnap.data(), playerId, seatKey);

      const table = snap.data();
      if (table.matchFinished) {
        throw Object.assign(new Error('本轮对局已结束，请等待房主开启新一轮'), { status: 400 });
      }
      const seat = table.seats.find((s) => s.uid === playerId);
      if (!seat) {
        throw Object.assign(new Error('你尚未入座该牌桌'), { status: 403 });
      }

      const defaultUnit = table.startingChips || 2000;
      const maxSingleRebuy = Math.max(defaultUnit * 10, 100_000);
      const added =
        rawAmount !== undefined && rawAmount !== null && rawAmount !== ''
          ? Math.floor(Number(rawAmount))
          : defaultUnit;

      if (!Number.isFinite(added) || added < 10 || added > maxSingleRebuy) {
        throw Object.assign(
          new Error(`单次补码金额需在 $10 ~ $${maxSingleRebuy.toLocaleString()} 之间`),
          { status: 400 }
        );
      }

      // Anti-cheat: if player is actively in the current hand, queue chips for post-hand settlement
      // so nobody can add mid-hand ammo after seeing pocket Aces.
      const isMidHandActive = table.status === 'playing' && seat.inHand && !seat.folded;
      if (isMidHandActive) {
        seat.pendingRebuy = (seat.pendingRebuy || 0) + added;
      } else {
        seat.chips = (seat.chips || 0) + added;
      }
      seat.totalBuyIn = (seat.totalBuyIn ?? defaultUnit) + added;
      seat.rebuyCount = (seat.rebuyCount || 0) + 1;
      seat.rebuyTotal = (seat.rebuyTotal || 0) + added;
      if (table.status !== 'playing') {
        seat.lastAction = `补码 +$${added}`;
      }
      const now = Date.now();
      const rebuyText = isMidHandActive
        ? `💰 ${seat.name} 预约补码 +$${added}（本手结束后自动入账，总买入 $${seat.totalBuyIn}）`
        : `💰 ${seat.name} 补码 +$${added}（第 ${seat.rebuyCount} 次，总买入 $${seat.totalBuyIn}）`;
      table.rebuyLog = [
        ...(table.rebuyLog || []),
        {
          id: `${now}_rebuy_${seat.rebuyCount}`,
          uid: seat.uid,
          name: seat.name,
          amount: added,
          count: seat.rebuyCount,
          totalBuyIn: seat.totalBuyIn,
          ts: now,
        },
      ].slice(-50);
      table.actionLog = [
        ...(table.actionLog || []),
        { id: `${now}_rebuy`, text: rebuyText, type: 'info', ts: now },
      ].slice(-24);
      table.lastEvent = {
        id: `${now}_rebuy_ev`,
        kind: 'rebuy',
        actorUid: seat.uid,
        actorName: seat.name,
        amount: added,
        pending: isMidHandActive,
        text: rebuyText,
        ts: now,
      };
      table.updatedAt = now;

      tx.set(tableRef, table);
      return table;
    });

    return res.json({ table: updated, serverTime: Date.now() });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || '补充筹码失败' });
  }
});

app.post('/api/tables/:code/messages', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');
    const text = String(req.body?.text || '').trim().slice(0, 150);
    const kind = req.body?.kind === 'emote' ? 'emote' : 'chat';

    if (!text) {
      return res.status(400).json({ error: '消息不能为空' });
    }

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);
    const [tableSnap, secretSnap] = await Promise.all([tableRef.get(), secretRef.get()]);
    if (!tableSnap.exists || !secretSnap.exists) {
      return res.status(404).json({ error: '房间不存在' });
    }

    requireValidSeat(secretSnap.data(), playerId, seatKey);
    const table = tableSnap.data();
    const seat = table.seats.find((s) => s.uid === playerId);
    if (!seat) {
      return res.status(403).json({ error: '你尚未入座该牌桌' });
    }

    await tableRef.collection('messages').add({
      tableId: code,
      ownerId: playerId,
      senderName: seat.name.slice(0, 32),
      text,
      kind,
      createdAt: storageMode === 'firestore' ? FieldValue.serverTimestamp() : Date.now(),
    });

    return res.status(201).json({ ok: true });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || '发送消息失败' });
  }
});

// AI Joker Poker Coach & Post-Hand Reviewer (strictly uses ONLY player's own cards + public board)
const aiCoachCooldowns = new Map();
app.post('/api/tables/:code/ai-coach', async (req, res) => {
  try {
    const code = sanitizeRoomCode(req.params.code);
    const playerId = sanitizePlayerId(req.body?.playerId);
    const seatKey = String(req.body?.seatKey || '');

    const coolKey = `${code}:${playerId}`;
    const now = Date.now();
    const lastTs = aiCoachCooldowns.get(coolKey) || 0;
    if (now - lastTs < 2000) {
      return res.status(429).json({ error: '小丑教练正在思考中，请 2 秒后再试' });
    }
    aiCoachCooldowns.set(coolKey, now);

    const tableRef = db.collection('tables').doc(code);
    const secretRef = db.collection('tableSecrets').doc(code);
    const [tableSnap, secretSnap] = await Promise.all([tableRef.get(), secretRef.get()]);
    if (!tableSnap.exists || !secretSnap.exists) {
      return res.status(404).json({ error: '房间不存在' });
    }

    const secret = secretSnap.data();
    requireValidSeat(secret, playerId, seatKey);
    const table = tableSnap.data();
    const seat = (table.seats || []).find((s) => s.uid === playerId);
    if (!seat) {
      return res.status(403).json({ error: '你尚未入座该牌桌' });
    }
    if (table.status === 'waiting') {
      return res.status(400).json({ error: '请先开始发牌，牌局中或结算后均可呼唤 AI 教练' });
    }

    const myCards = (secret.holeCardsByUid && secret.holeCardsByUid[playerId]) || seat.revealedCards || [];
    const analysis = await generateAiCoachAnalysis(table, myCards, seat);
    return res.json({ analysis, serverTime: Date.now() });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'AI 教练暂时不可用' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(
  express.static(distDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    },
  })
);
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not Found' });
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.HOST || (process.env.K_SERVICE || process.env.PORT ? '0.0.0.0' : '127.0.0.1');

app.listen(port, host, () => {
  console.log(`Joker Hold'em listening on http://${host}:${port}`);
});
