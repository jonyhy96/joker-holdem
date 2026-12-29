import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Monitor,
  Palette,
  Pencil,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  apiRequest,
  clearSeatKeyForRoom,
  getOrCreatePlayerId,
  getSavedAvatar,
  getSavedNickname,
  getSeatKeyForRoom,
  isImageAvatar,
  saveAvatar,
  saveNickname,
  saveSeatKeyForRoom,
} from './api.js';
import { sfx } from './sound.js';
import SwirlBackground from './components/SwirlBackground.jsx';
import LobbyView from './components/LobbyView.jsx';
import PokerTableView from './components/PokerTableView.jsx';
import HandRankingsModal from './components/HandRankingsModal.jsx';
import ProfileModal from './components/ProfileModal.jsx';

export default function App() {
  const [playerId, setPlayerId] = useState(() => getOrCreatePlayerId());
  const [nickname, setNickname] = useState(() => getSavedNickname());
  const [avatar, setAvatar] = useState(() => getSavedAvatar());
  const [activeCode, setActiveCode] = useState('');
  const [activeSeatKey, setActiveSeatKey] = useState('');
  const [table, setTable] = useState(null);
  const [myHand, setMyHand] = useState(null);
  const [publicTables, setPublicTables] = useState([]);
  const [messages, setMessages] = useState([]);

  const [fourColor, setFourColor] = useState(true);
  const [crtEnabled, setCrtEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [clockOffset, setClockOffset] = useState(0);

  const initialRoomCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }, []);

  const botTimerRef = useRef(null);
  const timeoutFallbackRef = useRef(null);
  const autoJoinedRef = useRef(false);

  const syncClock = useCallback((serverTime) => {
    const ts = Number(serverTime);
    if (Number.isFinite(ts) && ts > 1_700_000_000_000) {
      const nextOffset = ts - Date.now();
      setClockOffset((prev) => (Math.abs(nextOffset - prev) > 350 ? nextOffset : prev));
    }
  }, []);

  useEffect(() => {
    sfx.setMuted(muted);
  }, [muted]);

  const handleNicknameChange = useCallback((val) => {
    setNickname(val);
    saveNickname(val);
  }, []);

  // Poll public tables while in lobby
  useEffect(() => {
    if (activeCode) return undefined;
    let cancelled = false;

    const loadLobby = async () => {
      try {
        const data = await apiRequest('/api/tables');
        if (!cancelled && Array.isArray(data.tables)) {
          setPublicTables(data.tables);
        }
      } catch {
        // silent retry on next interval
      }
    };

    loadLobby();
    const timer = setInterval(loadLobby, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeCode]);

  // Subscribe to real-time SSE stream for active table (+ visibilitychange resync)
  useEffect(() => {
    if (!activeCode || !activeSeatKey) {
      setTable(null);
      setMyHand(null);
      setMessages([]);
      return undefined;
    }

    let closed = false;
    const qs = new URLSearchParams({
      playerId,
      seatKey: activeSeatKey,
    }).toString();

    const fetchStateOnce = async () => {
      try {
        const data = await apiRequest(`/api/tables/${activeCode}/state?${qs}`);
        if (closed) return;
        syncClock(data.serverTime);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
        if (Array.isArray(data.messages)) setMessages(data.messages);
      } catch (err) {
        if (!closed && err.message.includes('关闭')) {
          clearSeatKeyForRoom(activeCode);
          setActiveCode('');
          setActiveSeatKey('');
          setTable(null);
        }
      }
    };

    fetchStateOnce();

    const es = new EventSource(`/api/tables/${activeCode}/stream?${qs}`);
    es.addEventListener('state', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        syncClock(data.serverTime);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('messages', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (Array.isArray(data.messages)) setMessages(data.messages);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('closed', () => {
      clearSeatKeyForRoom(activeCode);
      setActiveCode('');
      setActiveSeatKey('');
      setTable(null);
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchStateOnce();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      closed = true;
      es.close();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeCode, activeSeatKey, playerId, syncClock]);

  // Keep browser URL synced with ?room=CODE
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeCode) {
      url.searchParams.set('room', activeCode);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeCode]);

  const handleJoinTable = useCallback(
    async (code, customNickname = '') => {
      const cleanCode = String(code || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8);
      if (!cleanCode) return;

      setErrorBanner('');
      setBusy(true);
      try {
        const existingKey = getSeatKeyForRoom(cleanCode);
        const data = await apiRequest(`/api/tables/${cleanCode}/join`, {
          method: 'POST',
          body: {
            playerId,
            seatKey: existingKey,
            nickname: customNickname || nickname,
            avatar,
          },
        });
        syncClock(data.serverTime);
        if (data.playerId && data.playerId !== playerId) {
          setPlayerId(data.playerId);
        }
        saveSeatKeyForRoom(cleanCode, data.seatKey);
        setActiveSeatKey(data.seatKey);
        setActiveCode(cleanCode);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
      } catch (err) {
        // If stale seatKey failed, clear it and retry once as a fresh player
        if (err.message.includes('凭证')) {
          clearSeatKeyForRoom(cleanCode);
        }
        setErrorBanner(err.message || '加入牌桌失败');
      } finally {
        setBusy(false);
      }
    },
    [playerId, nickname, avatar, syncClock]
  );

  // Automatically enter room when opening an invite link (?room=CODE)
  useEffect(() => {
    if (initialRoomCode && !activeCode && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      handleJoinTable(initialRoomCode, nickname);
    }
  }, [initialRoomCode, activeCode, handleJoinTable, nickname]);

  // Drive AI Bot turns smoothly
  useEffect(() => {
    clearTimeout(botTimerRef.current);
    if (!activeCode || !activeSeatKey || !table || table.status !== 'playing') return undefined;

    const activeSeat = (table.seats || []).find((s) => s.seatIndex === table.activeSeatIndex);
    if (!activeSeat || !activeSeat.isBot) return undefined;

    const seatedHumans = (table.seats || [])
      .filter((s) => !s.isBot)
      .sort((a, b) => a.seatIndex - b.seatIndex);
    const driverUid = seatedHumans.some((h) => h.uid === table.hostId)
      ? table.hostId
      : seatedHumans[0]?.uid;

    if (driverUid !== playerId) return undefined;

    botTimerRef.current = setTimeout(async () => {
      try {
        const data = await apiRequest(`/api/tables/${table.code}/bot-step`, {
          method: 'POST',
          body: { playerId, seatKey: activeSeatKey },
        });
        syncClock(data.serverTime);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
      } catch (err) {
        console.warn('Bot step skipped:', err.message);
      }
    }, 850);

    return () => clearTimeout(botTimerRef.current);
  }, [activeCode, activeSeatKey, playerId, table, syncClock]);

  // Client fallback timeout trigger (~1.1s after server turnDeadline) in case server timer missed
  useEffect(() => {
    clearTimeout(timeoutFallbackRef.current);
    if (!activeCode || !activeSeatKey || !table || table.status !== 'playing') return undefined;
    const activeSeat = (table.seats || []).find((s) => s.seatIndex === table.activeSeatIndex);
    if (!activeSeat || activeSeat.isBot || !table.turnDeadline) return undefined;

    const serverNow = Date.now() + clockOffset;
    const waitMs = Math.max(350, Number(table.turnDeadline) - serverNow + 1100);
    timeoutFallbackRef.current = setTimeout(async () => {
      try {
        const data = await apiRequest(`/api/tables/${table.code}/timeout`, {
          method: 'POST',
          body: { playerId, seatKey: activeSeatKey },
        });
        syncClock(data.serverTime);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
      } catch {
        // Ignore if turn already progressed
      }
    }, waitMs);

    return () => clearTimeout(timeoutFallbackRef.current);
  }, [
    activeCode,
    activeSeatKey,
    playerId,
    table?.code,
    table?.status,
    table?.activeSeatIndex,
    table?.turnDeadline,
    table?.seats,
    clockOffset,
    syncClock,
  ]);

  const handleCreateTable = async (config) => {
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/tables', {
        method: 'POST',
        body: {
          ...config,
          avatar,
          playerId,
        },
      });
      if (data.playerId && data.playerId !== playerId) {
        setPlayerId(data.playerId);
      }
      saveSeatKeyForRoom(data.code, data.seatKey);
      setActiveSeatKey(data.seatKey);
      setActiveCode(data.code);
      if (data.table) setTable(data.table);
      setMyHand(null);
    } catch (err) {
      setErrorBanner(err.message || '创建牌桌失败');
    } finally {
      setBusy(false);
    }
  };

  const handleStartHand = async () => {
    if (!activeCode) return;
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/start`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey },
      });
      syncClock(data.serverTime);
      if (data.table) setTable(data.table);
      if (data.myHand !== undefined) setMyHand(data.myHand);
    } catch (err) {
      setErrorBanner(err.message || '发牌失败');
    } finally {
      setBusy(false);
    }
  };

  const handleAction = useCallback(
    async (action, amount = 0) => {
      if (!activeCode) return;
      setErrorBanner('');
      setBusy(true);
      try {
        const data = await apiRequest(`/api/tables/${activeCode}/action`, {
          method: 'POST',
          body: { playerId, seatKey: activeSeatKey, action, amount },
        });
        syncClock(data.serverTime);
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
      } catch (err) {
        setErrorBanner(err.message || '操作失败');
      } finally {
        setBusy(false);
      }
    },
    [activeCode, playerId, activeSeatKey, syncClock]
  );

  const handleUseTimebank = useCallback(async () => {
    if (!activeCode || !activeSeatKey) return false;
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/timebank`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey },
      });
      syncClock(data.serverTime);
      if (data.table) setTable(data.table);
      return true;
    } catch (err) {
      setErrorBanner(err.message || '使用加时卡失败');
      return false;
    } finally {
      setBusy(false);
    }
  }, [activeCode, playerId, activeSeatKey, syncClock]);

  const handleBotManage = async (mode) => {
    if (!activeCode) return;
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/bots`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey, mode },
      });
      if (data.table) setTable(data.table);
    } catch (err) {
      setErrorBanner(err.message || '管理 AI 失败');
    } finally {
      setBusy(false);
    }
  };

  const handleRebuy = async (amount) => {
    if (!activeCode) return;
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/rebuy`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey, amount },
      });
      if (data.table) setTable(data.table);
    } catch (err) {
      setErrorBanner(err.message || '补充筹码失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!activeCode) return;
    const codeToLeave = activeCode;
    const keyToLeave = activeSeatKey;
    setErrorBanner('');
    setBusy(true);
    setActiveCode('');
    setActiveSeatKey('');
    setTable(null);
    setMyHand(null);
    setMessages([]);
    clearSeatKeyForRoom(codeToLeave);
    try {
      await apiRequest(`/api/tables/${codeToLeave}/leave`, {
        method: 'POST',
        body: { playerId, seatKey: keyToLeave },
      });
    } catch (err) {
      setErrorBanner(err.message || '离开牌桌失败');
    } finally {
      setBusy(false);
    }
  };

  const handleUseWishCard = useCallback(
    async (cardType, payload = {}) => {
      if (!activeCode || !activeSeatKey) return null;
      setErrorBanner('');
      setBusy(true);
      try {
        const data = await apiRequest(`/api/tables/${activeCode}/wish`, {
          method: 'POST',
          body: {
            playerId,
            seatKey: activeSeatKey,
            cardType,
            ...payload,
          },
        });
        if (data.table) setTable(data.table);
        if (data.myHand !== undefined) setMyHand(data.myHand);
        return data.reveal || null;
      } catch (err) {
        setErrorBanner(err.message || '发动许愿卡失败');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [activeCode, playerId, activeSeatKey]
  );

  const handleResetWishes = useCallback(async () => {
    if (!activeCode || !activeSeatKey) return;
    setErrorBanner('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/reset-wishes`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey },
      });
      if (data.table) setTable(data.table);
    } catch (err) {
      setErrorBanner(err.message || '重置许愿卡失败');
    } finally {
      setBusy(false);
    }
  }, [activeCode, playerId, activeSeatKey]);

  const handleRollWinnerDice = useCallback(
    async (diceId, betType, targetNumber = null) => {
      if (!activeCode || !activeSeatKey) return null;
      setErrorBanner('');
      setBusy(true);
      try {
        const data = await apiRequest(`/api/tables/${activeCode}/dice-roll`, {
          method: 'POST',
          body: {
            playerId,
            seatKey: activeSeatKey,
            diceId,
            betType,
            targetNumber,
          },
        });
        if (data.table) setTable(data.table);
        return data.result || null;
      } catch (err) {
        setErrorBanner(err.message || '摇骰子失败');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [activeCode, playerId, activeSeatKey]
  );

  const handleAskAiCoach = useCallback(async () => {
    if (!activeCode || !activeSeatKey) return { error: '请先加入牌桌' };
    try {
      const data = await apiRequest(`/api/tables/${activeCode}/ai-coach`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey },
      });
      syncClock(data.serverTime);
      return { analysis: data.analysis || null };
    } catch (err) {
      return { error: err.message || 'AI 教练暂时不可用' };
    }
  }, [activeCode, playerId, activeSeatKey, syncClock]);

  const handleSendMessage = async (text, kind = 'chat') => {
    if (!activeCode || !activeSeatKey) return;
    try {
      await apiRequest(`/api/tables/${activeCode}/messages`, {
        method: 'POST',
        body: { playerId, seatKey: activeSeatKey, text, kind },
      });
    } catch (err) {
      setErrorBanner(err.message || '消息发送失败');
    }
  };

  const handleSaveProfile = useCallback(
    async ({ nickname: nextName, avatar: nextAvatar }) => {
      const cleanName = String(nextName || '').trim().slice(0, 20);
      if (cleanName) {
        setNickname(cleanName);
        saveNickname(cleanName);
      }
      setAvatar(nextAvatar || '');
      saveAvatar(nextAvatar || '');

      if (activeCode && activeSeatKey) {
        setErrorBanner('');
        setBusy(true);
        try {
          const payload = {
            playerId,
            seatKey: activeSeatKey,
            avatar: nextAvatar || '',
          };
          if (cleanName) payload.nickname = cleanName;
          const data = await apiRequest(`/api/tables/${activeCode}/profile`, {
            method: 'POST',
            body: payload,
          });
          if (data.table) setTable(data.table);
          return true;
        } catch (err) {
          setErrorBanner(err.message || '修改资料失败');
          return false;
        } finally {
          setBusy(false);
        }
      }
      return true;
    },
    [activeCode, activeSeatKey, playerId]
  );

  const bgHeat = useMemo(() => {
    if (!table) return 0;
    if (table.status === 'showdown') return 0.72;
    if ((table.seats || []).some((s) => s.inHand && s.allIn && !s.folded)) return 0.85;
    if (table.street === 'river') return 0.35;
    return 0;
  }, [table]);

  useEffect(() => {
    if (!errorBanner) return undefined;
    const t = setTimeout(() => setErrorBanner(''), 4000);
    return () => clearTimeout(t);
  }, [errorBanner]);

  const inTable = Boolean(table && activeCode);
  const pseudoUser = useMemo(() => ({ uid: playerId }), [playerId]);
  const myActiveSeat = useMemo(
    () => (table?.seats || []).find((s) => s.uid === playerId) || null,
    [table?.seats, playerId]
  );
  const effectiveName = myActiveSeat?.name || nickname || '设置昵称';
  const effectiveAvatar = myActiveSeat ? myActiveSeat.avatar || '' : avatar;

  return (
    <div className={`app-root ${inTable ? 'is-in-table' : ''}`}>
      <SwirlBackground heat={bgHeat} crtEnabled={crtEnabled} />

      {/* Top Navigation Bar (shown in Lobby; in-table uses unified WePoker-style minimal top strip) */}
      {!inTable && (
        <header className="top-bar">
          <div className="top-bar-brand">
            <span className="brand-chip">♠</span>
            <span className="brand-title">JOKER HOLD&apos;EM</span>
          </div>

          <div className="top-bar-actions">
            <button
              id="btn-top-profile"
              type="button"
              className="btn-top-toggle btn-top-profile"
              onClick={() => {
                sfx.playButton();
                setShowProfileModal(true);
              }}
              title="点击修改头像与名称"
            >
              <span className="top-profile-avatar">
                {isImageAvatar(effectiveAvatar) ? (
                  <img src={effectiveAvatar} alt={effectiveName} />
                ) : effectiveAvatar ? (
                  <span>{effectiveAvatar}</span>
                ) : (
                  <span>{effectiveName[0] || '牌'}</span>
                )}
              </span>
              <span className="top-profile-name">{effectiveName}</span>
              <Pencil size={11} className="top-profile-pencil" />
            </button>

            <button
              type="button"
              className={`btn-top-toggle ${!muted ? 'is-on' : ''}`}
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                sfx.setMuted(nextMuted);
                if (!nextMuted) sfx.playButton();
              }}
              title="开关音效"
              aria-label="开关音效"
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <button
              type="button"
              className="btn-top-toggle"
              onClick={() => {
                sfx.playButton();
                setShowRankings(true);
              }}
              title="牌型大小表"
            >
              <BookOpen size={15} />
              <span className="top-toggle-label">牌型</span>
            </button>
          </div>
        </header>
      )}

      {/* Error Banner (tap anywhere to dismiss) */}
      {errorBanner && (
        <div
          className="alert-banner"
          role="alert"
          onClick={() => setErrorBanner('')}
          title="点击消除提示"
        >
          <span>{errorBanner}</span>
          <div className="alert-actions">
            <button
              type="button"
              className="btn-dismiss"
              onClick={(e) => {
                e.stopPropagation();
                setErrorBanner('');
              }}
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {inTable ? (
        <PokerTableView
          user={pseudoUser}
          table={table}
          myHand={myHand}
          messages={messages}
          fourColor={fourColor}
          crtEnabled={crtEnabled}
          muted={muted}
          busy={busy}
          onToggleFourColor={() => setFourColor((v) => !v)}
          onToggleCrt={() => setCrtEnabled((v) => !v)}
          onToggleMute={() => {
            const nextMuted = !muted;
            setMuted(nextMuted);
            sfx.setMuted(nextMuted);
            if (!nextMuted) sfx.playButton();
          }}
          onOpenRankings={() => setShowRankings(true)}
          onAction={handleAction}
          onStartHand={handleStartHand}
          onBotManage={handleBotManage}
          onRebuy={handleRebuy}
          onLeave={handleLeave}
          onSendMessage={handleSendMessage}
          onUseWishCard={handleUseWishCard}
          onUseTimebank={handleUseTimebank}
          onResetWishes={handleResetWishes}
          onRollWinnerDice={handleRollWinnerDice}
          onAskAiCoach={handleAskAiCoach}
          onOpenProfile={() => setShowProfileModal(true)}
          clockOffset={clockOffset}
        />
      ) : (
        <LobbyView
          nickname={nickname}
          avatar={avatar}
          onNicknameChange={handleNicknameChange}
          onOpenProfile={() => setShowProfileModal(true)}
          publicTables={publicTables}
          fourColor={fourColor}
          busy={busy}
          onCreateTable={handleCreateTable}
          onJoinTable={handleJoinTable}
          initialRoomCode={initialRoomCode}
        />
      )}

      {showRankings && (
        <HandRankingsModal onClose={() => setShowRankings(false)} fourColor={fourColor} />
      )}

      {showProfileModal && (
        <ProfileModal
          currentName={myActiveSeat?.name || nickname}
          currentAvatar={effectiveAvatar}
          inTable={inTable}
          busy={busy}
          onSave={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}
