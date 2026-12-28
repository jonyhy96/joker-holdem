import React, { useMemo } from 'react';
import { Bot, Coins, History, Trophy, X } from 'lucide-react';

function formatTime(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch {
    return '';
  }
}

export default function ScoreboardModal({ table, myUid, canRebuy, onOpenRebuy, onClose }) {
  const maxHands = table?.maxHands || 32;
  const startingChips = table?.startingChips || 2000;

  const rows = useMemo(() => {
    const active = (table?.seats || []).map((s) => {
      const totalBuyIn = s.totalBuyIn ?? startingChips;
      const pendingRebuy = Math.max(0, Math.floor(Number(s.pendingRebuy) || 0));
      const chips = (s.chips || 0) + pendingRebuy;
      const net = chips - totalBuyIn;
      return {
        uid: s.uid,
        name: s.name,
        chips,
        pendingRebuy,
        totalBuyIn,
        rebuyCount: s.rebuyCount || 0,
        rebuyTotal: s.rebuyTotal || 0,
        net,
        isBot: Boolean(s.isBot),
        departed: false,
      };
    });

    const departed = (table?.departedLedger || []).map((d) => {
      const totalBuyIn = d.totalBuyIn ?? startingChips;
      const chips = d.chips || 0;
      return {
        uid: d.uid,
        name: d.name,
        chips,
        totalBuyIn,
        rebuyCount: d.rebuyCount || 0,
        rebuyTotal: d.rebuyTotal || 0,
        net: chips - totalBuyIn,
        isBot: Boolean(d.isBot),
        departed: true,
      };
    });

    return [...active, ...departed].sort((a, b) => b.net - a.net || b.chips - a.chips);
  }, [table?.seats, table?.departedLedger, startingChips]);

  const rebuyLog = useMemo(
    () => [...(table?.rebuyLog || [])].reverse(),
    [table?.rebuyLog]
  );

  const totalRebuyCount = rows.reduce((sum, r) => sum + r.rebuyCount, 0);
  const totalRebuyChips = rows.reduce((sum, r) => sum + r.rebuyTotal, 0);

  return (
    <div className="balatro-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="balatro-modal scoreboard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="balatro-modal-header">
          <div>
            <h2 className="pixel-title">
              <Trophy size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              实时积分榜 · 第 {table?.handNumber || 0}/{maxHands} 局
            </h2>
            <p className="modal-subtitle">
              按净胜分排行（当前筹码 − 总买入）
              {table?.status === 'playing' ? ' · 本手底池结算后实时更新' : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {canRebuy && onOpenRebuy && (
              <button
                type="button"
                className="btn-arcade btn-arcade--green btn-arcade--sm"
                onClick={onOpenRebuy}
              >
                <Coins size={13} /> 补码
              </button>
            )}
            <button
              type="button"
              className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="scoreboard-summary-strip">
          <div className="sb-kpi">
            <span>初始买入</span>
            <strong>${startingChips.toLocaleString()}</strong>
          </div>
          <div className="sb-kpi">
            <span>全场补码次数</span>
            <strong className="sb-kpi--amber">{totalRebuyCount} 次</strong>
          </div>
          <div className="sb-kpi">
            <span>累计补码总额</span>
            <strong className="sb-kpi--gold">${totalRebuyChips.toLocaleString()}</strong>
          </div>
        </div>

        {/* Live Leaderboard Rows */}
        <div className="scoreboard-list">
          {rows.map((r, idx) => {
            const rankBadge =
              idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            const isMe = r.uid === myUid;
            return (
              <div
                key={`${r.uid}_${r.departed ? 'dep' : 'act'}`}
                className={`scoreboard-row ${isMe ? 'is-me' : ''} ${r.departed ? 'is-departed' : ''}`}
              >
                <div className="sb-rank">{rankBadge}</div>

                <div className="sb-player">
                  <div className="sb-name-line">
                    <strong>{r.name}</strong>
                    {isMe && <span className="sb-tag sb-tag--me">你</span>}
                    {r.isBot && (
                      <span className="sb-tag sb-tag--bot">
                        <Bot size={10} /> AI
                      </span>
                    )}
                    {r.departed && <span className="sb-tag sb-tag--left">已离桌</span>}
                  </div>
                  <div className="sb-detail-line">
                    <span>
                      <Coins size={11} className="icon-gold" style={{ verticalAlign: '-1px' }} /> 现筹{' '}
                      <b>${r.chips.toLocaleString()}</b>
                    </span>
                    <span>·</span>
                    <span>总买入 ${r.totalBuyIn.toLocaleString()}</span>
                    {r.rebuyCount > 0 ? (
                      <span className="sb-rebuy-pill">
                        补码 {r.rebuyCount}次 (+${r.rebuyTotal.toLocaleString()})
                      </span>
                    ) : (
                      <span className="sb-no-rebuy">未补码</span>
                    )}
                  </div>
                </div>

                <div
                  className={`sb-net-score ${
                    r.net > 0 ? 'is-pos' : r.net < 0 ? 'is-neg' : 'is-zero'
                  }`}
                >
                  {r.net > 0 ? `+${r.net.toLocaleString()}` : r.net.toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>

        {/* Rebuy Audit Log */}
        <div className="scoreboard-rebuy-log">
          <div className="sb-section-title">
            <History size={14} className="icon-gold" />
            <span>补码记录明细（共 {rebuyLog.length} 条）</span>
          </div>
          {rebuyLog.length === 0 ? (
            <p className="sb-empty-rebuy">本轮暂无玩家补码</p>
          ) : (
            <div className="sb-rebuy-items">
              {rebuyLog.map((item) => (
                <div className="sb-rebuy-log-row" key={item.id}>
                  <span className="sb-log-time">{formatTime(item.ts)}</span>
                  <strong className="sb-log-name">{item.name}</strong>
                  <span className="sb-log-amt">补码 +${(item.amount || 0).toLocaleString()}</span>
                  <span className="sb-log-meta">
                    第 {item.count} 次 · 总买入 ${(item.totalBuyIn || 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
