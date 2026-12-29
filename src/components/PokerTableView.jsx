import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Dices,
  Eye,
  Flame,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trophy,
  UserMinus,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import PlayingCard from './PlayingCard.jsx';
import ScoreboardModal from './ScoreboardModal.jsx';
import WinnerDiceModal from './WinnerDiceModal.jsx';
import AiCoachModal from './AiCoachModal.jsx';
import { isImageAvatar } from '../api.js';
import { sfx } from '../sound.js';

const STREET_LABELS = {
  waiting: '等待发牌',
  preflop: '翻牌前',
  flop: '翻牌圈',
  turn: '转牌圈',
  river: '河牌圈',
  showdown: '摊牌结算',
};

const QUICK_EMOTES = [
  '🔥 ALL-IN!',
  '😎 稳如老狗',
  '🤡 小丑竟是我',
  '💰 拿来吧你',
  '😱 发牌员针对我',
  '👏 好牌！',
];

const WISH_CARDS_CONFIG = [
  {
    id: 'peek_opponent',
    name: '窥牌卡',
    short: '窥牌',
    desc: '秘密查看任意一位对手的 1 张底牌',
    icon: '👁️',
    accent: 'violet',
  },
  {
    id: 'peek_board',
    name: '预知卡',
    short: '预知',
    desc: '提前查看牌堆下一张将发出的公共底牌',
    icon: '🔮',
    accent: 'cyan',
  },
  {
    id: 'swap_card',
    name: '许愿卡',
    short: '许愿',
    desc: '指定固定花色与点数换牌；若在他人手中则失败销毁',
    icon: '🌟',
    accent: 'gold',
  },
];

const WISH_SUITS = [
  { id: 'spades', symbol: '♠', label: '黑桃', colorClass: 'suit-spades' },
  { id: 'hearts', symbol: '♥', label: '红桃', colorClass: 'suit-hearts' },
  { id: 'diamonds', symbol: '♦', label: '方片', colorClass: 'suit-diamonds-4c' },
  { id: 'clubs', symbol: '♣', label: '梅花', colorClass: 'suit-clubs-4c' },
];

const WISH_RANKS = [
  { rank: 14, label: 'A' },
  { rank: 13, label: 'K' },
  { rank: 12, label: 'Q' },
  { rank: 11, label: 'J' },
  { rank: 10, label: '10' },
  { rank: 9, label: '9' },
  { rank: 8, label: '8' },
  { rank: 7, label: '7' },
  { rank: 6, label: '6' },
  { rank: 5, label: '5' },
  { rank: 4, label: '4' },
  { rank: 3, label: '3' },
  { rank: 2, label: '2' },
];

// Clockwise opponent slot positions straddling the outer rail of the wide desktop oval (WePoker spacious full-ring)
const OPPONENT_POSITIONS = {
  1: [{ left: '50%', top: '-2%', side: 'top' }],
  2: [
    { left: '24%', top: '0%', side: 'top' },
    { left: '76%', top: '0%', side: 'top' },
  ],
  3: [
    { left: '-1%', top: '48%', side: 'left' },
    { left: '50%', top: '-2%', side: 'top' },
    { left: '101%', top: '48%', side: 'right' },
  ],
  4: [
    { left: '0%', top: '64%', side: 'left' },
    { left: '24%', top: '0%', side: 'top' },
    { left: '76%', top: '0%', side: 'top' },
    { left: '100%', top: '64%', side: 'right' },
  ],
  5: [
    { left: '0%', top: '70%', side: 'left' },
    { left: '5%', top: '16%', side: 'left' },
    { left: '50%', top: '-2%', side: 'top' },
    { left: '95%', top: '16%', side: 'right' },
    { left: '100%', top: '70%', side: 'right' },
  ],
  6: [
    { left: '1%', top: '76%', side: 'left' },
    { left: '-1%', top: '26%', side: 'left' },
    { left: '32%', top: '-2%', side: 'top' },
    { left: '68%', top: '-2%', side: 'top' },
    { left: '101%', top: '26%', side: 'right' },
    { left: '99%', top: '76%', side: 'right' },
  ],
  7: [
    { left: '2%', top: '80%', side: 'left' },
    { left: '-1%', top: '34%', side: 'left' },
    { left: '24%', top: '-1%', side: 'top' },
    { left: '50%', top: '-3%', side: 'top' },
    { left: '76%', top: '-1%', side: 'top' },
    { left: '101%', top: '34%', side: 'right' },
    { left: '98%', top: '80%', side: 'right' },
  ],
};

// Clockwise opponent slot positions straddling the outer rail of the vertical WePoker mobile oval
const MOBILE_OPPONENT_POSITIONS = {
  1: [{ left: '50%', top: '0%', side: 'top' }],
  2: [
    { left: '22%', top: '3%', side: 'top' },
    { left: '78%', top: '3%', side: 'top' },
  ],
  3: [
    { left: '0%', top: '46%', side: 'left' },
    { left: '50%', top: '0%', side: 'top' },
    { left: '100%', top: '46%', side: 'right' },
  ],
  4: [
    { left: '0%', top: '64%', side: 'left' },
    { left: '18%', top: '5%', side: 'top' },
    { left: '82%', top: '5%', side: 'top' },
    { left: '100%', top: '64%', side: 'right' },
  ],
  5: [
    { left: '1%', top: '74%', side: 'left' },
    { left: '0%', top: '26%', side: 'left' },
    { left: '50%', top: '-1%', side: 'top' },
    { left: '100%', top: '26%', side: 'right' },
    { left: '99%', top: '74%', side: 'right' },
  ],
  6: [
    { left: '2%', top: '80%', side: 'left' },
    { left: '-1%', top: '40%', side: 'left' },
    { left: '24%', top: '2%', side: 'top' },
    { left: '76%', top: '2%', side: 'top' },
    { left: '101%', top: '40%', side: 'right' },
    { left: '98%', top: '80%', side: 'right' },
  ],
  7: [
    { left: '3%', top: '84%', side: 'left' },
    { left: '-1%', top: '48%', side: 'left' },
    { left: '10%', top: '12%', side: 'left' },
    { left: '50%', top: '-2%', side: 'top' },
    { left: '90%', top: '12%', side: 'right' },
    { left: '101%', top: '48%', side: 'right' },
    { left: '97%', top: '84%', side: 'right' },
  ],
};

export default function PokerTableView({
  user,
  table,
  myHand,
  messages,
  fourColor,
  crtEnabled,
  muted,
  busy,
  onToggleFourColor,
  onToggleCrt,
  onToggleMute,
  onOpenRankings,
  onAction,
  onStartHand,
  onBotManage,
  onRebuy,
  onLeave,
  onSendMessage,
  onUseWishCard,
  onUseTimebank,
  onResetWishes,
  onRollWinnerDice,
  onAskAiCoach,
  onOpenProfile,
  clockOffset = 0,
}) {
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [rebuyModalOpen, setRebuyModalOpen] = useState(false);
  const [diceModalOpen, setDiceModalOpen] = useState(false);
  const [allInConfirmOpen, setAllInConfirmOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [aiCoachData, setAiCoachData] = useState(null);
  const [aiCoachError, setAiCoachError] = useState('');
  const [diceWaitRemainSec, setDiceWaitRemainSec] = useState(0);
  const [customRebuyInput, setCustomRebuyInput] = useState('');
  const autoOpenedDiceHandRef = useRef(-1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [raiseValue, setRaiseValue] = useState(0);
  const [customSliderOpen, setCustomSliderOpen] = useState(false);
  const [floatingEmote, setFloatingEmote] = useState(null);
  const [eventBanner, setEventBanner] = useState(null);
  const [potBumpKey, setPotBumpKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const runAiCoach = async () => {
    if (!onAskAiCoach) return;
    setAiCoachLoading(true);
    setAiCoachError('');
    const res = await onAskAiCoach();
    setAiCoachLoading(false);
    if (res?.error) {
      setAiCoachError(res.error);
    } else if (res?.analysis) {
      setAiCoachData(res.analysis);
    }
  };

  const openAiCoach = () => {
    sfx.playButton();
    setChatOpen(false);
    setMobileMenuOpen(false);
    setAiCoachOpen(true);
    runAiCoach();
  };

  // Wish Card modal state: null | 'peek_opponent' | 'peek_board' | 'swap_card'
  const [activeWishModal, setActiveWishModal] = useState(null);
  const [wishRevealBanner, setWishRevealBanner] = useState(null);
  const [wishCardIdx, setWishCardIdx] = useState(0);
  const [wishSuit, setWishSuit] = useState('spades');
  const [wishRank, setWishRank] = useState(14);

  const prevEventIdRef = useRef(table?.lastEvent?.id || '');
  const prevPotRef = useRef(table?.pot || 0);
  const prevMyTurnRef = useRef(false);
  const prevHandNumberRef = useRef(table?.handNumber || 0);
  const lastWarnTickRef = useRef('');
  const lastSeenMsgIdRef = useRef(messages[messages.length - 1]?.id || '');
  const eventTimerRef = useRef(null);
  const emoteTimerRef = useRef(null);
  const wishTimerRef = useRef(null);

  const dismissEventBanner = () => {
    if (eventTimerRef.current) {
      clearTimeout(eventTimerRef.current);
      eventTimerRef.current = null;
    }
    setEventBanner(null);
  };

  const dismissWishBanner = () => {
    if (wishTimerRef.current) {
      clearTimeout(wishTimerRef.current);
      wishTimerRef.current = null;
    }
    setWishRevealBanner(null);
  };

  const dismissFloatingEmote = () => {
    if (emoteTimerRef.current) {
      clearTimeout(emoteTimerRef.current);
      emoteTimerRef.current = null;
    }
    setFloatingEmote(null);
  };

  useEffect(() => {
    return () => {
      if (eventTimerRef.current) clearTimeout(eventTimerRef.current);
      if (emoteTimerRef.current) clearTimeout(emoteTimerRef.current);
      if (wishTimerRef.current) clearTimeout(wishTimerRef.current);
    };
  }, []);

  const seatsSorted = useMemo(
    () => [...(table?.seats || [])].sort((a, b) => a.seatIndex - b.seatIndex),
    [table?.seats]
  );

  const mySeat = useMemo(
    () => seatsSorted.find((s) => s.uid === user?.uid) || null,
    [seatsSorted, user?.uid]
  );

  const isHost = table?.hostId === user?.uid;
  const isMyTurn =
    table?.status === 'playing' &&
    mySeat &&
    mySeat.inHand &&
    !mySeat.folded &&
    !mySeat.allIn &&
    table.activeSeatIndex === mySeat.seatIndex;

  const activeSeat = seatsSorted.find((s) => s.seatIndex === table?.activeSeatIndex) || null;

  // Arrange opponents clockwise starting after hero seat
  const opponents = useMemo(() => {
    if (!mySeat) return seatsSorted;
    const myIdx = seatsSorted.findIndex((s) => s.uid === mySeat.uid);
    if (myIdx === -1) return seatsSorted;
    return [...seatsSorted.slice(myIdx + 1), ...seatsSorted.slice(0, myIdx)];
  }, [seatsSorted, mySeat]);

  const activeOpponentsInHand = useMemo(
    () => opponents.filter((s) => s.inHand && !s.folded),
    [opponents]
  );

  const toCall = mySeat ? Math.max(0, (table?.currentBet || 0) - (mySeat.bet || 0)) : 0;
  const maxTotalBet = mySeat ? (mySeat.bet || 0) + (mySeat.chips || 0) : 0;
  const minRaiseTo = Math.min(
    maxTotalBet,
    (table?.currentBet || 0) + Math.max(table?.minRaise || 0, table?.bigBlind || 20)
  );
  const canRaise = isMyTurn && maxTotalBet > (table?.currentBet || 0);

  // Build deduplicated 1-tap Quick Bet presets always visible outside when it's your turn!
  const quickBetPresets = useMemo(() => {
    if (!canRaise) return [];
    const pot = Math.max(table?.pot || 0, table?.bigBlind || 20);
    const curBet = table?.currentBet || 0;
    const raw = [
      { label: '最小', amount: minRaiseTo },
      { label: '1/2池', amount: Math.max(minRaiseTo, Math.floor(pot * 0.5) + curBet) },
      { label: '满池', amount: Math.max(minRaiseTo, pot + curBet) },
      { label: '2×池', amount: Math.max(minRaiseTo, pot * 2 + curBet) },
    ];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      const clamped = Math.min(maxTotalBet, Math.max(minRaiseTo, item.amount));
      if (clamped >= maxTotalBet && out.some((x) => x.amount === maxTotalBet)) continue;
      if (seen.has(clamped)) continue;
      seen.add(clamped);
      out.push({
        label: clamped === maxTotalBet ? '全下' : item.label,
        amount: clamped,
        isAllIn: clamped === maxTotalBet,
      });
    }
    return out;
  }, [canRaise, table?.pot, table?.bigBlind, table?.currentBet, minRaiseTo, maxTotalBet]);

  useEffect(() => {
    if (isMyTurn) {
      setRaiseValue(minRaiseTo);
    } else {
      setCustomSliderOpen(false);
    }
  }, [isMyTurn, minRaiseTo, table?.street, table?.handNumber]);

  // Live 250ms clock ticker during active play or brief inter-hand settlement cooldown
  useEffect(() => {
    const needTick =
      (table?.status === 'playing' && Number(table?.turnDeadline) > 0) ||
      (table?.status === 'showdown' && Number(table?.showdownAt) > 0);
    if (!needTick) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [table?.status, table?.turnDeadline, table?.showdownAt]);

  const serverNow = nowMs + clockOffset;
  const turnRemainSec =
    table?.status === 'playing' && Number(table?.turnDeadline) > 0
      ? Math.max(0, Math.ceil((Number(table.turnDeadline) - serverNow) / 1000))
      : 0;
  const interHandCooldownSec =
    table?.status === 'showdown' && Number(table?.showdownAt) > 0
      ? Math.max(0, Math.ceil((Number(table.showdownAt) + 2200 - serverNow) / 1000))
      : 0;
  const myTimebankLeft = mySeat
    ? Math.max(
        0,
        Math.floor(
          mySeat.timebankCards !== undefined && mySeat.timebankCards !== null
            ? Number(mySeat.timebankCards)
            : 5
        )
      )
    : 0;

  // Cleanly clear all lingering banners, modals, and pending SFX when a new hand starts
  useEffect(() => {
    const curHand = table?.handNumber || 0;
    if (curHand !== prevHandNumberRef.current) {
      prevHandNumberRef.current = curHand;
      dismissEventBanner();
      dismissWishBanner();
      setActiveWishModal(null);
      setDiceModalOpen(false);
      setAllInConfirmOpen(false);
      setCustomSliderOpen(false);
      sfx.cancelPending();
    }
  }, [table?.handNumber]);

  // Play turn chime when it becomes YOUR turn
  useEffect(() => {
    if (isMyTurn && !prevMyTurnRef.current) {
      sfx.playYourTurn();
    }
    prevMyTurnRef.current = Boolean(isMyTurn);
  }, [isMyTurn]);

  // Play subtle warning tick during final 5 seconds of YOUR turn
  useEffect(() => {
    if (!isMyTurn || turnRemainSec <= 0 || turnRemainSec > 5) return;
    const tickKey = `${table?.handNumber || 0}_${table?.activeSeatIndex}_${turnRemainSec}`;
    if (lastWarnTickRef.current !== tickKey) {
      lastWarnTickRef.current = tickKey;
      sfx.playTimeoutWarn();
    }
  }, [isMyTurn, turnRemainSec, table?.handNumber, table?.activeSeatIndex]);

  // Animate pot pulse when pot grows
  useEffect(() => {
    if ((table?.pot || 0) > prevPotRef.current) {
      setPotBumpKey((k) => k + 1);
    }
    prevPotRef.current = table?.pot || 0;
  }, [table?.pot]);

  // Trigger rich audio + dramatic Bet/Wish callout banner on table events
  // Self-triggered actions already played immediate local SFX on click, so skip replaying them on SSE echo!
  useEffect(() => {
    const ev = table?.lastEvent;
    if (!ev || !ev.id || ev.id === prevEventIdRef.current) return;
    prevEventIdRef.current = ev.id;

    const isSelfActor = Boolean(ev.actorUid && ev.actorUid === user?.uid && !ev.isTimeout);

    if (ev.kind === 'win') {
      sfx.playWin();
    } else if (ev.kind === 'street') {
      sfx.playDealCascade(2);
    } else if (!isSelfActor) {
      if (ev.kind === 'deal') sfx.playDealCascade(3);
      else if (ev.kind === 'check') sfx.playCheck();
      else if (ev.kind === 'call') sfx.playChip();
      else if (ev.kind === 'raise') sfx.playRaise();
      else if (ev.kind === 'allin') sfx.playAllIn();
      else if (ev.kind === 'fold') sfx.playFold();
      else if (ev.kind === 'wish') sfx.playWishCard();
      else if (ev.kind === 'wish_fail') sfx.playWishFail();
      else if (ev.kind === 'dice_win') sfx.playDiceWin();
      else if (ev.kind === 'dice_lose') sfx.playWishFail();
      else if (ev.kind === 'rebuy') sfx.playChip();
      else if (ev.kind === 'timebank') sfx.playTimebank();
    }

    const showBanner =
      Boolean(ev.text) &&
      (ev.isTimeout ||
        [
          'raise',
          'allin',
          'call',
          'wish',
          'wish_fail',
          'rebuy',
          'dice_win',
          'dice_lose',
          'timebank',
        ].includes(ev.kind));

    if (showBanner) {
      if (eventTimerRef.current) clearTimeout(eventTimerRef.current);
      setEventBanner(ev);
      const duration =
        ev.isTimeout ||
        ['wish', 'wish_fail', 'allin', 'rebuy', 'dice_win', 'dice_lose', 'timebank'].includes(
          ev.kind
        )
          ? 1800
          : 950;
      eventTimerRef.current = setTimeout(() => {
        setEventBanner((cur) => (cur?.id === ev.id ? null : cur));
        eventTimerRef.current = null;
      }, duration);
    }
  }, [table?.lastEvent, user?.uid]);

  useEffect(() => {
    if (table?.status !== 'showdown') {
      setDiceModalOpen(false);
    }
  }, [table?.status, table?.handNumber]);

  useEffect(() => {
    if (!isMyTurn) {
      setAllInConfirmOpen(false);
    }
  }, [isMyTurn]);

  // Show floating message/emote toast when a new chat or emote arrives (ref-managed timer so SSE updates never cancel it!)
  useEffect(() => {
    if (!messages.length) return;
    const latest = messages[messages.length - 1];
    if (!latest?.id || latest.id === lastSeenMsgIdRef.current) return;
    lastSeenMsgIdRef.current = latest.id;

    // Ignore stale history messages when first joining a room
    const ageMs = latest.createdAt ? Date.now() - latest.createdAt : 0;
    if (ageMs > 8000) return;

    if (latest.kind === 'emote' || (latest.kind === 'chat' && !chatOpen)) {
      if (emoteTimerRef.current) clearTimeout(emoteTimerRef.current);
      setFloatingEmote({ id: latest.id, sender: latest.senderName, text: latest.text });
      emoteTimerRef.current = setTimeout(() => {
        setFloatingEmote((cur) => (cur?.id === latest.id ? null : cur));
        emoteTimerRef.current = null;
      }, latest.kind === 'emote' ? 1500 : 1800);
    }
  }, [messages, chatOpen]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    if (!isMyTurn || busy) return undefined;
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (allInConfirmOpen) return;
      const k = e.key.toLowerCase();
      if (k === 'f') {
        sfx.playFold();
        onAction('fold');
      } else if (k === 'c') {
        if (toCall === 0) {
          sfx.playCheck();
          onAction('check');
        } else {
          sfx.playChip();
          onAction('call');
        }
      } else if (k === 'r' && canRaise) {
        if (raiseValue >= maxTotalBet) {
          sfx.playButton();
          setAllInConfirmOpen(true);
        } else {
          sfx.playRaise();
          onAction('raise', raiseValue);
        }
      } else if (k === 'a') {
        sfx.playButton();
        setAllInConfirmOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, busy, allInConfirmOpen, toCall, canRaise, raiseValue, maxTotalBet, onAction]);

  const winningCardSet = useMemo(() => {
    const set = new Set();
    if (table?.status === 'showdown') {
      for (const w of table.winners || []) {
        for (const cid of w.bestCardIds || []) set.add(cid);
      }
    }
    return set;
  }, [table?.status, table?.winners]);

  const winnerUidSet = useMemo(
    () => new Set((table?.winners || []).map((w) => w.uid)),
    [table?.winners]
  );

  const handleCopyInvite = async () => {
    sfx.playButton();
    const inviteUrl = `${window.location.origin}/?room=${table.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('复制邀请链接发给好友：', inviteUrl);
    }
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    sfx.playButton();
    onSendMessage(txt, 'chat');
    setChatInput('');
  };

  const holeCards =
    myHand?.handNumber === table?.handNumber && Array.isArray(myHand?.cards)
      ? myHand.cards
      : mySeat?.revealedCards || [];

  const liveEval =
    myHand?.handNumber === table?.handNumber ? myHand?.evaluation : null;

  const wishIntel =
    myHand?.handNumber === table?.handNumber && myHand?.wishIntel
      ? myHand.wishIntel
      : { peekedOpponents: {}, peekedBoard: null };

  const myWishCards = mySeat?.wishCards || { peek_opponent: 0, peek_board: 0, swap_card: 0 };
  const canUseWishNow = Boolean(
    table?.status === 'playing' && mySeat && mySeat.inHand && !mySeat.folded && !busy
  );

  const visibleCardIds = useMemo(() => {
    const set = new Set();
    for (const c of holeCards) set.add(c.id);
    for (const c of table?.communityCards || []) set.add(c.id);
    return set;
  }, [holeCards, table?.communityCards]);

  const triggerWish = async (cardType, payload = {}) => {
    const reveal = await onUseWishCard(cardType, payload);
    setActiveWishModal(null);
    if (reveal) {
      if (reveal.success === false) {
        sfx.playWishFail();
      } else {
        sfx.playWishCard();
      }
      if (wishTimerRef.current) clearTimeout(wishTimerRef.current);
      setWishRevealBanner(reveal);
      wishTimerRef.current = setTimeout(() => {
        setWishRevealBanner(null);
        wishTimerRef.current = null;
      }, 1900);
    }
  };

  const handleWishCardClick = (cardId) => {
    if (!canUseWishNow) return;
    if ((myWishCards[cardId] || 0) <= 0) return;
    sfx.playButton();
    if (cardId === 'peek_board' && (table.communityCards?.length || 0) >= 5) return;
    if (cardId === 'peek_opponent' && activeOpponentsInHand.length === 0) return;
    if (cardId === 'swap_card') {
      setWishCardIdx(0);
      // Pre-select the first available card not already in hero's hand or on board
      let pickedSuit = 'spades';
      let pickedRank = 14;
      outer: for (const r of WISH_RANKS) {
        for (const s of WISH_SUITS) {
          if (!visibleCardIds.has(`${r.rank}_${s.id}`)) {
            pickedSuit = s.id;
            pickedRank = r.rank;
            break outer;
          }
        }
      }
      setWishSuit(pickedSuit);
      setWishRank(pickedRank);
    }
    setActiveWishModal(cardId);
  };

  const myHighlightSet = useMemo(() => {
    if (table?.status === 'showdown') return winningCardSet;
    return new Set(liveEval?.bestCardIds || []);
  }, [table?.status, winningCardSet, liveEval]);

  const oppPositions =
    OPPONENT_POSITIONS[Math.min(7, Math.max(1, opponents.length))] || OPPONENT_POSITIONS[1];
  const mobileOppPositions =
    MOBILE_OPPONENT_POSITIONS[Math.min(7, Math.max(1, opponents.length))] ||
    MOBILE_OPPONENT_POSITIONS[1];

  const maxHands = table.maxHands || 32;
  const matchFinished = Boolean(table.matchFinished || (table.status !== 'playing' && (table.handNumber || 0) >= maxHands));
  const eligiblePlayersCount = seatsSorted.filter((s) => s.chips > 0 || s.isBot).length;
  const botCount = seatsSorted.filter((s) => s.isBot).length;
  const canStart =
    !matchFinished &&
    ((table.status === 'waiting' && isHost && eligiblePlayersCount >= 2) ||
      (table.status === 'showdown' && mySeat && eligiblePlayersCount >= 2));
  const canRebuy = Boolean(!matchFinished && mySeat);

  const myTotalWishCards =
    (myWishCards.peek_opponent || 0) +
    (myWishCards.peek_board || 0) +
    (myWishCards.swap_card || 0);
  const diceBonus =
    table.status === 'showdown' && !matchFinished && table.diceBonus?.handNumber === table.handNumber
      ? table.diceBonus
      : null;
  const isEligibleForDice = Boolean(
    diceBonus && mySeat && diceBonus.eligibleUids?.includes(mySeat.uid)
  );
  const myDiceRoll = isEligibleForDice ? diceBonus.rolls?.[mySeat.uid] || null : null;
  const canRollDiceNow = Boolean(isEligibleForDice && !myDiceRoll && myTotalWishCards < 3);
  const diceRollSummaryList = diceBonus ? Object.values(diceBonus.rolls || {}) : [];

  const pendingOtherDiceWinners = useMemo(() => {
    if (!diceBonus) return [];
    return (diceBonus.eligibleUids || [])
      .filter((uid) => {
        if (uid === mySeat?.uid) return false;
        if (diceBonus.rolls?.[uid]) return false;
        const s = seatsSorted.find((seat) => seat.uid === uid);
        if (!s || s.isBot) return false;
        const cnt =
          (s.wishCards?.peek_opponent || 0) +
          (s.wishCards?.peek_board || 0) +
          (s.wishCards?.swap_card || 0);
        return cnt < 3;
      })
      .map((uid) => seatsSorted.find((s) => s.uid === uid)?.name || '赢家');
  }, [diceBonus, mySeat?.uid, seatsSorted]);

  // Auto-open WinnerDiceModal once per hand when YOU win and have room (<3 cards) so you never miss it!
  useEffect(() => {
    if (!canRollDiceNow || !table?.handNumber) return undefined;
    if (autoOpenedDiceHandRef.current === table.handNumber) return undefined;
    autoOpenedDiceHandRef.current = table.handNumber;
    const t = setTimeout(() => {
      setDiceModalOpen(true);
    }, 500);
    return () => clearTimeout(t);
  }, [canRollDiceNow, table?.handNumber]);

  // Live 15-second protection countdown while another winner is rolling their bonus dice
  useEffect(() => {
    if (!diceBonus || pendingOtherDiceWinners.length === 0) {
      setDiceWaitRemainSec(0);
      return undefined;
    }
    const createdAt = diceBonus.createdAt || Date.now();
    const updateRemain = () => {
      const leftMs = 15_000 - (Date.now() - createdAt);
      setDiceWaitRemainSec(leftMs > 0 ? Math.ceil(leftMs / 1000) : 0);
    };
    updateRemain();
    const timer = setInterval(updateRemain, 500);
    return () => clearInterval(timer);
  }, [diceBonus, pendingOtherDiceWinners.length]);

  const waitingForOtherDice = pendingOtherDiceWinners.length > 0 && diceWaitRemainSec > 0;

  // Determine the current street aggressor (highest bet > 0) to highlight clearly
  const highestBet = Math.max(0, ...(table.seats || []).map((s) => s.bet || 0));

  const renderWishRack = (compact = false) => {
    if (!mySeat) return null;
    return (
      <div className={`wish-rack ${compact ? 'wish-rack--compact' : ''}`}>
        {WISH_CARDS_CONFIG.map((wc) => {
          const left = myWishCards[wc.id] || 0;
          const boardFull = wc.id === 'peek_board' && (table.communityCards?.length || 0) >= 5;
          const noTarget = wc.id === 'peek_opponent' && activeOpponentsInHand.length === 0;
          const usable = canUseWishNow && left > 0 && !boardFull && !noTarget;
          return (
            <button
              key={wc.id}
              type="button"
              disabled={!usable}
              className={`wish-card-btn wish-card-btn--${wc.accent} ${
                left <= 0 ? 'is-spent' : ''
              } ${usable ? 'is-usable' : ''}`}
              onClick={() => handleWishCardClick(wc.id)}
              title={
                left <= 0
                  ? `${wc.name} 数量为 0（赢牌摇骰子可抽取，最多持有 3 张）`
                  : boardFull
                    ? '公共牌已发完'
                    : `${wc.name} ×${left}：${wc.desc}（牌局中随时可用）`
              }
            >
              <span className="wish-card-icon">{wc.icon}</span>
              <span className="wish-card-name">{compact ? wc.short : wc.name}</span>
              <span className="wish-card-count">{left > 0 ? `×${left}` : '已用'}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const sidebarContent = (
    <>
      <div className="hud-block hud-block--blind">
        <div className="hud-blind-top">
          <span className="blind-chip-tag">ROOM · {table.code}</span>
          <span className="hand-num-tag">
            第 {table.handNumber}/{maxHands} 局
          </span>
        </div>
        <h2 className="room-title">{table.name}</h2>
        <div className="blind-amounts">
          <span>盲注</span>
          <strong>
            ${table.smallBlind} / ${table.bigBlind}
          </strong>
        </div>
        <button
          id="btn-copy-invite"
          type="button"
          className="btn-arcade btn-arcade--gold btn-arcade--sm btn-full"
          onClick={handleCopyInvite}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? '已复制好友邀请链接！' : '复制好友邀请链接'}
        </button>
      </div>

      <div className="hud-block hud-block--pot">
        <span className="hud-micro-label">当前总底池 · TOTAL POT</span>
        <div className="pot-big-readout" key={`sidepot_${potBumpKey}`}>
          <Coins size={24} className="icon-gold" />
          <span>${(table.pot || 0).toLocaleString()}</span>
        </div>
        {table.pots?.length > 1 && (
          <div className="side-pots-list">
            {table.pots.map((p, idx) => (
              <span className="side-pot-pill" key={idx}>
                {idx === 0 ? '主池' : `边池${idx}`} ${p.amount}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="hud-block hud-block--hand-meter">
        <span className="hud-micro-label">当前最佳牌型 · YOUR HAND</span>
        <div className="hand-meter-name">
          {liveEval ? (
            <>
              <strong>{liveEval.zh}</strong>
              <span>{liveEval.en}</span>
            </>
          ) : (
            <>
              <strong>{table.status === 'waiting' ? '准备发牌' : '观战中'}</strong>
              <span>Texas Hold&apos;em</span>
            </>
          )}
        </div>
      </div>

      {/* Desktop Wish Cards Consumables Block */}
      <div className="hud-block hud-block--wishes">
        <div className="hud-blind-top">
          <span className="hud-micro-label">
            <Wand2 size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
            道具卡（{myTotalWishCards}/3 · 赢牌摇骰子可抽）
          </span>
        </div>
        {renderWishRack(false)}
      </div>

      <div className="hud-block hud-block--controls">
        {isHost && table.status !== 'playing' && (
          <div className="control-pair">
            <button
              type="button"
              disabled={busy || seatsSorted.length >= table.maxPlayers}
              className="btn-arcade btn-arcade--blue btn-arcade--sm"
              onClick={() => {
                sfx.playButton();
                onBotManage('add');
              }}
            >
              <Plus size={14} /> 小丑AI
            </button>
            <button
              type="button"
              disabled={busy || botCount === 0}
              className="btn-arcade btn-arcade--dark btn-arcade--sm"
              onClick={() => {
                sfx.playButton();
                onBotManage('remove');
              }}
            >
              <UserMinus size={14} /> 移除AI
            </button>
          </div>
        )}

        {isHost && table.status !== 'playing' && (
          <button
            type="button"
            disabled={busy}
            className="btn-arcade btn-arcade--violet btn-arcade--sm btn-full"
            onClick={() => {
              sfx.playWishCard();
              onResetWishes();
              setMobileMenuOpen(false);
            }}
          >
            <RefreshCw size={14} /> 新开一轮 · 重置全员许愿卡
          </button>
        )}

        {canRebuy && (
          <button
            type="button"
            disabled={busy}
            className="btn-arcade btn-arcade--green btn-arcade--sm btn-full"
            onClick={() => {
              sfx.playButton();
              setMobileMenuOpen(false);
              setRebuyModalOpen(true);
            }}
          >
            <Coins size={15} /> 随时补码（自定义金额）
          </button>
        )}

        <button
          type="button"
          className="btn-arcade btn-arcade--dark btn-arcade--sm btn-full"
          onClick={() => {
            sfx.playButton();
            setMobileMenuOpen(false);
            onOpenProfile?.();
          }}
        >
          <Pencil size={14} /> 修改头像与名称
        </button>

        <div className="drawer-settings-grid">
          <button
            type="button"
            className={`btn-arcade btn-arcade--sm ${fourColor ? 'btn-arcade--blue' : 'btn-arcade--dark'}`}
            onClick={() => {
              sfx.playButton();
              onToggleFourColor?.();
            }}
          >
            <Palette size={13} /> {fourColor ? '四色牌' : '双色牌'}
          </button>
          <button
            type="button"
            className={`btn-arcade btn-arcade--sm ${crtEnabled ? 'btn-arcade--blue' : 'btn-arcade--dark'}`}
            onClick={() => {
              sfx.playButton();
              onToggleCrt?.();
            }}
          >
            <Monitor size={13} /> CRT {crtEnabled ? '开' : '关'}
          </button>
          <button
            type="button"
            className={`btn-arcade btn-arcade--sm ${!muted ? 'btn-arcade--green' : 'btn-arcade--dark'}`}
            onClick={() => onToggleMute?.()}
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            {muted ? '静音' : '音效开'}
          </button>
          <button
            type="button"
            className="btn-arcade btn-arcade--dark btn-arcade--sm"
            onClick={() => {
              sfx.playButton();
              setMobileMenuOpen(false);
              onOpenRankings?.();
            }}
          >
            <BookOpen size={13} /> 牌型表
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          className="btn-arcade btn-arcade--dark btn-arcade--sm btn-full"
          onClick={() => {
            sfx.playButton();
            setMobileMenuOpen(false);
            onLeave();
          }}
        >
          <LogOut size={14} /> 离开牌桌
        </button>
      </div>

      <div className="hud-block hud-block--log">
        <span className="hud-micro-label">牌局记录 · ACTION LOG</span>
        <div className="action-log-feed">
          {(table.actionLog || [])
            .slice(-8)
            .reverse()
            .map((entry) => (
              <div className={`log-line log-line--${entry.type || 'info'}`} key={entry.id}>
                {entry.text}
              </div>
            ))}
        </div>
      </div>
    </>
  );

  return (
    <div className="table-workspace table-workspace--wepoker">
      {/* Main Full-Screen WePoker-Style Felt Stage (all secondary controls tucked cleanly in Menu drawer) */}
      <section className="table-stage">
        {/* Ultra-Clean Single Top HUD Strip */}
        <div className="stage-top-strip">
          <div className="stage-top-left">
            <button
              id="btn-table-menu"
              type="button"
              className="btn-arcade btn-arcade--dark btn-arcade--sm btn-menu-icon"
              onClick={() => {
                sfx.playButton();
                setChatOpen(false);
                setMobileMenuOpen(true);
              }}
              title="菜单：房管 / 设置 / 牌型 / 离开"
              aria-label="菜单"
            >
              <Menu size={16} />
            </button>
            <button
              type="button"
              className="mobile-room-chip"
              onClick={handleCopyInvite}
              title="点击复制好友邀请链接"
            >
              <span className="mobile-room-code">{table.code}</span>
              <span className="room-chip-meta">
                {table.handNumber}/{maxHands}局
              </span>
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
            <div className={`street-banner street-banner--${table.street}`}>
              {STREET_LABELS[table.street] || table.street}
            </div>
          </div>

          <div className="stage-top-right">
            <button
              id="btn-open-ai-coach"
              type="button"
              disabled={table.status === 'waiting'}
              className="btn-arcade btn-arcade--violet btn-arcade--sm"
              onClick={openAiCoach}
              title={
                table.status === 'waiting'
                  ? '发牌后可呼唤 AI 小丑教练'
                  : table.status === 'showdown'
                    ? 'AI 小丑牌局复盘'
                    : 'AI 小丑战术参谋（不读对手暗牌）'
              }
            >
              <Sparkles size={13} />
              <span>AI</span>
            </button>
            <button
              id="btn-open-scoreboard"
              type="button"
              className="btn-arcade btn-arcade--gold btn-arcade--sm"
              onClick={() => {
                sfx.playButton();
                setChatOpen(false);
                setMobileMenuOpen(false);
                setScoreboardOpen(true);
              }}
              title="实时积分榜与补码明细"
            >
              <Trophy size={14} />
              <span>积分</span>
            </button>
            <button
              type="button"
              className={`btn-arcade btn-arcade--sm ${
                chatOpen ? 'btn-arcade--gold' : 'btn-arcade--dark'
              }`}
              onClick={() => {
                sfx.playButton();
                setMobileMenuOpen(false);
                setChatOpen((v) => !v);
              }}
              title="牌桌聊天"
            >
              <MessageSquare size={14} />
              {messages.length > 0 && <span className="chat-count-badge">{messages.length}</span>}
            </button>
          </div>
        </div>

        {/* Dramatic Live Bet / All-In / Wish Card Floating Toast (tap to dismiss) */}
        {eventBanner && (
          <button
            type="button"
            className={`event-callout-banner event-callout-banner--${eventBanner.kind}`}
            key={eventBanner.id}
            onClick={dismissEventBanner}
            title="点击消除提示"
          >
            {eventBanner.kind === 'raise' || eventBanner.kind === 'allin' ? (
              <Flame size={15} />
            ) : eventBanner.kind === 'timebank' || eventBanner.isTimeout ? (
              <Timer size={15} />
            ) : eventBanner.kind === 'dice_win' || eventBanner.kind === 'dice_lose' ? (
              <Dices size={15} />
            ) : eventBanner.kind === 'wish' ? (
              <Sparkles size={15} />
            ) : (
              <Coins size={15} />
            )}
            <span className="toast-text">{eventBanner.text}</span>
            <X size={12} className="toast-close-x" />
          </button>
        )}

        {/* Private Wish Card Result Toast (tap to dismiss) */}
        {wishRevealBanner && (
          <button
            type="button"
            className={`wish-reveal-toast ${
              wishRevealBanner.success === false ? 'wish-reveal-toast--fail' : ''
            }`}
            onClick={dismissWishBanner}
            title="点击消除提示"
          >
            <Sparkles size={14} className="icon-gold" />
            <span className="toast-text">
              {wishRevealBanner.type === 'peek_opponent' &&
                `窥牌成功！已看穿 ${wishRevealBanner.targetName} 的一张底牌`}
              {wishRevealBanner.type === 'peek_board' &&
                `预知成功！下一张（${wishRevealBanner.label}）已显示在牌槽中`}
              {wishRevealBanner.type === 'swap_card' &&
                wishRevealBanner.success &&
                `🌟 许愿成功！已换成 ${wishRevealBanner.desiredLabel}`}
              {wishRevealBanner.type === 'swap_card' &&
                wishRevealBanner.success === false &&
                `💔 许愿失败！${wishRevealBanner.desiredLabel} 在他人手中，许愿卡已销毁`}
            </span>
            <X size={12} className="toast-close-x" />
          </button>
        )}

        {/* Floating Chat / Emote Banner (tap to dismiss) */}
        {floatingEmote && (
          <button
            type="button"
            className="floating-emote-toast"
            key={floatingEmote.id}
            onClick={dismissFloatingEmote}
            title="点击消除消息"
          >
            <span className="toast-text">
              <strong>{floatingEmote.sender}</strong>：{floatingEmote.text}
            </span>
            <X size={12} className="toast-close-x" />
          </button>
        )}

        {/* The Oval Felt Arena (Opponents + Center Community Board) */}
        <div className="poker-felt-arena">
          <div className="poker-felt-rail">
            <div className="poker-felt-surface">
              <div className="felt-watermark">JOKER HOLD&apos;EM</div>

              {/* Opponents Layer: Full-ring WePoker oval on both desktop & mobile portrait — fits all 8 players simultaneously! */}
              <div className="opponents-layer">
                {opponents.map((seat, idx) => {
                  const pos = oppPositions[idx] || { left: '50%', top: '10%' };
                  const mPos = mobileOppPositions[idx] || pos;
                  const isTurn =
                    table.status === 'playing' && table.activeSeatIndex === seat.seatIndex;
                  const isWinner = winnerUidSet.has(seat.uid);
                  const showCards =
                    table.status === 'showdown' && seat.revealedCards?.length === 2;
                  const peekedCards = wishIntel.peekedOpponents?.[seat.uid] || [];
                  const isBigAggressor =
                    seat.bet > 0 && (seat.allIn || seat.lastActionKind === 'raise' || seat.bet === highestBet);
                  const wishLeft = seat.isBot
                    ? 0
                    : (seat.wishCards?.peek_opponent || 0) +
                      (seat.wishCards?.peek_board || 0) +
                      (seat.wishCards?.swap_card || 0);

                  const hasPeeked = Boolean(peekedCards[0] || peekedCards[1]);

                  return (
                    <div
                      key={seat.uid}
                      className={`seat-pod seat-side--${pos.side || 'top'} seat-mside--${
                        mPos.side || 'top'
                      } ${isTurn ? 'is-active-turn' : ''} ${
                        seat.folded ? 'is-folded' : ''
                      } ${isWinner ? 'is-winner-seat' : ''} ${
                        seat.allIn ? 'is-allin-seat' : ''
                      } ${showCards || hasPeeked ? 'has-revealed-cards' : ''}`}
                      style={{
                        '--seat-left': pos.left,
                        '--seat-top': pos.top,
                        '--m-left': mPos.left,
                        '--m-top': mPos.top,
                      }}
                    >
                      <div className="seat-cards-row">
                        {showCards ? (
                          seat.revealedCards.map((c, ci) => (
                            <PlayingCard
                              key={c.id}
                              card={c}
                              size="xs"
                              fourColor={fourColor}
                              interactive={false}
                              highlighted={winningCardSet.has(c.id)}
                              dimmed={winningCardSet.size > 0 && !winningCardSet.has(c.id)}
                              swayIndex={ci}
                            />
                          ))
                        ) : seat.inHand && !seat.folded ? (
                          <>
                            {peekedCards[0] ? (
                              <div className="peeked-card-wrap" title="窥牌卡透视结果（仅你可见）">
                                <PlayingCard
                                  card={peekedCards[0]}
                                  size="xs"
                                  fourColor={fourColor}
                                  interactive={false}
                                  highlighted
                                />
                                <span className="peek-eye-tag">👁</span>
                              </div>
                            ) : (
                              <PlayingCard faceDown size="xs" interactive={false} swayIndex={0} />
                            )}
                            {peekedCards[1] ? (
                              <div className="peeked-card-wrap">
                                <PlayingCard
                                  card={peekedCards[1]}
                                  size="xs"
                                  fourColor={fourColor}
                                  interactive={false}
                                  highlighted
                                />
                                <span className="peek-eye-tag">👁</span>
                              </div>
                            ) : (
                              <PlayingCard faceDown size="xs" interactive={false} swayIndex={1} />
                            )}
                          </>
                        ) : null}
                      </div>

                      <div className="seat-plate">
                        <div className="seat-avatar">
                          {seat.isBot ? (
                            <span>{seat.avatar || '🤡'}</span>
                          ) : isImageAvatar(seat.avatar) ? (
                            <img src={seat.avatar} alt={seat.name} referrerPolicy="no-referrer" />
                          ) : seat.avatar ? (
                            <span className="seat-avatar-emoji">{seat.avatar}</span>
                          ) : (
                            <span>{seat.name?.[0] || 'P'}</span>
                          )}
                          {seat.roleBadge && (
                            <span className="dealer-puck">{seat.roleBadge}</span>
                          )}
                          {isTurn && (
                            <span
                              className={`seat-thinking-tag ${
                                !seat.isBot && turnRemainSec > 0 && turnRemainSec <= 8
                                  ? 'is-urgent'
                                  : ''
                              }`}
                            >
                              {!seat.isBot && turnRemainSec > 0 ? `⏱ ${turnRemainSec}s` : '思考中'}
                            </span>
                          )}
                        </div>

                        <div className="seat-details">
                          <div className="seat-name-row">
                            <span className="seat-name">{seat.name}</span>
                            {seat.uid === table.hostId && <Crown size={10} className="icon-gold" />}
                            {seat.isBot && <Bot size={10} className="icon-blue" />}
                            {!seat.isBot && wishLeft > 0 && (
                              <span className="wish-dot-badge" title={`剩余 ${wishLeft} 张许愿卡`}>
                                ✦{wishLeft}
                              </span>
                            )}
                          </div>
                          <div className="seat-chips">
                            ${(seat.chips || 0).toLocaleString()}
                            {(seat.rebuyCount || 0) > 0 && (
                              <span className="seat-rebuy-tag">补{seat.rebuyCount}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Single Compact Bet or Action Badge (no duplicate "$20 跟注 $20" clutter!) */}
                      {(seat.bet > 0 || seat.lastAction || (seat.handRankName && table.status === 'showdown')) && (
                        <div className="seat-status-pills">
                          {seat.handRankName && table.status === 'showdown' ? (
                            <span className="action-pill action-pill--gold">
                              {seat.handRankName}
                            </span>
                          ) : seat.bet > 0 ? (
                            <span
                              key={`${seat.uid}_bet_${seat.bet}`}
                              className={`bet-chip-pill bet-chip-pill--bold ${
                                seat.allIn
                                  ? 'bet-chip-pill--allin'
                                  : isBigAggressor
                                    ? 'bet-chip-pill--raise'
                                    : ''
                              }`}
                            >
                              🪙{' '}
                              {seat.allIn
                                ? `全下 $${seat.bet.toLocaleString()}`
                                : seat.lastActionKind === 'raise'
                                  ? `加 $${seat.bet.toLocaleString()}`
                                  : `$${seat.bet.toLocaleString()}`}
                            </span>
                          ) : (
                            seat.lastAction && (
                              <span
                                className={`action-pill ${
                                  seat.folded ? 'action-pill--muted' : ''
                                }`}
                              >
                                {seat.lastAction}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Center Community Cards Board */}
              <div className="community-zone">
                <div className="center-pot-pill center-pot-pill--prominent" key={`pot_${potBumpKey}`}>
                  <Coins size={17} className="icon-gold" />
                  <span className="pot-label-main">底池 ${(table.pot || 0).toLocaleString()}</span>
                  {table.currentBet > 0 && table.status === 'playing' && (
                    <span className="call-hint-pill">当前注 ${table.currentBet.toLocaleString()}</span>
                  )}
                </div>

                <div className="community-slots">
                  {[0, 1, 2, 3, 4].map((slotIdx) => {
                    const card = table.communityCards?.[slotIdx];
                    if (!card) {
                      // Show private crystal-ball predicted card if player used peek_board!
                      const predicted =
                        wishIntel.peekedBoard && wishIntel.peekedBoard.slotIndex === slotIdx
                          ? wishIntel.peekedBoard
                          : null;

                      if (predicted) {
                        return (
                          <div
                            className="predicted-board-slot"
                            key={slotIdx}
                            title="预知卡透视的下一张底牌（仅你可见）"
                          >
                            <PlayingCard
                              card={predicted.card}
                              size="md"
                              fourColor={fourColor}
                              highlighted
                              interactive={false}
                            />
                            <span className="predicted-tag">🔮 预知</span>
                          </div>
                        );
                      }

                      return (
                        <div className="card-slot-empty" key={slotIdx}>
                          <span>{slotIdx < 3 ? 'FLOP' : slotIdx === 3 ? 'TURN' : 'RIVER'}</span>
                        </div>
                      );
                    }
                    const isWinCard =
                      table.status === 'showdown'
                        ? winningCardSet.has(card.id)
                        : myHighlightSet.has(card.id);
                    const isDim =
                      table.status === 'showdown' &&
                      winningCardSet.size > 0 &&
                      !winningCardSet.has(card.id);
                    return (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        size="md"
                        fourColor={fourColor}
                        highlighted={isWinCard}
                        dimmed={isDim}
                        swayIndex={slotIdx}
                        dealDelay={slotIdx * 70}
                      />
                    );
                  })}
                </div>

                {matchFinished && table.matchRankings?.length > 0 && (
                  <div className="match-summary-card">
                    <div className="match-summary-title">
                      🏆 全部 {maxHands} 局结束 · 最终排名
                    </div>
                    <div className="match-rankings-list">
                      {table.matchRankings.slice(0, 5).map((r) => (
                        <div className="match-rank-item" key={r.uid}>
                          <span>
                            {r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : `#${r.rank}`}{' '}
                            <strong>{r.name}</strong>
                          </span>
                          <span className="match-rank-chips">
                            ${r.chips.toLocaleString()}
                            <small className={r.delta >= 0 ? 'delta-pos' : 'delta-neg'}>
                              ({r.delta >= 0 ? `+${r.delta}` : r.delta})
                            </small>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!matchFinished && table.status === 'showdown' && table.winners?.length > 0 && (
                  <div className="showdown-banner">
                    <div className="showdown-banner-main">
                      <Sparkles size={16} className="icon-gold" />
                      <div className="showdown-banner-text">
                        {table.winners.map((w) => (
                          <div key={w.uid} className="winner-line">
                            <strong>{w.name}</strong>{' '}
                            <span className="winner-hand-tag">{w.handName}</span>{' '}
                            <span className="winner-amt">+${w.amount.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="showdown-cta-row">
                      {canRollDiceNow && (
                        <button
                          id="btn-showdown-dice"
                          type="button"
                          disabled={busy}
                          className="btn-showdown-dice"
                          onClick={() => {
                            sfx.playButton();
                            setDiceModalOpen(true);
                          }}
                        >
                          <Dices size={15} />
                          <span>赢家特权 · 摇骰子抽道具卡</span>
                        </button>
                      )}
                      <button
                        id="btn-showdown-ai-review"
                        type="button"
                        className="btn-showdown-ai"
                        onClick={openAiCoach}
                      >
                        <Sparkles size={13} />
                        <span>AI 复盘</span>
                      </button>
                    </div>

                    {isEligibleForDice && !myDiceRoll && myTotalWishCards >= 3 && (
                      <div className="showdown-dice-cap">
                        🎲 道具卡已满 3/3 张（使用后再赢牌可摇骰子补抽）
                      </div>
                    )}

                    {diceRollSummaryList.length > 0 && (
                      <div className="showdown-dice-results">
                        {diceRollSummaryList.map((r) => (
                          <span
                            key={r.uid}
                            className={`showdown-dice-pill ${r.won ? 'is-win' : 'is-lose'}`}
                          >
                            {r.diceIcon} {r.name} 摇出【{r.rolledValue}】
                            {r.won
                              ? ` · 抽中 ${(r.drawnCards || []).map((c) => `${c.icon}${c.name}`).join('+')}`
                              : r.backlash && r.lostCard
                                ? ` · 反噬失去 ${r.lostCard.icon}${r.lostCard.name}`
                                : ' · 未中'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {table.status === 'waiting' && (
                  <div className="waiting-prompt">
                    {seatsSorted.length < 2
                      ? '点左上角房间码邀请好友，或添加小丑 AI 立即开局！'
                      : isHost
                        ? `全员就位！点击下方「开始发牌」（本轮上限 ${maxHands} 局）`
                        : `等待房主 ${table.hostName} 开始发牌...`}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Always-Visible Hero Zone (OUTSIDE clipped felt so your cards are NEVER cut off!) */}
        {mySeat && (
          <div
            className={`hero-dock-strip ${isMyTurn ? 'is-my-turn' : ''} ${
              mySeat.folded ? 'is-folded' : ''
            } ${winnerUidSet.has(mySeat.uid) ? 'is-winner-seat' : ''}`}
          >
            <div className="hero-cards-fan">
              {holeCards.length === 2 ? (
                holeCards.map((c, idx) => (
                  <PlayingCard
                    key={`${c.id}_${idx}`}
                    card={c}
                    size="lg"
                    fourColor={fourColor}
                    swayIndex={idx + 1}
                    highlighted={myHighlightSet.has(c.id)}
                    dimmed={
                      table.status === 'showdown' &&
                      winningCardSet.size > 0 &&
                      !winningCardSet.has(c.id)
                    }
                  />
                ))
              ) : (
                <>
                  <PlayingCard faceDown size="md" interactive={false} swayIndex={0} />
                  <PlayingCard faceDown size="md" interactive={false} swayIndex={1} />
                </>
              )}
            </div>

            <div className="hero-meta-column">
              <div className="hero-identity-row">
                <div className="hero-plate-left">
                  <button
                    type="button"
                    className="hero-profile-btn"
                    onClick={() => {
                      sfx.playButton();
                      onOpenProfile?.();
                    }}
                    title="点击修改头像与名称"
                  >
                    <span className="hero-avatar-mini">
                      {isImageAvatar(mySeat.avatar) ? (
                        <img src={mySeat.avatar} alt={mySeat.name} />
                      ) : mySeat.avatar ? (
                        <span>{mySeat.avatar}</span>
                      ) : (
                        <span>{mySeat.name?.[0] || '你'}</span>
                      )}
                    </span>
                    <span className="hero-name">
                      {mySeat.name} <small className="hero-you-tag">(你)</small>
                    </span>
                    <Pencil size={11} className="hero-edit-pencil" />
                  </button>
                </div>
                <div className="hero-chips">
                  <Coins size={14} className="icon-gold" />
                  <strong>${(mySeat.chips || 0).toLocaleString()}</strong>
                  {(mySeat.pendingRebuy || 0) > 0 && (
                    <span
                      className="pending-rebuy-tag"
                      title="本手结束后自动入账（防中途补码作弊保护）"
                    >
                      +${mySeat.pendingRebuy.toLocaleString()}待入账
                    </span>
                  )}
                  {canRebuy && (
                    <button
                      id="btn-hero-rebuy"
                      type="button"
                      disabled={busy}
                      className="btn-hero-rebuy"
                      onClick={() => {
                        sfx.playButton();
                        setRebuyModalOpen(true);
                      }}
                      title="随时补充筹码"
                    >
                      +补码
                    </button>
                  )}
                </div>
              </div>

              <div className="hero-hand-and-bet-row">
                {mySeat.roleBadge && (
                  <span className="dealer-puck dealer-puck--inline">{mySeat.roleBadge}</span>
                )}
                <div className="inline-hand-pill">
                  <span className="inline-hand-zh">
                    {liveEval ? liveEval.zh : table.status === 'waiting' ? '准备发牌' : '观战'}
                  </span>
                </div>
                {isMyTurn && (
                  <>
                    <span
                      className={`hero-thinking-tag ${
                        turnRemainSec > 0 && turnRemainSec <= 8 ? 'is-urgent' : ''
                      }`}
                    >
                      ⏱ {turnRemainSec > 0 ? `${turnRemainSec}s` : '思考中'}
                    </span>
                    <button
                      id="btn-use-timebank"
                      type="button"
                      disabled={busy || myTimebankLeft <= 0}
                      className={`btn-timebank-card ${myTimebankLeft <= 0 ? 'is-empty' : ''} ${
                        turnRemainSec > 0 && turnRemainSec <= 10 && myTimebankLeft > 0
                          ? 'is-urgent'
                          : ''
                      }`}
                      onClick={async () => {
                        sfx.playTimebank();
                        await onUseTimebank?.();
                      }}
                      title={
                        myTimebankLeft > 0
                          ? `使用 1 张加时卡 +15秒（剩余 ${myTimebankLeft}/5 张）`
                          : '加时卡已用完（每轮共 5 张）'
                      }
                    >
                      <Timer size={11} />
                      <span>+15s</span>
                      <small>×{myTimebankLeft}</small>
                    </button>
                  </>
                )}
                {mySeat.bet > 0 && (
                  <span className="bet-chip-pill bet-chip-pill--bold bet-chip-pill--hero">
                    🪙 已下 ${mySeat.bet.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Mobile / Compact 3-Card Wish Rack right beside your hand */}
              <div className="hero-wish-inline">{renderWishRack(true)}</div>
            </div>
          </div>
        )}

        {/* Always-Mounted Fixed-Height Bottom Action Dock (disabled & grayed when not your turn so table NEVER jumps!) */}
        <div
          className={`action-dock ${isMyTurn ? 'is-turn-active' : ''} ${
            !matchFinished && !canStart && !isMyTurn && !(seatsSorted.length < 2 && isHost)
              ? 'is-dock-disabled'
              : ''
          }`}
        >
          {matchFinished ? (
            <div className="dock-start-row">
              {isHost ? (
                <button
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--gold btn-arcade--lg dock-primary-btn"
                  onClick={() => {
                    sfx.playWishCard();
                    onResetWishes();
                  }}
                >
                  <RefreshCw size={18} /> 开启新一轮（重置 {maxHands} 局与道具/加时卡）
                </button>
              ) : (
                <span className="dock-waiting-bar">
                  本轮 {maxHands} 局已全部结束，等待房主开启新一轮...
                </span>
              )}
            </div>
          ) : canStart ? (
            <div className="dock-start-row">
              {canRollDiceNow && (
                <button
                  id="btn-dock-dice"
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--violet btn-dock-dice"
                  onClick={() => {
                    sfx.playButton();
                    setDiceModalOpen(true);
                  }}
                >
                  <Dices size={17} /> 摇骰子抽卡
                </button>
              )}
              <button
                id="btn-deal-hand"
                type="button"
                disabled={busy || waitingForOtherDice || interHandCooldownSec > 0}
                className="btn-arcade btn-arcade--green btn-arcade--lg dock-primary-btn"
                onClick={() => {
                  sfx.playDealCascade(3);
                  onStartHand();
                }}
              >
                {interHandCooldownSec > 0 ? (
                  <>
                    <Timer size={18} /> 本手结算中 ({interHandCooldownSec}s)...
                  </>
                ) : waitingForOtherDice ? (
                  <>
                    <Dices size={18} /> 等待 {pendingOtherDiceWinners[0]} 摇骰子 ({diceWaitRemainSec}s)
                  </>
                ) : (
                  <>
                    <Play size={19} />
                    {table.status === 'waiting' ? '开始发牌 · DEAL' : '发下一手 · NEXT'}
                  </>
                )}
              </button>
            </div>
          ) : seatsSorted.length < 2 && isHost ? (
            <div className="dock-start-row">
              <button
                type="button"
                className="btn-arcade btn-arcade--gold btn-arcade--sm"
                onClick={handleCopyInvite}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? '已复制链接' : '邀请好友'}
              </button>
              <button
                type="button"
                disabled={busy}
                className="btn-arcade btn-arcade--blue btn-arcade--sm"
                onClick={() => {
                  sfx.playButton();
                  onBotManage('add');
                }}
              >
                <Plus size={15} /> 加个小丑AI马上玩
              </button>
            </div>
          ) : (() => {
            const controlsLocked = !isMyTurn || busy;
            const displayPresets =
              isMyTurn && quickBetPresets.length > 0
                ? quickBetPresets
                : [
                    { label: '最小', amount: null, isAllIn: false },
                    { label: '1/2池', amount: null, isAllIn: false },
                    { label: '满池', amount: null, isAllIn: false },
                    { label: '2×池', amount: null, isAllIn: false },
                  ];
            const showRaiseBtn = !isMyTurn || canRaise;
            return (
              <div className="dock-turn-controls">
                {/* 1-Tap Quick Bet Row (always occupies steady height; grayed out when locked) */}
                <div className="quick-bet-outer-bar">
                  <div className="quick-bet-chips-row">
                    {displayPresets.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        disabled={controlsLocked || !canRaise || p.amount === null}
                        className={`btn-quick-bet ${p.isAllIn ? 'is-allin' : ''}`}
                        onClick={() => {
                          if (p.amount === null) return;
                          if (p.isAllIn) {
                            sfx.playButton();
                            setAllInConfirmOpen(true);
                          } else {
                            sfx.playRaise();
                            onAction('raise', p.amount);
                          }
                        }}
                      >
                        <span className="qb-label">{p.label}</span>
                        <strong className="qb-amt">
                          {p.amount !== null ? `$${p.amount.toLocaleString()}` : '--'}
                        </strong>
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={controlsLocked || !canRaise || maxTotalBet <= minRaiseTo}
                      className={`btn-quick-bet btn-quick-bet--slider ${
                        customSliderOpen && !controlsLocked ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        sfx.playButton();
                        setCustomSliderOpen((v) => !v);
                      }}
                    >
                      <SlidersHorizontal size={12} />
                      <span>自定</span>
                    </button>
                  </div>
                </div>

                {/* Optional Custom Slider */}
                {isMyTurn && canRaise && customSliderOpen && maxTotalBet > minRaiseTo && (
                  <div className="custom-slider-row">
                    <input
                      type="range"
                      min={minRaiseTo}
                      max={maxTotalBet}
                      step={Math.max(5, table.smallBlind)}
                      value={Math.min(maxTotalBet, Math.max(minRaiseTo, raiseValue))}
                      onChange={(e) => setRaiseValue(Number(e.target.value))}
                      className="balatro-range"
                    />
                    <span className="raise-readout">${raiseValue.toLocaleString()}</span>
                  </div>
                )}

                {/* 4 Main Arcade Action Buttons (grayed out & disabled when not your turn) */}
                <div className="dock-buttons-row">
                  <button
                    id="btn-fold"
                    type="button"
                    disabled={controlsLocked}
                    className="btn-arcade btn-arcade--dark"
                    onClick={() => {
                      sfx.playFold();
                      onAction('fold');
                    }}
                  >
                    弃牌 <kbd>F</kbd>
                  </button>

                  {!isMyTurn || toCall === 0 ? (
                    <button
                      id="btn-check"
                      type="button"
                      disabled={controlsLocked}
                      className="btn-arcade btn-arcade--blue"
                      onClick={() => {
                        sfx.playCheck();
                        onAction('check');
                      }}
                    >
                      过牌 <kbd>C</kbd>
                    </button>
                  ) : (
                    <button
                      id="btn-call"
                      type="button"
                      disabled={controlsLocked}
                      className="btn-arcade btn-arcade--blue"
                      onClick={() => {
                        sfx.playChip();
                        onAction('call');
                      }}
                    >
                      跟注 ${Math.min(toCall, mySeat?.chips || 0).toLocaleString()} <kbd>C</kbd>
                    </button>
                  )}

                  {showRaiseBtn && (
                    <button
                      id="btn-raise"
                      type="button"
                      disabled={controlsLocked || !canRaise}
                      className="btn-arcade btn-arcade--red"
                      onClick={() => {
                        if (raiseValue >= maxTotalBet) {
                          sfx.playButton();
                          setAllInConfirmOpen(true);
                        } else {
                          sfx.playRaise();
                          onAction('raise', raiseValue);
                        }
                      }}
                    >
                      {!isMyTurn
                        ? '加注'
                        : `${table.currentBet === 0 ? '下注' : '加注'} $${raiseValue.toLocaleString()}`}{' '}
                      <kbd>R</kbd>
                    </button>
                  )}

                  <button
                    id="btn-allin"
                    type="button"
                    disabled={controlsLocked}
                    className="btn-arcade btn-arcade--gold"
                    onClick={() => {
                      sfx.playButton();
                      setAllInConfirmOpen(true);
                    }}
                  >
                    全下 <kbd>A</kbd>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Collapsible Table Chat & Emote Drawer */}
        {chatOpen && (
          <div className="chat-drawer" role="dialog" aria-label="牌桌聊天">
            <div className="drawer-mobile-header">
              <strong>牌桌聊天与表情</strong>
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
                onClick={() => setChatOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="chat-quick-emotes">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em}
                  type="button"
                  className="btn-emote"
                  onClick={() => {
                    sfx.playButton();
                    onSendMessage(em, 'emote');
                  }}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="chat-messages-list">
              {messages.length === 0 ? (
                <p className="chat-empty">发送表情或文字与好友互动吧！</p>
              ) : (
                messages.slice(-30).map((m) => (
                  <div
                    className={`chat-msg ${m.ownerId === user?.uid ? 'is-me' : ''}`}
                    key={m.id}
                  >
                    <strong>{m.senderName}</strong>
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <form className="chat-input-form" onSubmit={handleChatSubmit}>
              <input
                type="text"
                maxLength={150}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="说点什么..."
              />
              <button type="submit" className="btn-arcade btn-arcade--blue btn-arcade--sm">
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Wish Card Target / Card Picker Modal */}
      {activeWishModal && (
        <div
          className="balatro-modal-overlay"
          onClick={() => setActiveWishModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="balatro-modal wish-modal" onClick={(e) => e.stopPropagation()}>
            <div className="balatro-modal-header">
              <div>
                <h2 className="pixel-title">
                  {activeWishModal === 'peek_opponent' && '👁️ 发动【窥牌卡】'}
                  {activeWishModal === 'peek_board' && '🔮 发动【预知卡】'}
                  {activeWishModal === 'swap_card' && '🌟 发动【许愿卡】'}
                </h2>
                <p className="modal-subtitle">
                  {activeWishModal === 'peek_opponent' && '选择一位未弃牌的对手，秘密偷看其 1 张底牌（本场仅 1 次）'}
                  {activeWishModal === 'peek_board' && '确认后立即提前看穿下一张将要发出的公共底牌（仅你可见，本场仅 1 次）'}
                  {activeWishModal === 'swap_card' &&
                    '指定固定花色和点数：若不在其他人手里则立即换入手牌；若已被他人持有，则许愿失败并直接销毁！'}
                </p>
              </div>
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
                onClick={() => setActiveWishModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            {activeWishModal === 'peek_opponent' && (
              <div className="wish-target-grid">
                {activeOpponentsInHand.map((opp) => (
                  <button
                    key={opp.uid}
                    type="button"
                    disabled={busy}
                    className="wish-target-btn"
                    onClick={() => triggerWish('peek_opponent', { targetUid: opp.uid })}
                  >
                    <Eye size={16} className="icon-gold" />
                    <strong>{opp.name}</strong>
                    <small>${(opp.chips || 0).toLocaleString()}</small>
                  </button>
                ))}
              </div>
            )}

            {activeWishModal === 'peek_board' && (
              <div className="wish-confirm-box">
                <p>
                  当前处于 <strong>{STREET_LABELS[table.street]}</strong>，发动后将立即在公共牌下一格中向你秘密显示即将发出的底牌！
                </p>
                <button
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--blue btn-arcade--lg btn-full"
                  onClick={() => triggerWish('peek_board')}
                >
                  🔮 立即预知下一张底牌
                </button>
              </div>
            )}

            {activeWishModal === 'swap_card' && (() => {
              const selectedCardId = `${wishRank}_${wishSuit}`;
              const isAlreadyVisible = visibleCardIds.has(selectedCardId);
              const suitObj = WISH_SUITS.find((s) => s.id === wishSuit) || WISH_SUITS[0];
              const rankObj = WISH_RANKS.find((r) => r.rank === wishRank) || WISH_RANKS[0];
              return (
                <div className="wish-targeted-form">
                  <div className="wish-picker-section">
                    <span className="wish-step-label">1. 点击选择要换掉的手牌</span>
                    <div className="wish-swap-row">
                      {holeCards.map((c, idx) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`wish-swap-card-choice ${
                            wishCardIdx === idx ? 'is-picked' : ''
                          }`}
                          onClick={() => {
                            sfx.playButton();
                            setWishCardIdx(idx);
                          }}
                        >
                          <PlayingCard card={c} size="sm" fourColor={fourColor} interactive={false} />
                          <span className="wish-pick-tag">
                            {wishCardIdx === idx ? '✓ 替换这张' : `第 ${idx + 1} 张`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="wish-picker-section">
                    <span className="wish-step-label">2. 选择许愿花色</span>
                    <div className="wish-suit-grid">
                      {WISH_SUITS.map((s) => {
                        const cls =
                          !fourColor && s.id === 'diamonds'
                            ? 'suit-hearts'
                            : !fourColor && s.id === 'clubs'
                              ? 'suit-spades'
                              : s.colorClass;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className={`wish-suit-btn ${wishSuit === s.id ? 'is-selected' : ''}`}
                            onClick={() => {
                              sfx.playButton();
                              setWishSuit(s.id);
                            }}
                          >
                            <span className={`wish-suit-glyph ${cls}`}>{s.symbol}</span>
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="wish-picker-section">
                    <span className="wish-step-label">3. 选择许愿点数</span>
                    <div className="wish-rank-grid">
                      {WISH_RANKS.map((r) => {
                        const taken = visibleCardIds.has(`${r.rank}_${wishSuit}`);
                        return (
                          <button
                            key={r.rank}
                            type="button"
                            disabled={taken}
                            className={`wish-rank-btn ${wishRank === r.rank ? 'is-selected' : ''}`}
                            onClick={() => {
                              sfx.playButton();
                              setWishRank(r.rank);
                            }}
                          >
                            {r.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    id="btn-confirm-wish-swap"
                    type="button"
                    disabled={busy || isAlreadyVisible}
                    className="btn-arcade btn-arcade--gold btn-arcade--lg btn-full"
                    onClick={() =>
                      triggerWish('swap_card', {
                        cardIndex: wishCardIdx,
                        wishSuit,
                        wishRank,
                      })
                    }
                  >
                    {isAlreadyVisible
                      ? `${suitObj.symbol}${rankObj.label} 已在桌面/手牌中，请换一张`
                      : `🌟 确认许愿：换取 ${suitObj.symbol}${rankObj.label}`}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Room Drawer */}
      {mobileMenuOpen && (
        <div
          className="mobile-sheet-overlay"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="mobile-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-sheet-header">
              <strong className="pixel-title">牌桌信息与房管</strong>
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="mobile-sheet-body">{sidebarContent}</div>
          </div>
        </div>
      )}
      {scoreboardOpen && (
        <ScoreboardModal
          table={table}
          myUid={user?.uid}
          canRebuy={canRebuy}
          onOpenRebuy={() => {
            sfx.playButton();
            setScoreboardOpen(false);
            setRebuyModalOpen(true);
          }}
          onClose={() => setScoreboardOpen(false)}
        />
      )}

      {rebuyModalOpen && mySeat && (() => {
        const unit = table.startingChips || 2000;
        const fillDiff = Math.max(0, unit - (mySeat.chips || 0));
        const halfUnit = Math.max(100, Math.floor(unit / 2));
        const submitRebuy = async (amt) => {
          const val = Math.floor(Number(amt));
          if (!val || val < 10) return;
          sfx.playChip();
          setRebuyModalOpen(false);
          setCustomRebuyInput('');
          await onRebuy(val);
        };
        return (
          <div
            className="balatro-modal-overlay"
            onClick={() => setRebuyModalOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div className="balatro-modal rebuy-modal" onClick={(e) => e.stopPropagation()}>
              <div className="balatro-modal-header">
                <div>
                  <h2 className="pixel-title">💰 随时补码 · REBUY</h2>
                  <p className="modal-subtitle">
                    当前筹码 ${(mySeat.chips || 0).toLocaleString()} · 已补码 {mySeat.rebuyCount || 0} 次
                    {table.status === 'playing' && mySeat.inHand && !mySeat.folded
                      ? '（本手进行中补码将在结算后自动入账，防止中途加码作弊）'
                      : '（实时入账并记入积分榜）'}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
                  onClick={() => setRebuyModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="rebuy-presets-grid">
                {fillDiff >= 10 && fillDiff !== unit && (
                  <button
                    type="button"
                    disabled={busy}
                    className="btn-arcade btn-arcade--blue"
                    onClick={() => submitRebuy(fillDiff)}
                  >
                    补满初始 +${fillDiff.toLocaleString()}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--dark"
                  onClick={() => submitRebuy(halfUnit)}
                >
                  +半手 ${halfUnit.toLocaleString()}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--green"
                  onClick={() => submitRebuy(unit)}
                >
                  +一手 ${unit.toLocaleString()}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="btn-arcade btn-arcade--gold"
                  onClick={() => submitRebuy(unit * 2)}
                >
                  +两手 ${(unit * 2).toLocaleString()}
                </button>
              </div>

              <form
                className="rebuy-custom-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitRebuy(customRebuyInput);
                }}
              >
                <input
                  type="number"
                  min={10}
                  max={unit * 10}
                  step={10}
                  value={customRebuyInput}
                  onChange={(e) => setCustomRebuyInput(e.target.value)}
                  placeholder={`自定义补码金额（如 ${unit}）`}
                  className="join-code-input"
                />
                <button
                  type="submit"
                  disabled={busy || !customRebuyInput}
                  className="btn-arcade btn-arcade--red btn-arcade--sm"
                >
                  确认补码
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {diceModalOpen && isEligibleForDice && (
        <WinnerDiceModal
          myWishCards={myWishCards}
          myTotalWishCards={myTotalWishCards}
          existingRoll={myDiceRoll}
          busy={busy}
          onRoll={onRollWinnerDice}
          onClose={() => setDiceModalOpen(false)}
        />
      )}

      {allInConfirmOpen && isMyTurn && mySeat && (
        <div
          className="balatro-modal-overlay"
          onClick={() => setAllInConfirmOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="balatro-modal allin-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="balatro-modal-header">
              <div>
                <h2 className="pixel-title">🔥 确认全下 · ALL-IN？</h2>
                <p className="modal-subtitle">
                  将押上全部剩余筹码，点击确认后本手不可撤回
                </p>
              </div>
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
                onClick={() => setAllInConfirmOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="allin-confirm-summary">
              <div className="allin-stat-row">
                <span>本次投入剩余筹码</span>
                <strong className="allin-stat-val">${(mySeat.chips || 0).toLocaleString()}</strong>
              </div>
              <div className="allin-stat-row">
                <span>本街总下注额</span>
                <strong>${maxTotalBet.toLocaleString()}</strong>
              </div>
            </div>

            <div className="allin-confirm-actions">
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--lg"
                onClick={() => {
                  sfx.playButton();
                  setAllInConfirmOpen(false);
                }}
              >
                再想想 · 取消
              </button>
              <button
                id="btn-confirm-allin"
                type="button"
                disabled={busy}
                className="btn-arcade btn-arcade--red btn-arcade--lg"
                onClick={() => {
                  sfx.playAllIn();
                  setAllInConfirmOpen(false);
                  onAction('allin');
                }}
              >
                <Flame size={17} /> 确认全下！
              </button>
            </div>
          </div>
        </div>
      )}

      {aiCoachOpen && (
        <AiCoachModal
          loading={aiCoachLoading}
          analysis={aiCoachData}
          error={aiCoachError}
          tableStatus={table.status}
          onRefresh={runAiCoach}
          onClose={() => setAiCoachOpen(false)}
        />
      )}
    </div>
  );
}
