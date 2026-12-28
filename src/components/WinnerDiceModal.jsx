import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Flame, Sparkles, X } from 'lucide-react';
import { sfx } from '../sound.js';

const DICE_CATALOG = [
  {
    id: 'standard',
    name: '标准六面骰',
    shortName: '标准骰',
    icon: '🎲',
    tagline: '经典对半 · 精准单点 +2 卡',
    faces: [1, 2, 3, 4, 5, 6],
    smallMax: 3,
    smallRange: '1~3',
    bigRange: '4~6',
    smallPct: '50%',
    bigPct: '50%',
    smallReward: '+1卡',
    bigReward: '+1卡',
    accent: 'blue',
  },
  {
    id: 'balanced',
    name: '稳健均衡骰',
    shortName: '均衡骰',
    icon: '⚖️',
    tagline: '去头去尾 · 3/4 翻倍 2/5 高命中',
    faces: [2, 2, 3, 4, 5, 5],
    smallMax: 3,
    smallRange: '2~3',
    bigRange: '4~5',
    smallPct: '50%',
    bigPct: '50%',
    smallReward: '+1卡',
    bigReward: '+1卡',
    accent: 'green',
  },
  {
    id: 'gambler',
    name: '赌狗骰 11117',
    shortName: '赌狗骰',
    icon: '🎰',
    tagline: '押 7 暴击 +2 卡 · 押 1 爆 7 扣 1 卡',
    faces: [1, 1, 1, 1, 7],
    smallMax: 3,
    smallRange: '1',
    bigRange: '7',
    smallPct: '80%',
    bigPct: '20%',
    smallReward: '+1卡 (爆7-1)',
    bigReward: '+2卡!',
    backlash: true,
    accent: 'red',
  },
];

export default function WinnerDiceModal({
  myWishCards,
  myTotalWishCards,
  existingRoll,
  busy,
  onRoll,
  onClose,
}) {
  const [selectedDiceId, setSelectedDiceId] = useState(existingRoll?.diceId || 'standard');
  const [betType, setBetType] = useState(existingRoll?.betType || 'big');
  const [targetNumber, setTargetNumber] = useState(existingRoll?.targetNumber ?? 6);
  const [rolling, setRolling] = useState(false);
  const [displayFace, setDisplayFace] = useState(existingRoll?.rolledValue ?? '?');
  const [rollResult, setRollResult] = useState(existingRoll || null);

  const cycleTimerRef = useRef(null);

  const activeDice = useMemo(
    () => DICE_CATALOG.find((d) => d.id === selectedDiceId) || DICE_CATALOG[0],
    [selectedDiceId]
  );

  // Deduplicated face numbers with probability & exact reward metadata
  const uniqueFaceOptions = useMemo(() => {
    const counts = new Map();
    for (const f of activeDice.faces) {
      counts.set(f, (counts.get(f) || 0) + 1);
    }
    const total = activeDice.faces.length;
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([num, count]) => {
        const pct = Math.round((count / total) * 100);
        let reward = '+2卡';
        let riskNote = '';
        if (activeDice.id === 'gambler') {
          if (num === 7) {
            reward = '+2卡';
          } else {
            reward = '+1卡';
            riskNote = '爆7-1';
          }
        } else if (count >= 2) {
          reward = '+1卡';
        }
        return { num, count, pct, reward, riskNote };
      });
  }, [activeDice]);

  useEffect(() => {
    if (existingRoll) {
      setRollResult(existingRoll);
      setDisplayFace(existingRoll.rolledValue);
    }
  }, [existingRoll]);

  useEffect(() => {
    return () => {
      if (cycleTimerRef.current) clearInterval(cycleTimerRef.current);
    };
  }, []);

  // Keep targetNumber valid whenever user switches die
  const handleSelectDice = (diceId) => {
    if (rolling || rollResult) return;
    sfx.playButton();
    setSelectedDiceId(diceId);
    const nextDice = DICE_CATALOG.find((d) => d.id === diceId) || DICE_CATALOG[0];
    if (!nextDice.faces.includes(targetNumber)) {
      setTargetNumber(nextDice.faces[nextDice.faces.length - 1]);
    }
    setDisplayFace('?');
  };

  const handleSelectRange = (side) => {
    if (rolling || rollResult) return;
    sfx.playButton();
    setBetType(side);
  };

  const handleSelectExact = (num) => {
    if (rolling || rollResult) return;
    sfx.playButton();
    setBetType('exact');
    setTargetNumber(num);
  };

  const handleTriggerRoll = async () => {
    if (rolling || rollResult || busy || myTotalWishCards >= 3) return;
    setRolling(true);
    sfx.playDiceRoll();

    // Tumble animation cycling through this die's faces
    let tick = 0;
    const faces = activeDice.faces;
    if (cycleTimerRef.current) clearInterval(cycleTimerRef.current);
    cycleTimerRef.current = setInterval(() => {
      tick += 1;
      setDisplayFace(faces[tick % faces.length]);
    }, 65);

    const minAnimMs = new Promise((r) => setTimeout(r, 620));
    try {
      const [res] = await Promise.all([
        onRoll(selectedDiceId, betType, betType === 'exact' ? targetNumber : null),
        minAnimMs,
      ]);
      if (cycleTimerRef.current) {
        clearInterval(cycleTimerRef.current);
        cycleTimerRef.current = null;
      }
      if (res) {
        setDisplayFace(res.rolledValue);
        setRollResult(res);
        if (res.won) {
          sfx.playDiceWin();
        } else {
          sfx.playWishFail();
        }
      } else {
        setDisplayFace('?');
      }
    } finally {
      if (cycleTimerRef.current) {
        clearInterval(cycleTimerRef.current);
        cycleTimerRef.current = null;
      }
      setRolling(false);
    }
  };

  const canRollNow = !rolling && !rollResult && !busy && myTotalWishCards < 3;

  return (
    <div
      className="balatro-modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!rolling) onClose();
      }}
    >
      <div className="balatro-modal dice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="balatro-modal-header">
          <div>
            <h2 className="pixel-title">🎲 主池赢家摇骰子 · 抽道具卡</h2>
            <p className="modal-subtitle">
              每局主池赢家特权（副池不触发）· 猜中大小 +1 卡，精准命中数字最高 +2 卡（最多持有 3 张）
            </p>
          </div>
          <button
            type="button"
            className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
            disabled={rolling}
            onClick={onClose}
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>

        <div className="dice-modal-body">
          {/* Current Prop Card Inventory Bar */}
          <div className="dice-inventory-bar">
            <span className="dice-inv-label">
              当前持有道具卡：<strong>{myTotalWishCards} / 3</strong>
            </span>
            <div className="dice-inv-pills">
              <span className={myWishCards?.peek_opponent > 0 ? 'is-owned' : ''}>
                👁️ 窥牌 ×{myWishCards?.peek_opponent || 0}
              </span>
              <span className={myWishCards?.peek_board > 0 ? 'is-owned' : ''}>
                🔮 预知 ×{myWishCards?.peek_board || 0}
              </span>
              <span className={myWishCards?.swap_card > 0 ? 'is-owned' : ''}>
                🌟 许愿 ×{myWishCards?.swap_card || 0}
              </span>
            </div>
          </div>

          {myTotalWishCards >= 3 && !rollResult && (
            <div className="dice-cap-notice">
              道具卡已满 <strong>3 张上限</strong>，在牌局中使用消耗后再赢牌即可摇骰子补抽！
            </div>
          )}

          {/* Step 1: Pick Custom Die */}
          <div className="dice-section">
            <div className="dice-section-title">1. 选择你想摇的骰子</div>
            <div className="dice-type-grid">
              {DICE_CATALOG.map((d) => {
                const isSelected = selectedDiceId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={rolling || Boolean(rollResult)}
                    className={`dice-type-card dice-type-card--${d.accent} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    onClick={() => handleSelectDice(d.id)}
                  >
                    <div className="dice-type-top">
                      <span className="dice-type-icon">{d.icon}</span>
                      <strong>{d.shortName}</strong>
                    </div>
                    <div className="dice-faces-strip">
                      {d.faces.map((f, idx) => (
                        <span
                          key={idx}
                          className={`dice-face-pip ${f === 7 ? 'is-seven' : ''}`}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                    <div className="dice-type-tagline">{d.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pick Range (Big / Small) OR Exact Number (+2 Cards!) */}
          <div className="dice-section">
            <div className="dice-section-title">
              2. 选大小范围（+1卡）或精准单点（最高 +2卡！）
            </div>

            <div className="dice-range-row">
              <button
                type="button"
                disabled={rolling || Boolean(rollResult)}
                className={`dice-bet-btn dice-bet-btn--small ${
                  betType === 'small' ? 'is-selected' : ''
                }`}
                onClick={() => handleSelectRange('small')}
              >
                <span className="dice-bet-main">猜小 · {activeDice.smallRange}</span>
                <span className="dice-bet-sub">
                  {activeDice.smallPct} · {activeDice.smallReward}
                </span>
              </button>

              <button
                type="button"
                disabled={rolling || Boolean(rollResult)}
                className={`dice-bet-btn dice-bet-btn--big ${
                  betType === 'big' ? 'is-selected' : ''
                }`}
                onClick={() => handleSelectRange('big')}
              >
                <span className="dice-bet-main">猜大 · {activeDice.bigRange}</span>
                <span className="dice-bet-sub">
                  {activeDice.bigPct} · {activeDice.bigReward}
                </span>
              </button>
            </div>

            <div className="dice-exact-label">
              <Flame size={13} className="icon-gold" />
              <span>精准猜数字（高额激励）：</span>
            </div>
            <div className="dice-exact-grid">
              {uniqueFaceOptions.map((opt) => {
                const isSelected = betType === 'exact' && targetNumber === opt.num;
                const isDouble = opt.reward === '+2卡';
                return (
                  <button
                    key={opt.num}
                    type="button"
                    disabled={rolling || Boolean(rollResult)}
                    className={`dice-exact-btn ${isSelected ? 'is-selected' : ''} ${
                      isDouble ? 'is-double' : ''
                    }`}
                    onClick={() => handleSelectExact(opt.num)}
                  >
                    <strong className="dice-exact-num">{opt.num}</strong>
                    <span className="dice-exact-meta">
                      {opt.pct}% · {opt.reward}
                    </span>
                    {opt.riskNote && <span className="dice-exact-risk">{opt.riskNote}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Animated Dice Stage & Result */}
          <div className="dice-stage-box">
            <div
              className={`dice-cube ${rolling ? 'is-rolling' : ''} ${
                rollResult
                  ? rollResult.won
                    ? 'is-win'
                    : 'is-lose'
                  : ''
              }`}
            >
              <span>{displayFace}</span>
            </div>

            <div className="dice-stage-info">
              {rolling ? (
                <div className="dice-status-msg">🎲 骰子狂转中，好运降临...</div>
              ) : rollResult ? (
                rollResult.won ? (
                  <div className="dice-result-win">
                    <div className="dice-result-title">
                      <Sparkles size={16} className="icon-gold" />
                      <span>
                        摇出【{rollResult.rolledValue}】命中！抽中道具卡：
                      </span>
                    </div>
                    <div className="dice-drawn-cards">
                      {(rollResult.drawnCards || []).map((c, idx) => (
                        <span className="dice-drawn-pill" key={`${c.id}_${idx}`}>
                          {c.icon} {c.name}
                        </span>
                      ))}
                    </div>
                    {rollResult.cappedByLimit && (
                      <div className="dice-cap-sub">已达到 3 张持卡上限</div>
                    )}
                  </div>
                ) : rollResult.backlash ? (
                  <div className="dice-result-lose">
                    <strong>💥 赌狗反噬！摇出【7】！</strong>
                    <span>
                      {rollResult.lostCard
                        ? `随机销毁了 1 张 ${rollResult.lostCard.icon}${rollResult.lostCard.name}`
                        : '手头暂无可扣除的道具卡，逃过一劫！'}
                    </span>
                  </div>
                ) : (
                  <div className="dice-result-lose">
                    <strong>😅 摇出【{rollResult.rolledValue}】，差一点点！</strong>
                    <span>下局再赢回来继续摇！</span>
                  </div>
                )
              ) : (
                <div className="dice-status-msg">
                  已选：<strong>{activeDice.name}</strong> ·{' '}
                  <strong>
                    {betType === 'small'
                      ? `猜小 (${activeDice.smallRange})`
                      : betType === 'big'
                        ? `猜大 (${activeDice.bigRange})`
                        : `精准数字 ${targetNumber}`}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* Primary Action Button */}
          {rollResult ? (
            <button
              type="button"
              className="btn-arcade btn-arcade--gold btn-arcade--lg btn-full"
              onClick={() => {
                sfx.playButton();
                onClose();
              }}
            >
              {rollResult.won ? '✨ 收下道具卡，返回牌桌' : '返回牌桌'}
            </button>
          ) : (
            <button
              id="btn-confirm-dice-roll"
              type="button"
              disabled={!canRollNow}
              className="btn-arcade btn-arcade--red btn-arcade--lg btn-full"
              onClick={handleTriggerRoll}
            >
              <Dices size={18} />
              {rolling
                ? '正在摇骰子...'
                : myTotalWishCards >= 3
                  ? '道具卡已满 3 张上限'
                  : '🎲 开摇！'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
