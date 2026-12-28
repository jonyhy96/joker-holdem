import React, { useState } from 'react';
import {
  Bot,
  Globe,
  Lock,
  Play,
  Plus,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import PlayingCard from './PlayingCard.jsx';
import { isImageAvatar } from '../api.js';
import { sfx } from '../sound.js';

const SHOWCASE_CARDS = [
  { id: 'hero_as', rank: 14, suit: 'spades' },
  { id: 'hero_ah', rank: 14, suit: 'hearts' },
  { id: 'hero_kd', rank: 13, suit: 'diamonds' },
  { id: 'hero_qc', rank: 12, suit: 'clubs' },
];

const BLIND_PRESETS = [
  { label: '休闲 10 / 20', sb: 10, bb: 20, chips: 2000 },
  { label: '标准 25 / 50', sb: 25, bb: 50, chips: 5000 },
  { label: '高注 50 / 100', sb: 50, bb: 100, chips: 10000 },
];

export default function LobbyView({
  nickname,
  avatar,
  onNicknameChange,
  onOpenProfile,
  publicTables,
  fourColor,
  busy,
  onCreateTable,
  onJoinTable,
  initialRoomCode = '',
}) {
  const [tableName, setTableName] = useState('好友德州局');
  const [presetIdx, setPresetIdx] = useState(0);
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [maxHands, setMaxHands] = useState(32);
  const [botCount, setBotCount] = useState(2);
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState(initialRoomCode);

  const preset = BLIND_PRESETS[presetIdx];

  const handleCreate = (e) => {
    e.preventDefault();
    sfx.playButton();
    onCreateTable({
      name: tableName.trim() || '好友德州局',
      nickname: nickname.trim(),
      smallBlind: preset.sb,
      bigBlind: preset.bb,
      startingChips: preset.chips,
      maxPlayers,
      maxHands,
      botCount,
      isPublic,
    });
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    sfx.playButton();
    let extracted = joinCode.trim();
    const match = extracted.match(/[?&]room=([A-Za-z0-9]{4,8})/i);
    if (match) extracted = match[1];
    extracted = extracted.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!extracted) return;
    onJoinTable(extracted, nickname.trim());
  };

  return (
    <main className="lobby-shell">
      <section className="lobby-hero">
        <div className="hero-fan" aria-hidden="true">
          {SHOWCASE_CARDS.map((card, i) => (
            <div className={`hero-fan-slot hero-fan-slot--${i}`} key={card.id}>
              <PlayingCard
                card={card}
                size="md"
                fourColor={fourColor}
                swayIndex={i}
                highlighted={i === 0 || i === 1}
              />
            </div>
          ))}
        </div>

        <div className="hero-title-block">
          <h1 className="balatro-logo">
            <span className="logo-word logo-word--gold">JOKER</span>
            <span className="logo-word logo-word--red">HOLD&apos;EM</span>
          </h1>
          <p className="hero-tagline">
            免登录即开即玩 · 输入房间码直接入座，或建房分享链接邀请好友
          </p>
        </div>
      </section>

      <section className="lobby-grid">
        {/* Join Room First (especially convenient on mobile!) */}
        <div className="hud-panel lobby-card">
          <div className="panel-header">
            <div className="panel-title-group">
              <Users size={18} className="icon-blue" />
              <h2>输入房间码直接进入</h2>
            </div>
            <span className="panel-tag panel-tag--blue">JOIN</span>
          </div>

          <div className="lobby-profile-row">
            <button
              type="button"
              className="lobby-avatar-pick-btn"
              onClick={() => {
                sfx.playButton();
                onOpenProfile?.();
              }}
              title="点击更换头像或上传照片"
            >
              <span className="lobby-avatar-circle">
                {isImageAvatar(avatar) ? (
                  <img src={avatar} alt="头像" />
                ) : avatar ? (
                  <span>{avatar}</span>
                ) : (
                  <span>{(nickname.trim() || '牌')[0]}</span>
                )}
              </span>
              <span className="lobby-avatar-tag">换头像</span>
            </button>

            <label className="field lobby-nickname-field">
              <span>你的牌桌昵称（选填）</span>
              <input
                id="player-nickname"
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="不填会自动生成昵称"
              />
            </label>
          </div>

          <form className="join-form" onSubmit={handleJoinSubmit}>
            <input
              id="join-room-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="输入 6 位房间码或粘贴链接"
              maxLength={120}
              className="join-code-input"
            />
            <button
              id="btn-join-table"
              type="submit"
              disabled={busy || !joinCode.trim()}
              className="btn-arcade btn-arcade--blue"
            >
              <Play size={18} />
              {busy ? '进入中...' : '直接进入'}
            </button>
          </form>

          <div className="open-tables-section">
            <div className="open-tables-header">
              <span>当前公开牌桌（点一下直接入座）</span>
              <span className="live-count">{publicTables.length} 桌在线</span>
            </div>

            {publicTables.length === 0 ? (
              <div className="empty-lobby-box">
                <Trophy size={24} className="icon-gold" />
                <p>暂无公开牌桌，可以在下方直接创建一桌并分享房间码给好友！</p>
              </div>
            ) : (
              <div className="open-tables-list">
                {publicTables.map((t) => {
                  const seated = t.seatCount ?? t.seats?.length ?? 0;
                  const full = seated >= (t.maxPlayers || 6);
                  return (
                    <div className="open-table-item" key={t.code}>
                      <div className="open-table-meta">
                        <div className="open-table-name">
                          <strong>{t.name}</strong>
                          <span className="code-badge">{t.code}</span>
                        </div>
                        <div className="open-table-sub">
                          <span>盲注 ${t.smallBlind}/${t.bigBlind}</span>
                          <span>·</span>
                          <span>
                            {seated}/{t.maxPlayers} 人
                          </span>
                          <span>·</span>
                          <span>{t.status === 'playing' ? '牌局进行中' : '等待开局'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || full}
                        className="btn-arcade btn-arcade--green btn-arcade--sm"
                        onClick={() => {
                          sfx.playButton();
                          onJoinTable(t.code, nickname.trim());
                        }}
                      >
                        {full ? '已满' : '入座'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Create Room Card */}
        <form className="hud-panel lobby-card" onSubmit={handleCreate}>
          <div className="panel-header">
            <div className="panel-title-group">
              <Sparkles size={18} className="icon-gold" />
              <h2>创建好友牌桌</h2>
            </div>
            <span className="panel-tag panel-tag--red">HOST</span>
          </div>

          <div className="form-grid">
            <label className="field field--full">
              <span>房间名称</span>
              <input
                id="create-room-name"
                type="text"
                maxLength={36}
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="例如：周五德州夜"
              />
            </label>

            <div className="field field--full">
              <span>盲注与起始筹码</span>
              <div className="chip-selector-row">
                {BLIND_PRESETS.map((p, idx) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`btn-chip-opt ${presetIdx === idx ? 'is-selected' : ''}`}
                    onClick={() => {
                      sfx.playButton();
                      setPresetIdx(idx);
                    }}
                  >
                    <strong>{p.label}</strong>
                    <small>起始 ${p.chips.toLocaleString()}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span>最大座位数 ({maxPlayers} 人)</span>
              <div className="stepper-row">
                {[2, 4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`btn-mini ${maxPlayers === n ? 'is-selected' : ''}`}
                    onClick={() => {
                      sfx.playButton();
                      setMaxPlayers(n);
                      if (botCount >= n) setBotCount(n - 1);
                    }}
                  >
                    {n}人
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span>
                <Bot size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                初始 AI 小丑 ({botCount})
              </span>
              <div className="stepper-row">
                {[0, 1, 2, 3, 4].map((b) => (
                  <button
                    key={b}
                    type="button"
                    disabled={b >= maxPlayers}
                    className={`btn-mini ${botCount === b ? 'is-selected' : ''}`}
                    onClick={() => {
                      sfx.playButton();
                      setBotCount(b);
                    }}
                  >
                    {b === 0 ? '纯好友' : `${b} AI`}
                  </button>
                ))}
              </div>
            </div>

            <div className="field field--full">
              <span>本轮总局数上限（最多 32 局 · 当前 {maxHands} 局）</span>
              <div className="stepper-row">
                {[8, 16, 24, 32].map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`btn-mini ${maxHands === h ? 'is-selected' : ''}`}
                    onClick={() => {
                      sfx.playButton();
                      setMaxHands(h);
                    }}
                  >
                    {h} 局
                  </button>
                ))}
              </div>
            </div>

            <div className="field field--full">
              <div className="visibility-row">
                <button
                  type="button"
                  className={`btn-toggle ${isPublic ? 'is-selected' : ''}`}
                  onClick={() => {
                    sfx.playButton();
                    setIsPublic(true);
                  }}
                >
                  <Globe size={15} /> 公开大厅可见
                </button>
                <button
                  type="button"
                  className={`btn-toggle ${!isPublic ? 'is-selected' : ''}`}
                  onClick={() => {
                    sfx.playButton();
                    setIsPublic(false);
                  }}
                >
                  <Lock size={15} /> 仅凭房间码 / 链接加入
                </button>
              </div>
            </div>
          </div>

          <button
            id="btn-create-table"
            type="submit"
            disabled={busy}
            className="btn-arcade btn-arcade--red btn-arcade--lg"
          >
            <Plus size={20} />
            {busy ? '正在开桌...' : '立即创建牌桌'}
          </button>
        </form>
      </section>
    </main>
  );
}
