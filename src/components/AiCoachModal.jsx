import React from 'react';
import { Bot, RefreshCw, Sparkles, Wand2, X } from 'lucide-react';
import { sfx } from '../sound.js';

export default function AiCoachModal({
  loading,
  analysis,
  error,
  tableStatus,
  onRefresh,
  onClose,
}) {
  return (
    <div
      className="balatro-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="AI 小丑教练"
    >
      <div className="balatro-modal ai-coach-modal" onClick={(e) => e.stopPropagation()}>
        <div className="balatro-modal-header">
          <div>
            <h2 className="pixel-title">
              <Sparkles size={16} className="icon-gold" style={{ verticalAlign: '-2px', marginRight: 6 }} />
              {tableStatus === 'showdown' ? 'AI 小丑牌局复盘' : 'AI 小丑战术参谋'}
            </h2>
            <p className="modal-subtitle">
              仅基于你自己的底牌与公共牌面实时分析 · 绝不读取对手暗牌
            </p>
          </div>
          <button
            type="button"
            className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        {loading && !analysis ? (
          <div className="ai-coach-loading">
            <Bot size={28} className="ai-coach-spin" />
            <span>小丑教练正在计算底池赔率与战术建议...</span>
          </div>
        ) : error ? (
          <div className="ai-coach-error">
            <p>{error}</p>
            <button
              type="button"
              className="btn-arcade btn-arcade--blue btn-arcade--sm"
              onClick={() => {
                sfx.playButton();
                onRefresh?.();
              }}
            >
              <RefreshCw size={13} /> 重试
            </button>
          </div>
        ) : analysis ? (
          <div className="ai-coach-body">
            <div className="ai-coach-source-row">
              <span className={`ai-source-pill ${analysis.source === 'gemini' ? 'is-gemini' : ''}`}>
                {analysis.source === 'gemini'
                  ? `✨ Powered by Gemini (${analysis.model || 'Flash'})`
                  : '🧠 GTO Joker Tactical Engine'}
              </span>
              {analysis.potOddsText && (
                <span className="ai-odds-pill">{analysis.potOddsText}</span>
              )}
            </div>

            <div className="ai-action-callout">
              <span className="ai-callout-label">
                {analysis.mode === 'review' ? '本手总结' : '建议行动'}
              </span>
              <strong>{analysis.recommendedAction}</strong>
            </div>

            <div className="ai-section-card">
              <div className="ai-section-head">{analysis.headline}</div>
              <p className="ai-section-text">{analysis.analysis}</p>
            </div>

            {analysis.wishTip && (
              <div className="ai-section-card ai-section-card--wish">
                <div className="ai-section-head">
                  <Wand2 size={13} className="icon-gold" />
                  <span>道具卡 / 骰子策略</span>
                </div>
                <p className="ai-section-text">{analysis.wishTip}</p>
              </div>
            )}

            {analysis.jokerQuip && (
              <div className="ai-joker-quip">
                <span>🃏</span>
                <em>{analysis.jokerQuip}</em>
              </div>
            )}

            <div className="ai-coach-footer">
              <button
                type="button"
                disabled={loading}
                className="btn-arcade btn-arcade--blue btn-arcade--sm"
                onClick={() => {
                  sfx.playButton();
                  onRefresh?.();
                }}
              >
                <RefreshCw size={13} className={loading ? 'ai-coach-spin' : ''} />
                {loading ? '分析中...' : '重新分析'}
              </button>
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm"
                onClick={() => {
                  sfx.playButton();
                  onClose();
                }}
              >
                收起
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
