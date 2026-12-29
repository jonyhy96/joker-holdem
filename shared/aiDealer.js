import { evaluateHand, getTotalWishCards } from './pokerEngine.js';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function formatCardShort(c) {
  if (!c) return '';
  const suitMap = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
  const rankMap = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J' };
  return `${suitMap[c.suit] || ''}${rankMap[c.rank] || c.rank}`;
}

function getGeminiApiKey() {
  return String(process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
}

export function isGeminiConfigured() {
  return Boolean(getGeminiApiKey());
}

/**
 * Compute pure mathematical hand metrics using ONLY information legally visible
 * to `playerId` (their own 2 hole cards + public community cards + pot/bets).
 * Never inspects opponents' hidden hole cards (100% anti-cheat compliant).
 */
function buildPlayerContext(table, holeCards, seat) {
  const board = table.communityCards || [];
  const evalResult =
    holeCards.length > 0 ? evaluateHand([...holeCards, ...board]) : null;

  const toCall = Math.max(0, (table.currentBet || 0) - (seat?.bet || 0));
  const pot = Number(table.pot) || 0;
  const potOddsPct = toCall > 0 ? Math.round((toCall / Math.max(1, pot + toCall)) * 100) : 0;
  const activeContenders = (table.seats || []).filter((s) => s.inHand && !s.folded).length;
  const stackBB = Math.round(((seat?.chips || 0) / Math.max(1, table.bigBlind || 20)) * 10) / 10;

  let preflopTier = 'speculative';
  let strengthScore = 0.4;
  if (board.length === 0 && holeCards.length === 2) {
    const [c1, c2] = holeCards;
    const hi = Math.max(c1.rank, c2.rank);
    const lo = Math.min(c1.rank, c2.rank);
    const isPair = c1.rank === c2.rank;
    const isSuited = c1.suit === c2.suit;
    const gap = hi - lo;
    if ((isPair && hi >= 11) || (hi === 14 && lo >= 13)) {
      preflopTier = 'premium';
      strengthScore = 0.92;
    } else if ((isPair && hi >= 7) || (hi === 14 && lo >= 10) || (hi === 13 && lo >= 12)) {
      preflopTier = 'strong';
      strengthScore = 0.74;
    } else if (isPair || (isSuited && gap <= 2 && hi >= 7) || (hi === 14 && isSuited)) {
      preflopTier = 'playable';
      strengthScore = 0.56;
    } else {
      preflopTier = 'weak';
      strengthScore = 0.28;
    }
  } else if (evalResult) {
    const rankMap = [0.25, 0.52, 0.72, 0.82, 0.88, 0.91, 0.96, 0.98, 0.99, 1.0];
    strengthScore = rankMap[evalResult.rank] ?? 0.4;
    preflopTier =
      strengthScore >= 0.8 ? 'monster' : strengthScore >= 0.65 ? 'strong' : strengthScore >= 0.48 ? 'medium' : 'weak';
  }

  return {
    mode: table.status === 'showdown' ? 'review' : 'advice',
    street: table.street || 'waiting',
    handNumber: table.handNumber || 0,
    pot,
    currentBet: table.currentBet || 0,
    toCall,
    potOddsPct,
    stack: seat?.chips || 0,
    stackBB,
    activeContenders,
    roleBadge: seat?.roleBadge || '',
    holeCardsText: holeCards.map(formatCardShort).join(' '),
    boardText: board.length > 0 ? board.map(formatCardShort).join(' ') : '尚未发公共牌',
    handNameZh: evalResult?.zh || (holeCards.length === 2 ? '起手牌' : '观战中'),
    handNameEn: evalResult?.en || '',
    strengthScore,
    tier: preflopTier,
    wishCards: seat?.wishCards || { peek_opponent: 0, peek_board: 0, swap_card: 0 },
    totalWishCards: getTotalWishCards(seat?.wishCards),
    winners: (table.winners || []).map((w) => ({
      name: w.name,
      handName: w.handName,
      amount: w.amount,
      wonMainPot: w.wonMainPot,
      isMe: w.uid === seat?.uid,
    })),
    recentLog: (table.actionLog || []).slice(-6).map((l) => l.text),
  };
}

function buildFallbackCoaching(ctx) {
  if (ctx.mode === 'review') {
    const iWon = ctx.winners.some((w) => w.isMe);
    const winSummary = ctx.winners.map((w) => `${w.name}（${w.handName} +$${w.amount}）`).join('、') || '本局结束';
    return {
      source: 'engine',
      mode: 'review',
      headline: iWon ? '🃏 小丑荷官点赞：这把收池漂亮！' : '🃏 小丑荷官毒舌复盘：下一手抢回来！',
      recommendedAction: iWon ? '乘胜追击 · 记得摇赢家骰子抽卡' : '稳住心态 · 留意位置与赔率',
      confidence: Math.round(ctx.strengthScore * 100),
      potOddsText: `终局底池 $${ctx.pot.toLocaleString()} · 公共牌 ${ctx.boardText}`,
      analysis: iWon
        ? `你以「${ctx.handNameZh}」拿下了本局（${winSummary}）。你在关键街保持了底池控制并兑现了价值，当前筹码深度 ${ctx.stackBB} BB，处于健康节奏。`
        : `本局由 ${winSummary} 获胜，你的最终牌力为「${ctx.handNameZh}」。面对对手持续施压时，优先对照底池赔率与公共牌面听牌结构，避免边缘牌在河牌支付过多价值。`,
      wishTip:
        ctx.totalWishCards < 3 && iWon
          ? '主池赢家别忘了摇定制骰子补道具卡（赌狗骰 11117 押 7 暴击 +2 卡，稳健骰更保底）。'
          : '道具卡非常稀缺（每轮初始仅 3 张），留到大底池翻牌/转牌再发动收益最高。',
      jokerQuip: iWon
        ? '“筹码进袋的声音，比小丑的铃铛还清脆！”'
        : '“别慌，德州不是比一把运气，是比谁笑到第 32 局。”',
    };
  }

  let recommendedAction = '过牌 / 控池 (CHECK)';
  let analysis = '';
  if (ctx.toCall === 0) {
    if (ctx.strengthScore >= 0.72) {
      const target = Math.max(ctx.currentBet + 40, Math.round(ctx.pot * 0.6));
      recommendedAction = `主动价值下注约 $${target} (BET / RAISE)`;
      analysis = `你的「${ctx.handNameZh}」（${ctx.holeCardsText}）在当前 ${ctx.activeContenders} 人底池中领先明显，建议主动下注约 60% 底池建立价值并向听牌收费。`;
    } else if (ctx.strengthScore >= 0.5) {
      recommendedAction = '稳健过牌或小额试探 (CHECK / SMALL BET)';
      analysis = `手牌「${ctx.handNameZh}」具有中等摊牌价值，免费看下一张牌风险最低；若处于后位可考虑 1/3 底池轻度试探。`;
    } else {
      recommendedAction = '果断过牌 (CHECK)';
      analysis = `当前「${ctx.handNameZh}」牌力偏弱，无需主动膨胀底池，免费看牌等待牌面改善即可。`;
    }
  } else {
    if (ctx.strengthScore >= 0.78) {
      recommendedAction = `加注施压或价值跟注 (RAISE / CALL $${ctx.toCall})`;
      analysis = `强牌「${ctx.handNameZh}」面对 $${ctx.toCall} 下注（需胜率 ${ctx.potOddsPct}%）胜率远超赔率线，建议加注做大底池或慢打埋伏。`;
    } else if (ctx.strengthScore * 100 >= ctx.potOddsPct + 12) {
      recommendedAction = `赔率合适 · 跟注 $${ctx.toCall} (CALL)`;
      analysis = `本次跟注赔率约为 ${ctx.potOddsPct}%，结合你的「${ctx.handNameZh}」牌力与 ${ctx.stackBB} BB 筹码深度，跟注看后续街是正期望选择。`;
    } else {
      recommendedAction = `纪律弃牌 · 及时止损 (FOLD)`;
      analysis = `面对 $${ctx.toCall} 下注需要至少 ${ctx.potOddsPct}% 胜率才能盈亏平衡，你的「${ctx.handNameZh}」胜率不足，果断弃牌保留筹码更有优势。`;
    }
  }

  let wishTip = '当前道具卡已用完，赢下主池后可通过定制骰子补抽。';
  if (ctx.wishCards.swap_card > 0 && ctx.strengthScore < 0.55 && ctx.pot >= 80) {
    wishTip = '💡 拥有【🌟 许愿卡】：若底池较大且差 1 张成顺/成花，可精准许愿关键补牌（注意避开对手大概率持有的热门高牌）。';
  } else if (ctx.wishCards.peek_opponent > 0 && ctx.toCall > 0) {
    wishTip = '💡 拥有【👁️ 窥牌卡】：面对大额加注拿不准对手是否在偷鸡时，直接发动窥牌卡看穿 1 张底牌再决策！';
  } else if (ctx.wishCards.peek_board > 0 && ctx.street !== 'river') {
    wishTip = '💡 拥有【🔮 预知卡】：听牌阶段提前看穿下一张公共牌，能让你在全下前拥有绝对信息优势。';
  } else if (ctx.totalWishCards > 0) {
    wishTip = `当前持有 ${ctx.totalWishCards} 张战术道具卡，建议保留到高底池关键街再出手。`;
  }

  return {
    source: 'engine',
    mode: 'advice',
    headline: '🃏 小丑战术参谋 · 实时决策分析',
    recommendedAction,
    confidence: Math.round(ctx.strengthScore * 100),
    potOddsText:
      ctx.toCall > 0
        ? `需跟注 $${ctx.toCall} · 底池赔率 ${ctx.potOddsPct}% · 筹码 ${ctx.stackBB} BB`
        : `免费行动 · 当前底池 $${ctx.pot.toLocaleString()} · 筹码 ${ctx.stackBB} BB`,
    analysis,
    wishTip,
    jokerQuip:
      ctx.strengthScore >= 0.75
        ? '“好牌不榨价值，小丑都要替你着急啦！”'
        : ctx.toCall > 0
          ? '“算清赔率再掏筹码，赌桌里活得久才是赢家。”'
          : '“免费看的牌最香，先看看发牌员怎么演！”',
  };
}

async function callGeminiJson(prompt, timeoutMs = 6500) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 420,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) return null;
  return JSON.parse(rawText);
}

/**
 * Generate real-time AI Poker Coach advice (during play) or post-hand review (at showdown).
 * Uses Gemini API when GEMINI_API_KEY is available, with instant deterministic GTO fallback.
 */
export async function generateAiCoachAnalysis(table, holeCards, seat) {
  const ctx = buildPlayerContext(table, holeCards, seat);
  const fallback = buildFallbackCoaching(ctx);

  if (!isGeminiConfigured()) {
    return fallback;
  }

  const prompt = `你是《JOKER HOLD'EM》德州扑克桌上的“小丑牌 AI 战术教练”（风格幽默犀利、像 Balatro 小丑一样有个性，但策略专业严谨）。
请仅基于玩家合法可见的信息，用简洁中文输出严格 JSON（不要 markdown 代码块）：
{
  "headline": "不超过18字的标题",
  "recommendedAction": "明确的一句话行动建议（如：跟注 $40 / 加注至 $120 / 弃牌止损 / 复盘总结）",
  "analysis": "2句以内的专业德州分析（结合牌力、底池赔率、筹码深度）",
  "wishTip": "1句关于本游戏独有道具卡（窥牌卡/预知卡/许愿卡）或赢家摇骰子的战术建议",
  "jokerQuip": "1句风趣的小丑台词（带引号，25字以内）"
}

当前局势数据：
${JSON.stringify({
  mode: ctx.mode,
  street: ctx.street,
  handNumber: ctx.handNumber,
  myHoleCards: ctx.holeCardsText || '无',
  communityCards: ctx.boardText,
  myHandRank: ctx.handNameZh,
  pot: ctx.pot,
  toCall: ctx.toCall,
  potOddsPct: ctx.potOddsPct,
  myStack: ctx.stack,
  stackBB: ctx.stackBB,
  activeContenders: ctx.activeContenders,
  myWishCards: ctx.wishCards,
  winners: ctx.winners,
  recentActions: ctx.recentLog,
})}`;

  try {
    const parsed = await callGeminiJson(prompt);
    if (parsed && parsed.recommendedAction && parsed.analysis) {
      return {
        ...fallback,
        source: 'gemini',
        model: GEMINI_MODEL,
        headline: String(parsed.headline || fallback.headline).slice(0, 40),
        recommendedAction: String(parsed.recommendedAction).slice(0, 80),
        analysis: String(parsed.analysis).slice(0, 260),
        wishTip: String(parsed.wishTip || fallback.wishTip).slice(0, 160),
        jokerQuip: String(parsed.jokerQuip || fallback.jokerQuip).slice(0, 80),
      };
    }
  } catch (err) {
    console.warn('[ai-coach] Gemini fallback:', err.message);
  }
  return fallback;
}
