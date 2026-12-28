import { randomInt } from 'node:crypto';

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const RANK_LABELS = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export const SUIT_SYMBOLS = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

// Balatro-inspired flavor chips x mult display metadata per Texas Hold'em hand rank
export const HAND_RANK_META = [
  { rank: 0, zh: '高牌', en: 'High Card', chips: 5, mult: 1, tier: 'common' },
  { rank: 1, zh: '一对', en: 'One Pair', chips: 10, mult: 2, tier: 'common' },
  { rank: 2, zh: '两对', en: 'Two Pair', chips: 20, mult: 2, tier: 'uncommon' },
  { rank: 3, zh: '三条', en: 'Three of a Kind', chips: 30, mult: 3, tier: 'uncommon' },
  { rank: 4, zh: '顺子', en: 'Straight', chips: 30, mult: 4, tier: 'rare' },
  { rank: 5, zh: '同花', en: 'Flush', chips: 35, mult: 4, tier: 'rare' },
  { rank: 6, zh: '葫芦', en: 'Full House', chips: 40, mult: 4, tier: 'epic' },
  { rank: 7, zh: '四条', en: 'Four of a Kind', chips: 60, mult: 7, tier: 'epic' },
  { rank: 8, zh: '同花顺', en: 'Straight Flush', chips: 100, mult: 8, tier: 'legendary' },
  { rank: 9, zh: '皇家同花顺', en: 'Royal Flush', chips: 150, mult: 12, tier: 'legendary' },
];

export const WISH_CARD_TYPES = {
  peek_opponent: {
    id: 'peek_opponent',
    name: '窥牌卡',
    subtitle: '查看别人一张牌',
    icon: '👁️',
    accent: 'violet',
  },
  peek_board: {
    id: 'peek_board',
    name: '预知卡',
    subtitle: '查看一张未发底牌',
    icon: '🔮',
    accent: 'cyan',
  },
  swap_card: {
    id: 'swap_card',
    name: '许愿卡',
    subtitle: '指定花色点数许愿换牌',
    icon: '🌟',
    accent: 'gold',
  },
};

export const MAX_WISH_CARDS = 3;
export const TURN_DURATION_MS = 30_000;
export const TIMEBANK_BONUS_MS = 15_000;
export const INITIAL_TIMEBANK_CARDS = 5;
export const INTER_HAND_COOLDOWN_MS = 2_200;

export function createInitialWishCards() {
  return {
    peek_opponent: 1,
    peek_board: 1,
    swap_card: 1,
  };
}

export function getTotalWishCards(wishCards) {
  if (!wishCards) return 0;
  return (
    (Number(wishCards.peek_opponent) || 0) +
    (Number(wishCards.peek_board) || 0) +
    (Number(wishCards.swap_card) || 0)
  );
}

// Custom Balatro-flavored dice available to each hand's winner
export const WINNER_DICE_TYPES = {
  standard: {
    id: 'standard',
    name: '标准六面骰',
    shortName: '标准骰',
    icon: '🎲',
    tagline: '经典对半 · 精准单点 +2 卡',
    faces: [1, 2, 3, 4, 5, 6],
    smallMax: 3,
    smallLabel: '小 (1~3)',
    bigLabel: '大 (4~6)',
    accent: 'blue',
  },
  balanced: {
    id: 'balanced',
    name: '稳健均衡骰',
    shortName: '均衡骰',
    icon: '⚖️',
    tagline: '中段紧凑 · 2/5 高命中 3/4 翻倍',
    faces: [2, 2, 3, 4, 5, 5],
    smallMax: 3,
    smallLabel: '小 (2~3)',
    bigLabel: '大 (4~5)',
    accent: 'green',
  },
  gambler: {
    id: 'gambler',
    name: '赌狗骰 11117',
    shortName: '赌狗骰',
    icon: '🎰',
    tagline: '押 7 暴击 +2 卡 · 押 1 爆 7 倒扣 1 卡',
    faces: [1, 1, 1, 1, 7],
    smallMax: 3,
    smallLabel: '小 (1 · 80%)',
    bigLabel: '大 (7 · 20%)',
    backlashOnHighRoll: true,
    accent: 'red',
  },
};

export const BOT_ROSTER = [
  { id: 'bot_joker', name: '小丑 Jimbo', avatar: '🤡', style: 'balanced', tagline: '+4 倍率' },
  { id: 'bot_blueprint', name: '蓝图 Blueprint', avatar: '📘', style: 'tight', tagline: '冷静算牌' },
  { id: 'bot_stuntman', name: '特技演员 Stunt', avatar: '🔥', style: 'aggressive', tagline: '激进加注' },
  { id: 'bot_egg', name: '金蛋 Golden Egg', avatar: '🥚', style: 'tricky', tagline: '深池陷阱' },
  { id: 'bot_vampire', name: '吸血鬼 Vampire', avatar: '🦇', style: 'aggressive', tagline: '收割底池' },
  { id: 'bot_cavendish', name: '大麦克 Banana', avatar: '🍌', style: 'balanced', tagline: 'x3 幸运' },
  { id: 'bot_brainstorm', name: '头脑风暴 Brain', avatar: '⚡', style: 'tricky', tagline: '反转偷池' },
];

export function cardId(card) {
  return `${card.rank}_${card.suit}`;
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${rank}_${suit}`,
        rank,
        suit,
        label: RANK_LABELS[rank],
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck = createDeck()) {
  const arr = deck.map((c) => ({ ...c }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[randomInt(alphabet.length)];
  }
  return out;
}

function encodeScore(category, tiebreakers) {
  let score = category;
  for (let i = 0; i < 5; i++) {
    score = score * 15 + (tiebreakers[i] || 0);
  }
  return score;
}

function evaluateFiveCards(cards) {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  const countMap = new Map();
  for (const r of ranks) {
    countMap.set(r, (countMap.get(r) || 0) + 1);
  }

  const groups = [...countMap.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  let isStraight = false;
  let straightHigh = 0;
  if (groups.length === 5) {
    if (ranks[0] - ranks[4] === 4) {
      isStraight = true;
      straightHigh = ranks[0];
    } else if (
      ranks[0] === 14 &&
      ranks[1] === 5 &&
      ranks[2] === 4 &&
      ranks[3] === 3 &&
      ranks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  let category = 0;
  let tiebreakers = [];

  if (isFlush && isStraight) {
    category = straightHigh === 14 ? 9 : 8;
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 4) {
    category = 7;
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = 6;
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (isFlush) {
    category = 5;
    tiebreakers = ranks;
  } else if (isStraight) {
    category = 4;
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 3) {
    category = 3;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = 2;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    category = 1;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
  } else {
    category = 0;
    tiebreakers = ranks;
  }

  const meta = HAND_RANK_META[category];
  return {
    rank: category,
    score: encodeScore(category, tiebreakers),
    zh: meta.zh,
    en: meta.en,
    chips: meta.chips,
    mult: meta.mult,
    tier: meta.tier,
    bestCardIds: sorted.map((c) => c.id || cardId(c)),
  };
}

export function evaluateHand(cards) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return null;
  }

  if (cards.length < 5) {
    const sorted = [...cards].sort((a, b) => b.rank - a.rank);
    const countMap = new Map();
    for (const c of sorted) {
      countMap.set(c.rank, (countMap.get(c.rank) || 0) + 1);
    }
    const groups = [...countMap.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    let category = 0;
    if (groups[0][1] === 4) category = 7;
    else if (groups[0][1] === 3) category = 3;
    else if (groups[0][1] === 2 && groups[1]?.[1] === 2) category = 2;
    else if (groups[0][1] === 2) category = 1;

    const meta = HAND_RANK_META[category];
    const isSuited = cards.length === 2 && cards[0].suit === cards[1].suit;
    const preflopLabel =
      cards.length === 2 && category === 1
        ? `口袋对 ${RANK_LABELS[sorted[0].rank]}`
        : cards.length === 2 && isSuited
          ? `同花 ${RANK_LABELS[sorted[0].rank]}${RANK_LABELS[sorted[1].rank]}`
          : meta.zh;

    return {
      rank: category,
      score: encodeScore(category, sorted.map((c) => c.rank)),
      zh: preflopLabel,
      en: meta.en,
      chips: meta.chips,
      mult: meta.mult,
      tier: meta.tier,
      bestCardIds: sorted.map((c) => c.id || cardId(c)),
    };
  }

  let best = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const res = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || res.score > best.score) {
              best = res;
            }
          }
        }
      }
    }
  }
  return best;
}

export function calculateSidePots(seats) {
  const contributors = seats.filter((s) => (s.totalBet || 0) > 0);
  if (contributors.length === 0) return [];

  const levels = [...new Set(contributors.map((s) => s.totalBet))].sort((a, b) => a - b);
  const pots = [];
  let prevLevel = 0;

  for (const level of levels) {
    const slice = level - prevLevel;
    if (slice <= 0) continue;

    let amount = 0;
    const eligibleUids = [];
    for (const s of contributors) {
      if (s.totalBet >= level) {
        amount += slice;
        if (!s.folded && s.inHand) {
          eligibleUids.push(s.uid);
        }
      }
    }
    prevLevel = level;
    if (amount <= 0) continue;

    const prevPot = pots[pots.length - 1];
    const key = eligibleUids.slice().sort().join(',');
    if (prevPot && prevPot._key === key) {
      prevPot.amount += amount;
    } else {
      pots.push({ amount, eligibleUids, _key: key });
    }
  }

  return pots.map(({ amount, eligibleUids }) => ({ amount, eligibleUids }));
}

function getOrderedActiveSeats(seats, startAfterSeatIndex) {
  const sorted = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  if (sorted.length === 0) return [];
  const after = sorted.filter((s) => s.seatIndex > startAfterSeatIndex);
  const beforeOrAt = sorted.filter((s) => s.seatIndex <= startAfterSeatIndex);
  return [...after, ...beforeOrAt];
}

function findNextSeat(seats, afterSeatIndex, predicate) {
  const ordered = getOrderedActiveSeats(seats, afterSeatIndex);
  return ordered.find(predicate) || null;
}

function setLastEvent(table, { kind, actorUid = '', actorName = '', amount = 0, text = '' }) {
  table.lastEvent = {
    id: `${Date.now()}_${randomInt(100000)}`,
    kind,
    actorUid,
    actorName,
    amount,
    text,
    ts: Date.now(),
  };
}

function pushLog(table, text, type = 'info') {
  const log = Array.isArray(table.actionLog) ? [...table.actionLog] : [];
  log.push({
    id: `${Date.now()}_${randomInt(100000)}`,
    text,
    type,
    ts: Date.now(),
  });
  table.actionLog = log.slice(-24);
}

export function startNewHand(table, starterUid = '') {
  const maxHands = Math.max(1, Math.min(32, Math.floor(Number(table.maxHands) || 32)));
  if ((table.handNumber || 0) >= maxHands) {
    throw new Error(`本轮已达到最高 ${maxHands} 局上限，请房主开启新一轮`);
  }

  // Credit any queued mid-hand rebuys before determining eligible players
  const normalizedSeats = table.seats.map((seat) => {
    const pending = Math.max(0, Math.floor(Number(seat.pendingRebuy) || 0));
    if (pending > 0) {
      return { ...seat, chips: (seat.chips || 0) + pending, pendingRebuy: 0 };
    }
    return { ...seat, pendingRebuy: 0 };
  });

  const eligible = normalizedSeats
    .filter((s) => s.chips > 0)
    .sort((a, b) => a.seatIndex - b.seatIndex);

  if (eligible.length < 2) {
    throw new Error('至少需要 2 位拥有筹码的玩家才能开始牌局');
  }

  const nextHandNumber = (table.handNumber || 0) + 1;
  const deck = shuffleDeck(createDeck());

  let dealerSeat;
  if (table.handNumber === 0 || table.dealerIndex < 0) {
    dealerSeat = eligible[0];
  } else {
    dealerSeat = findNextSeat(eligible, table.dealerIndex, () => true) || eligible[0];
  }

  const isHeadsUp = eligible.length === 2;
  const sbSeat = isHeadsUp
    ? dealerSeat
    : findNextSeat(eligible, dealerSeat.seatIndex, () => true);
  const bbSeat = findNextSeat(eligible, sbSeat.seatIndex, () => true);

  const holeCardsByUid = {};

  // Preserve each player's remaining Wish Cards, Timebank Cards, and buy-in/rebuy ledger across hands
  const updatedSeats = normalizedSeats.map((seat) => {
    const canPlay = seat.chips > 0;
    const wishCards = seat.isBot
      ? { peek_opponent: 0, peek_board: 0, swap_card: 0 }
      : seat.wishCards || createInitialWishCards();
    const timebankCards = seat.isBot
      ? 0
      : seat.timebankCards !== undefined
        ? Math.max(0, Math.floor(Number(seat.timebankCards) || 0))
        : INITIAL_TIMEBANK_CARDS;

    const base = {
      ...seat,
      totalBuyIn: seat.totalBuyIn ?? table.startingChips ?? 2000,
      rebuyCount: seat.rebuyCount ?? 0,
      rebuyTotal: seat.rebuyTotal ?? 0,
      pendingRebuy: 0,
      wishCards,
      timebankCards,
      inHand: canPlay,
      folded: !canPlay,
      allIn: false,
      bet: 0,
      totalBet: 0,
      hasActed: false,
      lastAction: '',
      lastActionKind: '',
      revealedCards: [],
      handRankName: '',
      handScore: 0,
      winAmount: 0,
      roleBadge: '',
    };
    if (canPlay) {
      holeCardsByUid[seat.uid] = [deck.pop(), deck.pop()];
    }
    return base;
  });

  const seatByUid = new Map(updatedSeats.map((s) => [s.uid, s]));
  const dealerObj = seatByUid.get(dealerSeat.uid);
  const sbObj = seatByUid.get(sbSeat.uid);
  const bbObj = seatByUid.get(bbSeat.uid);

  if (isHeadsUp) {
    dealerObj.roleBadge = 'D / SB';
    bbObj.roleBadge = 'BB';
  } else {
    dealerObj.roleBadge = 'D';
    sbObj.roleBadge = 'SB';
    bbObj.roleBadge = 'BB';
  }

  const sbPosted = Math.min(sbObj.chips, table.smallBlind);
  sbObj.chips -= sbPosted;
  sbObj.bet = sbPosted;
  sbObj.totalBet = sbPosted;
  if (sbObj.chips === 0) sbObj.allIn = true;
  sbObj.lastAction = `小盲 $${sbPosted}`;
  sbObj.lastActionKind = 'blind';

  const bbPosted = Math.min(bbObj.chips, table.bigBlind);
  bbObj.chips -= bbPosted;
  bbObj.bet = bbPosted;
  bbObj.totalBet = bbPosted;
  if (bbObj.chips === 0) bbObj.allIn = true;
  bbObj.lastAction = `大盲 $${bbPosted}`;
  bbObj.lastActionKind = 'blind';

  const pot = sbPosted + bbPosted;
  const currentBet = Math.max(sbPosted, bbPosted);

  const firstActor = findNextSeat(
    updatedSeats,
    bbObj.seatIndex,
    (s) => s.inHand && !s.folded && !s.allIn
  );

  const now = Date.now();
  const nextTable = {
    ...table,
    maxHands,
    matchFinished: false,
    matchRankings: [],
    status: 'playing',
    street: 'preflop',
    handNumber: nextHandNumber,
    pot,
    currentBet,
    minRaise: table.bigBlind,
    dealerIndex: dealerObj.seatIndex,
    activeSeatIndex: firstActor ? firstActor.seatIndex : -1,
    communityCards: [],
    seats: updatedSeats,
    pots: calculateSidePots(updatedSeats),
    winners: [],
    diceBonus: null,
    showdownAt: 0,
    turnDurationMs: TURN_DURATION_MS,
    turnDeadline: now + TURN_DURATION_MS,
    updatedAt: now,
  };

  pushLog(
    nextTable,
    `第 ${nextHandNumber}/${maxHands} 局开始 · 盲注 $${table.smallBlind}/$${table.bigBlind}`,
    'hand'
  );
  setLastEvent(nextTable, {
    kind: 'deal',
    actorUid: starterUid || '',
    text: `第 ${nextHandNumber}/${maxHands} 局发牌！盲注 $${table.smallBlind}/$${table.bigBlind}`,
  });

  const nextSecret = {
    tableId: table.code,
    handNumber: nextHandNumber,
    deck,
    holeCardsByUid,
    wishIntelByUid: {},
    updatedAt: Date.now(),
  };

  const canStillBet = nextTable.seats.filter((s) => s.inHand && !s.folded && !s.allIn);
  if (canStillBet.length <= 1) {
    runoutToShowdown(nextTable, nextSecret);
  }

  return { table: nextTable, secret: nextSecret };
}

function isBettingRoundComplete(table) {
  const active = table.seats.filter((s) => s.inHand && !s.folded);
  if (active.length <= 1) return true;

  const canAct = active.filter((s) => !s.allIn);
  if (canAct.length === 0) return true;

  return canAct.every((s) => s.hasActed && s.bet === table.currentBet);
}

function advanceStreetOrShowdown(table, secret) {
  const contenders = table.seats.filter((s) => s.inHand && !s.folded);

  if (contenders.length === 1) {
    settleFoldVictory(table, contenders[0]);
    return;
  }

  const canActCount = contenders.filter((s) => !s.allIn).length;
  if (canActCount <= 1) {
    runoutToShowdown(table, secret);
    return;
  }

  if (table.street === 'river') {
    settleShowdown(table, secret);
    return;
  }

  for (const s of table.seats) {
    s.bet = 0;
    s.hasActed = false;
    if (!s.folded && !s.allIn) {
      s.lastAction = '';
      s.lastActionKind = '';
    }
  }
  table.currentBet = 0;
  table.minRaise = table.bigBlind;

  if (table.street === 'preflop') {
    table.street = 'flop';
    secret.deck.pop();
    table.communityCards = [secret.deck.pop(), secret.deck.pop(), secret.deck.pop()];
    pushLog(table, '翻牌圈 FLOP 发出 3 张公共牌', 'street');
    setLastEvent(table, { kind: 'street', text: '翻牌圈 · 发出 3 张公共牌' });
  } else if (table.street === 'flop') {
    table.street = 'turn';
    secret.deck.pop();
    table.communityCards = [...table.communityCards, secret.deck.pop()];
    pushLog(table, '转牌圈 TURN 发出第 4 张公共牌', 'street');
    setLastEvent(table, { kind: 'street', text: '转牌圈 · 发出第 4 张公共牌' });
  } else if (table.street === 'turn') {
    table.street = 'river';
    secret.deck.pop();
    table.communityCards = [...table.communityCards, secret.deck.pop()];
    pushLog(table, '河牌圈 RIVER 发出第 5 张公共牌', 'street');
    setLastEvent(table, { kind: 'street', text: '河牌圈 · 发出第 5 张公共牌' });
  }

  const firstActor = findNextSeat(
    table.seats,
    table.dealerIndex,
    (s) => s.inHand && !s.folded && !s.allIn
  );
  table.activeSeatIndex = firstActor ? firstActor.seatIndex : -1;
  table.pots = calculateSidePots(table.seats);
  table.turnDurationMs = TURN_DURATION_MS;
  table.turnDeadline = Date.now() + TURN_DURATION_MS;
}

function runoutToShowdown(table, secret) {
  while (table.communityCards.length < 5) {
    if (table.communityCards.length === 0) {
      secret.deck.pop();
      table.communityCards = [secret.deck.pop(), secret.deck.pop(), secret.deck.pop()];
    } else {
      secret.deck.pop();
      table.communityCards = [...table.communityCards, secret.deck.pop()];
    }
  }
  pushLog(table, '全下摊牌！公共牌全部发完', 'street');
  settleShowdown(table, secret);
}

function flushPendingRebuys(table) {
  for (const s of table.seats || []) {
    const pending = Math.floor(Number(s.pendingRebuy) || 0);
    if (pending > 0) {
      s.chips = (s.chips || 0) + pending;
      s.pendingRebuy = 0;
    }
  }
}

function finalizeMatchIfComplete(table) {
  const maxHands = Math.max(1, Math.min(32, Math.floor(Number(table.maxHands) || 32)));
  if ((table.handNumber || 0) >= maxHands) {
    table.matchFinished = true;
    const allEntries = [
      ...table.seats.map((s) => {
        const buyIn = s.totalBuyIn ?? table.startingChips ?? 2000;
        const chips = s.chips || 0;
        return {
          uid: s.uid,
          name: s.name,
          chips,
          totalBuyIn: buyIn,
          rebuyCount: s.rebuyCount || 0,
          rebuyTotal: s.rebuyTotal || 0,
          delta: chips - buyIn,
          isBot: Boolean(s.isBot),
          departed: false,
        };
      }),
      ...(table.departedLedger || []).map((d) => ({
        ...d,
        delta: (d.chips || 0) - (d.totalBuyIn || table.startingChips || 2000),
        departed: true,
      })),
    ];
    table.matchRankings = allEntries
      .sort((a, b) => b.delta - a.delta || b.chips - a.chips)
      .map((item, idx) => ({ rank: idx + 1, ...item }));
    pushLog(table, `🏆 全部 ${maxHands} 局结束！冠军：${table.matchRankings[0]?.name || ''}`, 'win');
  }
}

function attachWinnerDiceBonus(table) {
  if (table.matchFinished) {
    table.diceBonus = null;
    return;
  }
  const seatByUid = new Map((table.seats || []).map((s) => [s.uid, s]));
  const eligibleUids = (table.winners || [])
    .filter((w) => w.wonMainPot === true)
    .map((w) => w.uid)
    .filter((uid) => {
      const s = seatByUid.get(uid);
      return s && !s.isBot;
    });

  if (eligibleUids.length > 0) {
    table.diceBonus = {
      handNumber: table.handNumber,
      eligibleUids,
      rolls: {},
      createdAt: Date.now(),
    };
  } else {
    table.diceBonus = null;
  }
}

function settleFoldVictory(table, winnerSeat) {
  const totalPot = table.pot;
  winnerSeat.chips += totalPot;
  winnerSeat.winAmount = totalPot;

  const now = Date.now();
  table.status = 'showdown';
  table.street = 'showdown';
  table.activeSeatIndex = -1;
  table.showdownAt = now;
  table.turnDeadline = 0;
  table.turnDurationMs = 0;
  table.pots = [{ amount: totalPot, eligibleUids: [winnerSeat.uid] }];
  table.winners = [
    {
      uid: winnerSeat.uid,
      name: winnerSeat.name,
      amount: totalPot,
      handName: '对手全部弃牌',
      handEn: 'Fold Win',
      rank: -1,
      bestCardIds: [],
      wonMainPot: true,
    },
  ];
  pushLog(table, `${winnerSeat.name} 赢得底池 $${totalPot}（其余玩家弃牌）`, 'win');
  setLastEvent(table, {
    kind: 'win',
    actorUid: winnerSeat.uid,
    actorName: winnerSeat.name,
    amount: totalPot,
    text: `🏆 ${winnerSeat.name} 赢下底池 $${totalPot}`,
  });
  flushPendingRebuys(table);
  finalizeMatchIfComplete(table);
  attachWinnerDiceBonus(table);
}

function settleShowdown(table, secret) {
  const contenders = table.seats.filter((s) => s.inHand && !s.folded);
  const evalByUid = new Map();

  for (const s of contenders) {
    const hole = secret.holeCardsByUid[s.uid] || [];
    const evalResult = evaluateHand([...hole, ...table.communityCards]);
    evalByUid.set(s.uid, evalResult);
    s.revealedCards = hole;
    s.handRankName = evalResult ? evalResult.zh : '';
    s.handScore = evalResult ? evalResult.score : 0;
  }

  const pots = calculateSidePots(table.seats);
  const payouts = new Map();
  const mainPotWinnerUids = new Set();

  const clockwiseSeats = getOrderedActiveSeats(table.seats, table.dealerIndex);
  const clockwiseOrder = new Map(clockwiseSeats.map((s, idx) => [s.uid, idx]));

  for (let potIdx = 0; potIdx < pots.length; potIdx++) {
    const pot = pots[potIdx];
    const eligible = pot.eligibleUids.filter((uid) => evalByUid.has(uid));
    if (eligible.length === 0) continue;

    let bestScore = -1;
    let potWinners = [];
    for (const uid of eligible) {
      const ev = evalByUid.get(uid);
      if (ev.score > bestScore) {
        bestScore = ev.score;
        potWinners = [uid];
      } else if (ev.score === bestScore) {
        potWinners.push(uid);
      }
    }

    potWinners.sort((a, b) => (clockwiseOrder.get(a) ?? 99) - (clockwiseOrder.get(b) ?? 99));
    if (potIdx === 0) {
      for (const uid of potWinners) mainPotWinnerUids.add(uid);
    }

    const share = Math.floor(pot.amount / potWinners.length);
    let remainder = pot.amount % potWinners.length;

    for (const uid of potWinners) {
      const bonus = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      payouts.set(uid, (payouts.get(uid) || 0) + share + bonus);
    }
  }

  const winners = [];
  for (const s of table.seats) {
    const won = payouts.get(s.uid) || 0;
    if (won > 0) {
      s.chips += won;
      s.winAmount = won;
      const ev = evalByUid.get(s.uid);
      winners.push({
        uid: s.uid,
        name: s.name,
        amount: won,
        handName: ev?.zh || '',
        handEn: ev?.en || '',
        rank: ev?.rank ?? 0,
        bestCardIds: ev?.bestCardIds || [],
        wonMainPot: mainPotWinnerUids.has(s.uid),
      });
    }
  }

  const now = Date.now();
  table.status = 'showdown';
  table.street = 'showdown';
  table.activeSeatIndex = -1;
  table.showdownAt = now;
  table.turnDeadline = 0;
  table.turnDurationMs = 0;
  table.pots = pots;
  table.winners = winners;

  const summary = winners.map((w) => `${w.name}(${w.handName}) +$${w.amount}`).join(' · ');
  pushLog(table, `摊牌结算：${summary}`, 'win');
  setLastEvent(table, {
    kind: 'win',
    amount: winners.reduce((a, w) => a + w.amount, 0),
    text: `🏆 ${summary}`,
  });
  flushPendingRebuys(table);
  finalizeMatchIfComplete(table);
  attachWinnerDiceBonus(table);
}

export function applyPlayerAction(tableInput, secretInput, uid, action, raiseToInput = 0) {
  const table = structuredClone(tableInput);
  const secret = structuredClone(secretInput);

  if (table.status !== 'playing') {
    throw new Error('当前没有进行中的牌局');
  }

  const seat = table.seats.find((s) => s.uid === uid);
  if (!seat || !seat.inHand || seat.folded) {
    throw new Error('你当前不在本手牌局中');
  }

  if (seat.seatIndex !== table.activeSeatIndex) {
    throw new Error('还没轮到你行动');
  }

  const toCall = Math.max(0, table.currentBet - seat.bet);

  if (action === 'fold') {
    seat.folded = true;
    seat.hasActed = true;
    seat.lastAction = '弃牌';
    seat.lastActionKind = 'fold';
    pushLog(table, `${seat.name} 弃牌`, 'fold');
    setLastEvent(table, {
      kind: 'fold',
      actorUid: seat.uid,
      actorName: seat.name,
      text: `${seat.name} 弃牌`,
    });
  } else if (action === 'check') {
    if (toCall > 0) {
      throw new Error(`当前需要跟注 $${toCall}，无法过牌`);
    }
    seat.hasActed = true;
    seat.lastAction = '过牌';
    seat.lastActionKind = 'check';
    pushLog(table, `${seat.name} 过牌`, 'check');
    setLastEvent(table, {
      kind: 'check',
      actorUid: seat.uid,
      actorName: seat.name,
      text: `${seat.name} 过牌`,
    });
  } else if (action === 'call') {
    const pay = Math.min(seat.chips, toCall);
    seat.chips -= pay;
    seat.bet += pay;
    seat.totalBet += pay;
    table.pot += pay;
    seat.hasActed = true;
    if (seat.chips === 0) {
      seat.allIn = true;
      seat.lastAction = `全下 $${seat.bet}`;
      seat.lastActionKind = 'allin';
      pushLog(table, `${seat.name} 全下跟注 $${pay}！`, 'allin');
      setLastEvent(table, {
        kind: 'allin',
        actorUid: seat.uid,
        actorName: seat.name,
        amount: seat.bet,
        text: `💥 ${seat.name} ALL-IN $${seat.bet}！`,
      });
    } else if (pay === 0) {
      seat.lastAction = '过牌';
      seat.lastActionKind = 'check';
      pushLog(table, `${seat.name} 过牌`, 'check');
      setLastEvent(table, {
        kind: 'check',
        actorUid: seat.uid,
        actorName: seat.name,
        text: `${seat.name} 过牌`,
      });
    } else {
      seat.lastAction = `跟注 $${pay}`;
      seat.lastActionKind = 'call';
      pushLog(table, `${seat.name} 跟注 $${pay}`, 'call');
      setLastEvent(table, {
        kind: 'call',
        actorUid: seat.uid,
        actorName: seat.name,
        amount: pay,
        text: `${seat.name} 跟注 $${pay}`,
      });
    }
  } else if (action === 'raise' || action === 'allin') {
    const maxTotalBet = seat.bet + seat.chips;
    let targetBet =
      action === 'allin' ? maxTotalBet : Math.floor(Number(raiseToInput) || 0);

    if (action === 'raise') {
      const minLegalRaiseTo = table.currentBet + Math.max(table.minRaise, table.bigBlind);
      if (targetBet < minLegalRaiseTo && targetBet < maxTotalBet) {
        targetBet = Math.min(minLegalRaiseTo, maxTotalBet);
      }
      if (targetBet > maxTotalBet) {
        targetBet = maxTotalBet;
      }
      if (targetBet <= table.currentBet && targetBet < maxTotalBet) {
        throw new Error(`加注总额必须高于当前下注 $${table.currentBet}`);
      }
    }

    const hadPriorBet = table.currentBet > 0;
    const added = Math.max(0, targetBet - seat.bet);
    seat.chips -= added;
    seat.bet += added;
    seat.totalBet += added;
    table.pot += added;
    seat.hasActed = true;

    const raiseDelta = seat.bet - table.currentBet;
    if (seat.bet > table.currentBet) {
      const isFullRaise = raiseDelta >= table.minRaise;
      if (isFullRaise) {
        table.minRaise = raiseDelta;
        for (const other of table.seats) {
          if (other.uid !== seat.uid && other.inHand && !other.folded && !other.allIn) {
            other.hasActed = false;
          }
        }
      }
      table.currentBet = seat.bet;
    }

    if (seat.chips === 0) {
      seat.allIn = true;
      seat.lastAction = `ALL-IN $${seat.bet}`;
      seat.lastActionKind = 'allin';
      pushLog(table, `${seat.name} 全下 ALL-IN 到 $${seat.bet}！`, 'allin');
      setLastEvent(table, {
        kind: 'allin',
        actorUid: seat.uid,
        actorName: seat.name,
        amount: seat.bet,
        text: `💥 ${seat.name} ALL-IN $${seat.bet}！`,
      });
    } else {
      const verb = hadPriorBet ? '加注至' : '下注';
      seat.lastAction = `${verb} $${seat.bet}`;
      seat.lastActionKind = 'raise';
      pushLog(table, `${seat.name} ${verb} $${seat.bet}`, 'raise');
      setLastEvent(table, {
        kind: 'raise',
        actorUid: seat.uid,
        actorName: seat.name,
        amount: seat.bet,
        text: `🔥 ${seat.name} ${verb} $${seat.bet}`,
      });
    }
  } else {
    throw new Error('无效的操作类型');
  }

  table.pots = calculateSidePots(table.seats);
  table.updatedAt = Date.now();

  const remainingContenders = table.seats.filter((s) => s.inHand && !s.folded);
  if (remainingContenders.length === 1) {
    settleFoldVictory(table, remainingContenders[0]);
  } else if (isBettingRoundComplete(table)) {
    advanceStreetOrShowdown(table, secret);
  } else {
    const nextSeat = findNextSeat(
      table.seats,
      seat.seatIndex,
      (s) => s.inHand && !s.folded && !s.allIn
    );
    if (nextSeat) {
      table.activeSeatIndex = nextSeat.seatIndex;
      table.turnDurationMs = TURN_DURATION_MS;
      table.turnDeadline = Date.now() + TURN_DURATION_MS;
    } else {
      advanceStreetOrShowdown(table, secret);
    }
  }

  return { table, secret };
}

/**
 * Use one of the player's 3 Wish Cards at ANY time during an active hand:
 * - peek_opponent: privately reveal 1 hole card of a chosen opponent
 * - peek_board: privately reveal the next upcoming community card in the deck
 * - swap_card: replace 1 of your own hole cards with a fresh card from the deck
 */
export function applyWishCard(tableInput, secretInput, uid, cardType, payload = {}) {
  const table = structuredClone(tableInput);
  const secret = structuredClone(secretInput);

  if (table.status !== 'playing') {
    throw new Error('许愿卡只能在牌局进行中使用');
  }

  const seat = table.seats.find((s) => s.uid === uid);
  if (!seat || !seat.inHand || seat.folded) {
    throw new Error('你当前不在本手牌局中，无法使用许愿卡');
  }

  if (!seat.wishCards) {
    seat.wishCards = createInitialWishCards();
  }

  if (!WISH_CARD_TYPES[cardType]) {
    throw new Error('未知的许愿卡类型');
  }

  if ((seat.wishCards[cardType] || 0) <= 0) {
    throw new Error(`你的「${WISH_CARD_TYPES[cardType].name}」数量为 0，赢牌摇骰子可抽取补充`);
  }

  if (!secret.wishIntelByUid) {
    secret.wishIntelByUid = {};
  }
  if (!secret.wishIntelByUid[uid]) {
    secret.wishIntelByUid[uid] = { peekedOpponents: {}, peekedBoard: null };
  }

  const intel = secret.wishIntelByUid[uid];
  let revealPayload = null;

  if (cardType === 'peek_opponent') {
    const targetUid = String(payload.targetUid || '');
    const targetSeat = table.seats.find(
      (s) => s.uid === targetUid && s.uid !== uid && s.inHand && !s.folded
    );
    if (!targetSeat) {
      throw new Error('请选择一位本手仍在局中的对手');
    }
    const targetCards = (secret.holeCardsByUid && secret.holeCardsByUid[targetUid]) || [];
    if (targetCards.length === 0) {
      throw new Error('该对手暂无手牌可查看');
    }
    const alreadySeen = new Set((intel.peekedOpponents[targetUid] || []).map((c) => c.id));
    const unseen = targetCards.filter((c) => !alreadySeen.has(c.id));
    if (unseen.length === 0) {
      throw new Error('你已经看穿过该对手的全部底牌了');
    }
    const picked = unseen[randomInt(unseen.length)];

    intel.peekedOpponents[targetUid] = [...(intel.peekedOpponents[targetUid] || []), picked];
    seat.wishCards.peek_opponent = Math.max(0, (seat.wishCards.peek_opponent || 0) - 1);

    const msg = `👁️ ${seat.name} 使用【窥牌卡】，查看了 ${targetSeat.name} 的一张底牌！`;
    pushLog(table, msg, 'wish');
    setLastEvent(table, {
      kind: 'wish',
      actorUid: seat.uid,
      actorName: seat.name,
      text: msg,
    });
    revealPayload = { type: 'peek_opponent', targetUid, targetName: targetSeat.name, card: picked };
  } else if (cardType === 'peek_board') {
    const boardCount = (table.communityCards || []).length;
    if (boardCount >= 5) {
      throw new Error('5 张公共牌已全部发出，本手已无未发底牌可预知');
    }
    if (!Array.isArray(secret.deck) || secret.deck.length < 2) {
      throw new Error('牌堆剩余牌数不足');
    }
    // Engine burns deck[len - 1] then pops deck[len - 2] as the next community card
    const nextCard = secret.deck[secret.deck.length - 2];
    const nextStreetName = boardCount === 0 ? '翻牌第 1 张' : boardCount === 3 ? '转牌 TURN' : '河牌 RIVER';
    intel.peekedBoard = {
      slotIndex: boardCount,
      label: nextStreetName,
      card: nextCard,
    };
    seat.wishCards.peek_board = Math.max(0, (seat.wishCards.peek_board || 0) - 1);

    const msg = `🔮 ${seat.name} 使用【预知卡】，提前看穿了一张未发底牌！`;
    pushLog(table, msg, 'wish');
    setLastEvent(table, {
      kind: 'wish',
      actorUid: seat.uid,
      actorName: seat.name,
      text: msg,
    });
    revealPayload = { type: 'peek_board', slotIndex: boardCount, label: nextStreetName, card: nextCard };
  } else if (cardType === 'swap_card') {
    const cardIndex = Number(payload.cardIndex);
    const wishSuit = String(payload.wishSuit || '');
    const wishRank = Number(payload.wishRank);
    const myCards = (secret.holeCardsByUid && secret.holeCardsByUid[uid]) || [];

    if ((cardIndex !== 0 && cardIndex !== 1) || myCards.length < 2) {
      throw new Error('请选择要替换的第 1 张或第 2 张手牌');
    }
    if (!SUITS.includes(wishSuit) || !RANKS.includes(wishRank)) {
      throw new Error('请选择要许愿的固定花色和点数');
    }

    const desiredId = `${wishRank}_${wishSuit}`;
    const desiredLabel = `${SUIT_SYMBOLS[wishSuit]}${RANK_LABELS[wishRank]}`;

    // Prevent accidental self-duplicate or wishing for a visible board card (without wasting the card)
    const alreadyInMyHand = myCards.some((c) => c.id === desiredId);
    const alreadyOnBoard = (table.communityCards || []).some((c) => c.id === desiredId);
    if (alreadyInMyHand || alreadyOnBoard) {
      throw new Error(`${desiredLabel} 已经在你的手牌或公共牌中，请许愿其他牌`);
    }

    // Consume 1 Wish Card immediately — whether it succeeds or fails, it is used/destroyed
    seat.wishCards.swap_card = Math.max(0, (seat.wishCards.swap_card || 0) - 1);

    // Check if the desired card is currently held by any other player in this hand
    const heldByOther = Object.entries(secret.holeCardsByUid || {}).some(
      ([otherUid, cards]) =>
        otherUid !== uid && Array.isArray(cards) && cards.some((c) => c.id === desiredId)
    );

    if (heldByOther) {
      const msg = `💔 ${seat.name} 发动【许愿卡】失败，许愿卡直接销毁！`;
      pushLog(table, msg, 'wish');
      setLastEvent(table, {
        kind: 'wish_fail',
        actorUid: seat.uid,
        actorName: seat.name,
        text: msg,
      });
      revealPayload = {
        type: 'swap_card',
        success: false,
        cardIndex,
        desiredLabel,
      };
    } else {
      // Remove desired card from remaining deck if present so it can never be dealt again
      let wishedCard = null;
      if (Array.isArray(secret.deck)) {
        const deckIdx = secret.deck.findIndex((c) => c.id === desiredId);
        if (deckIdx !== -1) {
          wishedCard = secret.deck.splice(deckIdx, 1)[0];
        }
      }
      if (!wishedCard) {
        // Card was previously burned off the deck and is held by nobody — safely conjure it
        wishedCard = {
          id: desiredId,
          rank: wishRank,
          suit: wishSuit,
          label: RANK_LABELS[wishRank],
        };
      }

      const oldCard = myCards[cardIndex];
      myCards[cardIndex] = wishedCard;
      secret.holeCardsByUid[uid] = myCards;

      const msg = `🌟 ${seat.name} 发动【许愿卡】成功，秘密换入了心仪之牌！`;
      pushLog(table, msg, 'wish');
      setLastEvent(table, {
        kind: 'wish',
        actorUid: seat.uid,
        actorName: seat.name,
        text: msg,
      });
      revealPayload = {
        type: 'swap_card',
        success: true,
        cardIndex,
        oldCard,
        newCard: wishedCard,
        desiredLabel,
      };
    }
  }

  table.updatedAt = Date.now();
  secret.updatedAt = Date.now();

  return { table, secret, reveal: revealPayload };
}

/**
 * Hand Winner Dice Bonus:
 * Each hand's human winner may roll 1 custom die (standard / balanced / gambler 11117),
 * guessing either Big/Small (+1 prop card) or an exact number (+2 prop cards for rare faces).
 * Total held prop cards are strictly capped at MAX_WISH_CARDS (3).
 */
export function applyWinnerDiceRoll(
  tableInput,
  uid,
  diceId,
  betType,
  targetNumberInput = null,
  forcedFaceIndex = null
) {
  const table = structuredClone(tableInput);

  if (table.status !== 'showdown' || table.matchFinished) {
    throw new Error('只有每局结算后的赢家才能摇骰子');
  }
  if (!table.diceBonus || table.diceBonus.handNumber !== table.handNumber) {
    throw new Error('本局暂无可摇的赢家骰子');
  }
  if (!Array.isArray(table.diceBonus.eligibleUids) || !table.diceBonus.eligibleUids.includes(uid)) {
    throw new Error('只有本局主池赢家才能摇骰子抽道具卡（副池赢家不可抽）');
  }
  if (table.diceBonus.rolls && table.diceBonus.rolls[uid]) {
    throw new Error('本局你已经摇过骰子了');
  }

  const seat = table.seats.find((s) => s.uid === uid);
  if (!seat || seat.isBot) {
    throw new Error('未找到有效的玩家座位');
  }
  if (!seat.wishCards) {
    seat.wishCards = createInitialWishCards();
  }

  const currentTotal = getTotalWishCards(seat.wishCards);
  if (currentTotal >= MAX_WISH_CARDS) {
    throw new Error(`你的道具卡已满 ${MAX_WISH_CARDS} 张上限，消耗后再赢牌可继续摇骰子`);
  }

  const dice = WINNER_DICE_TYPES[diceId];
  if (!dice) {
    throw new Error('请选择有效的骰子类型');
  }
  if (!['small', 'big', 'exact'].includes(betType)) {
    throw new Error('请选择猜大、猜小或指定具体数字');
  }

  let targetNumber = null;
  if (betType === 'exact') {
    targetNumber = Number(targetNumberInput);
    if (!Number.isInteger(targetNumber) || !dice.faces.includes(targetNumber)) {
      throw new Error('所选数字不在该骰子的点数范围内');
    }
  }

  const faceIndex =
    Number.isInteger(forcedFaceIndex) && forcedFaceIndex >= 0 && forcedFaceIndex < dice.faces.length
      ? forcedFaceIndex
      : randomInt(dice.faces.length);
  const rolledValue = dice.faces[faceIndex];
  const rolledSide = rolledValue <= dice.smallMax ? 'small' : 'big';

  let won = false;
  let baseReward = 0;
  let backlash = false;
  let betLabel = '';

  if (dice.id === 'gambler') {
    const bettingHigh = betType === 'big' || (betType === 'exact' && targetNumber === 7);
    if (bettingHigh) {
      betLabel = betType === 'exact' ? '精准押 7' : '押大 (7)';
      won = rolledValue === 7;
      baseReward = won ? 2 : 0;
    } else {
      betLabel = betType === 'exact' ? '押 1' : '押小 (1)';
      won = rolledValue === 1;
      baseReward = won ? 1 : 0;
      backlash = rolledValue === 7;
    }
  } else if (betType === 'small') {
    betLabel = dice.smallLabel;
    won = rolledSide === 'small';
    baseReward = won ? 1 : 0;
  } else if (betType === 'big') {
    betLabel = dice.bigLabel;
    won = rolledSide === 'big';
    baseReward = won ? 1 : 0;
  } else {
    betLabel = `精准数字 ${targetNumber}`;
    won = rolledValue === targetNumber;
    const faceOccurrences = dice.faces.filter((f) => f === targetNumber).length;
    baseReward = won ? (faceOccurrences === 1 ? 2 : 1) : 0;
  }

  const wishPool = Object.keys(WISH_CARD_TYPES);
  const drawnCards = [];
  let cappedByLimit = false;
  let lostCard = null;

  if (won && baseReward > 0) {
    const capacity = Math.max(0, MAX_WISH_CARDS - currentTotal);
    const grantCount = Math.min(baseReward, capacity);
    cappedByLimit = baseReward > capacity;
    for (let i = 0; i < grantCount; i++) {
      const pickedId = wishPool[randomInt(wishPool.length)];
      seat.wishCards[pickedId] = (seat.wishCards[pickedId] || 0) + 1;
      const meta = WISH_CARD_TYPES[pickedId];
      drawnCards.push({ id: pickedId, name: meta.name, icon: meta.icon });
    }
  } else if (backlash) {
    const ownedPool = [];
    for (const key of wishPool) {
      const cnt = seat.wishCards[key] || 0;
      for (let i = 0; i < cnt; i++) ownedPool.push(key);
    }
    if (ownedPool.length > 0) {
      const lostId = ownedPool[randomInt(ownedPool.length)];
      seat.wishCards[lostId] = Math.max(0, (seat.wishCards[lostId] || 0) - 1);
      const meta = WISH_CARD_TYPES[lostId];
      lostCard = { id: lostId, name: meta.name, icon: meta.icon };
    }
  }

  const result = {
    uid,
    name: seat.name,
    diceId: dice.id,
    diceName: dice.name,
    diceIcon: dice.icon,
    betType,
    betLabel,
    targetNumber,
    rolledValue,
    rolledSide,
    won,
    backlash,
    baseReward,
    drawnCards,
    cappedByLimit,
    lostCard,
    totalAfter: getTotalWishCards(seat.wishCards),
    rolledAt: Date.now(),
  };

  if (!table.diceBonus.rolls) table.diceBonus.rolls = {};
  table.diceBonus.rolls[uid] = result;

  let logText;
  if (won) {
    const cardsSummary = drawnCards.map((c) => `${c.icon}${c.name}`).join(' + ');
    logText = `🎲 ${seat.name} 用【${dice.shortName}】${betLabel} 摇出【${rolledValue}】命中！抽中 ${cardsSummary}${
      cappedByLimit ? '（已满3张上限）' : ''
    }`;
  } else if (backlash) {
    logText = lostCard
      ? `💥 ${seat.name} 用【赌狗骰】${betLabel} 爆出【7】反噬！销毁了 ${lostCard.icon}${lostCard.name}`
      : `💥 ${seat.name} 用【赌狗骰】${betLabel} 爆出【7】未命中！`;
  } else {
    logText = `🎲 ${seat.name} 用【${dice.shortName}】${betLabel} 摇出【${rolledValue}】，差一点点`;
  }

  pushLog(table, logText, won ? 'wish' : 'info');
  setLastEvent(table, {
    kind: won ? 'dice_win' : 'dice_lose',
    actorUid: seat.uid,
    actorName: seat.name,
    text: logText,
  });

  table.updatedAt = Date.now();
  return { table, result };
}

/**
 * Consume 1 Timebank Card (+15s) while it is the player's turn.
 * Each human player starts a match with INITIAL_TIMEBANK_CARDS (5) cards.
 */
export function applyTimebankCard(tableInput, uid, nowInput = Date.now()) {
  const table = structuredClone(tableInput);

  if (table.status !== 'playing') {
    throw new Error('加时卡只能在牌局进行中使用');
  }

  const seat = table.seats.find((s) => s.uid === uid);
  if (!seat || seat.isBot || !seat.inHand || seat.folded) {
    throw new Error('你当前不在本手牌局中');
  }
  if (seat.seatIndex !== table.activeSeatIndex) {
    throw new Error('只有在轮到你思考行动时才能使用加时卡');
  }

  const remaining = Math.max(
    0,
    Math.floor(
      seat.timebankCards !== undefined && seat.timebankCards !== null
        ? Number(seat.timebankCards)
        : INITIAL_TIMEBANK_CARDS
    )
  );
  if (remaining <= 0) {
    throw new Error('你的加时卡已用完（每轮共 5 张）');
  }

  const now = Number(nowInput) || Date.now();
  seat.timebankCards = remaining - 1;
  const baseDeadline = Math.max(now, Number(table.turnDeadline) || now);
  table.turnDeadline = baseDeadline + TIMEBANK_BONUS_MS;
  table.turnDurationMs = (Number(table.turnDurationMs) || TURN_DURATION_MS) + TIMEBANK_BONUS_MS;

  const text = `⏱️ ${seat.name} 使用加时卡 +15秒（剩余 ${seat.timebankCards} 张）`;
  pushLog(table, text, 'info');
  setLastEvent(table, {
    kind: 'timebank',
    actorUid: seat.uid,
    actorName: seat.name,
    remaining: seat.timebankCards,
    text,
  });
  table.updatedAt = now;
  return { table, remaining: seat.timebankCards, turnDeadline: table.turnDeadline };
}

/**
 * Enforce 30s turn timeout on the server (anti-cheat: rejects early triggers).
 * Auto-checks if toCall === 0, otherwise auto-folds.
 */
export function applyTurnTimeout(tableInput, secretInput, nowInput = Date.now()) {
  const now = Number(nowInput) || Date.now();
  if (!tableInput || tableInput.status !== 'playing') {
    return { table: tableInput, secret: secretInput, timedOut: false, reason: 'not_playing' };
  }
  const activeSeat = (tableInput.seats || []).find(
    (s) => s.seatIndex === tableInput.activeSeatIndex
  );
  if (!activeSeat || activeSeat.isBot || !activeSeat.inHand || activeSeat.folded) {
    return { table: tableInput, secret: secretInput, timedOut: false, reason: 'no_human_actor' };
  }
  const deadline = Number(tableInput.turnDeadline) || 0;
  if (!deadline || now < deadline - 200) {
    return { table: tableInput, secret: secretInput, timedOut: false, reason: 'not_expired' };
  }

  const toCall = Math.max(0, (tableInput.currentBet || 0) - (activeSeat.bet || 0));
  const autoAction = toCall === 0 ? 'check' : 'fold';
  const next = applyPlayerAction(tableInput, secretInput, activeSeat.uid, autoAction, 0);

  const updatedSeat = next.table.seats.find((s) => s.uid === activeSeat.uid);
  if (updatedSeat) {
    updatedSeat.lastAction = autoAction === 'check' ? '超时过牌' : '超时弃牌';
  }
  const timeoutMsg =
    autoAction === 'check'
      ? `⏱️ ${activeSeat.name} 思考超时，系统自动过牌`
      : `⏱️ ${activeSeat.name} 思考超时，系统自动弃牌`;
  pushLog(next.table, timeoutMsg, autoAction === 'check' ? 'check' : 'fold');

  if (next.table.lastEvent) {
    next.table.lastEvent.isTimeout = true;
    if (next.table.lastEvent.kind === 'check' || next.table.lastEvent.kind === 'fold') {
      next.table.lastEvent.text = timeoutMsg;
    }
  }
  next.table.updatedAt = now;
  return {
    table: next.table,
    secret: next.secret,
    timedOut: true,
    action: autoAction,
    actorUid: activeSeat.uid,
  };
}

export function decideBotAction(table, botSeat, holeCards) {
  const toCall = Math.max(0, table.currentBet - botSeat.bet);
  const pot = Math.max(table.pot, table.bigBlind);
  const style = botSeat.botStyle || 'balanced';
  const rand = randomInt(100) / 100;

  let strength = 0.35;
  if (table.communityCards.length === 0 && holeCards.length === 2) {
    const [c1, c2] = holeCards;
    const high = Math.max(c1.rank, c2.rank);
    const low = Math.min(c1.rank, c2.rank);
    const isPair = c1.rank === c2.rank;
    const isSuited = c1.suit === c2.suit;
    const gap = high - low;
    strength = (high / 14) * 0.45 + (low / 14) * 0.2;
    if (isPair) strength += 0.32 + (high / 14) * 0.15;
    if (isSuited) strength += 0.08;
    if (gap <= 2 && high >= 8) strength += 0.06;
    strength = Math.min(0.98, strength);
  } else {
    const ev = evaluateHand([...holeCards, ...table.communityCards]);
    if (ev) {
      const rankStrength = [0.24, 0.52, 0.72, 0.82, 0.88, 0.91, 0.95, 0.98, 0.99, 1.0];
      strength = rankStrength[ev.rank] ?? 0.35;
      if (ev.rank <= 1 && holeCards.length === 2) {
        const hi = Math.max(holeCards[0].rank, holeCards[1].rank);
        strength += ((hi - 7) / 14) * 0.08;
      }
    }
  }

  if (style === 'aggressive') strength += 0.1;
  if (style === 'tight') strength -= 0.08;
  if (style === 'tricky' && rand > 0.78) strength += 0.18;

  const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
  const minRaiseTo = table.currentBet + Math.max(table.minRaise, table.bigBlind);
  const maxBet = botSeat.bet + botSeat.chips;

  if (toCall === 0) {
    if (strength > 0.72 && rand > 0.25 && maxBet >= minRaiseTo) {
      const desired = Math.min(
        maxBet,
        Math.max(minRaiseTo, Math.floor(table.currentBet + pot * (strength > 0.88 ? 0.75 : 0.5)))
      );
      return { action: 'raise', amount: desired };
    }
    if (style === 'aggressive' && rand > 0.72 && maxBet >= minRaiseTo) {
      return { action: 'raise', amount: Math.min(maxBet, minRaiseTo) };
    }
    return { action: 'check', amount: 0 };
  }

  if (strength > 0.85 && rand > 0.3 && maxBet > table.currentBet) {
    if (strength > 0.93 && rand > 0.55) {
      return { action: 'allin', amount: maxBet };
    }
    const desired = Math.min(
      maxBet,
      Math.max(minRaiseTo, Math.floor(table.currentBet + pot * 0.65))
    );
    return { action: 'raise', amount: desired };
  }

  const callThreshold = Math.min(0.82, potOdds + (style === 'tight' ? 0.14 : 0.04));
  if (strength >= callThreshold || toCall <= table.bigBlind) {
    return { action: 'call', amount: 0 };
  }

  if (strength > 0.45 && toCall < botSeat.chips * 0.2 && rand > 0.55) {
    return { action: 'call', amount: 0 };
  }

  return { action: 'fold', amount: 0 };
}
