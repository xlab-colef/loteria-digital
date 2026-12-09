import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  HelpCircle,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX
} from "lucide-react";
import {
  CARD_BY_ID,
  findWinningPattern,
  type ClientToServerEvents,
  type DrawIntervalSec,
  type RoomState,
  type ServerToClientEvents,
  type WinMode
} from "@loteria/shared";
import { CantorPanel } from "./components/CantorPanel";
import { LobbyScreen } from "./components/LobbyScreen";
import { LoteriaCard } from "./components/LoteriaCard";
import { MitlaFret } from "./components/MitlaFret";
import { OpponentMiniBoard } from "./components/OpponentMiniBoard";
import { RulesDialog } from "./components/RulesDialog";
import { WinnerDialog } from "./components/WinnerDialog";
import { ZapotecBackdrop } from "./components/ZapotecBackdrop";
import { soundEngine } from "./utils/sound";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const WIN_MODE_LABELS: Record<WinMode, string> = {
  line: "Cualquier línea",
  corners: "Cuatro esquinas",
  full: "Tabla llena"
};

export function App() {
  const urlParams = useMemo(
    () => new URLSearchParams(window.location.search),
    []
  );
  const initialRoomCode = useMemo(
    () => (urlParams.get("sala") || "").toUpperCase(),
    [urlParams]
  );

  const socketRef = useRef<TypedSocket | null>(null);
  const lastDrawnRef = useRef<string | null>(null);

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [learnMode, setLearnMode] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [winnerDismissed, setWinnerDismissed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [invalidCardId, setInvalidCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    kind: "info" | "warning" | "error" | "success";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (kind: "info" | "warning" | "error" | "success", message: string) => {
      const id = Date.now();
      setToast({ id, kind, message });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const socket: TypedSocket = io({
      transports: ["polling", "websocket"]
    });
    socketRef.current = socket;

    socket.on("connect_error", () => {
      showToast("error", "Sin conexión con la mesa. Reintentando...");
    });

    socket.on("room:state", (nextState) => {
      setRoomState(nextState);
      if (nextState.phase !== "finished") {
        setWinnerDismissed(false);
      }

      if (
        nextState.phase === "playing" &&
        nextState.currentCardId &&
        nextState.currentCardId !== lastDrawnRef.current
      ) {
        lastDrawnRef.current = nextState.currentCardId;
        soundEngine.playCardDraw();
        const card = CARD_BY_ID.get(nextState.currentCardId);
        if (card) {
          soundEngine.speakCard(card.zapotec, card.spanish, false);
        }
      }

      if (nextState.phase === "finished" && nextState.winner) {
        soundEngine.playVictory();
      }
      if (nextState.phase === "waiting") {
        lastDrawnRef.current = null;
      }
    });

    socket.on("game:notice", (notice) => {
      showToast(notice.kind, notice.message);
    });

    // Auto-reconnect if returning to an existing ?sala=CODE session
    if (initialRoomCode) {
      const savedRaw = sessionStorage.getItem(
        `loteria-session-${initialRoomCode}`
      );
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw) as {
            name: string;
            sessionToken: string;
          };
          socket.emit(
            "room:join",
            {
              roomId: initialRoomCode,
              name: saved.name,
              sessionToken: saved.sessionToken
            },
            (res) => {
              if (res.ok && res.playerId) {
                setMyPlayerId(res.playerId);
              }
            }
          );
        } catch {
          // Ignore malformed session entry
        }
      }
    }

    return () => {
      socket.disconnect();
    };
  }, [initialRoomCode, showToast]);

  const handleJoin = (roomId: string, name: string) => {
    const socket = socketRef.current;
    if (!socket) return;
    setJoining(true);
    setJoinError(null);

    const savedRaw = sessionStorage.getItem(`loteria-session-${roomId}`);
    let sessionToken: string | undefined;
    if (savedRaw) {
      try {
        sessionToken = (JSON.parse(savedRaw) as { sessionToken?: string })
          .sessionToken;
      } catch {
        sessionToken = undefined;
      }
    }

    socket.emit("room:join", { roomId, name, sessionToken }, (res) => {
      setJoining(false);
      if (!res.ok || !res.playerId || !res.roomId) {
        setJoinError(res.error || "No se pudo entrar a la sala.");
        return;
      }
      setMyPlayerId(res.playerId);
      if (res.sessionToken) {
        sessionStorage.setItem(
          `loteria-session-${res.roomId}`,
          JSON.stringify({ name, sessionToken: res.sessionToken })
        );
      }
      const nextUrl = `${window.location.pathname}?sala=${encodeURIComponent(
        res.roomId
      )}`;
      window.history.replaceState({}, "", nextUrl);
    });
  };

  const me = useMemo(() => {
    if (!roomState || !myPlayerId) return null;
    return roomState.players.find((p) => p.id === myPlayerId) ?? null;
  }, [roomState, myPlayerId]);

  const opponents = useMemo(() => {
    if (!roomState) return [];
    return roomState.players.filter((p) => p.id !== myPlayerId);
  }, [roomState, myPlayerId]);

  const myWinReadyPattern = useMemo(() => {
    if (!roomState || !me || roomState.phase !== "playing") return null;
    return findWinningPattern(me.board, me.marks, roomState.config.winMode);
  }, [roomState, me]);

  const handleActionAck = useCallback(
    (res?: { ok: boolean; reason?: string }) => {
      if (res && !res.ok && res.reason) {
        showToast("warning", res.reason);
      }
    },
    [showToast]
  );

  const handleToggleMark = (cardId: string) => {
    const socket = socketRef.current;
    if (!socket || !roomState || roomState.phase !== "playing") return;

    socket.emit("game:toggleMark", { cardId }, (res) => {
      if (!res.ok) {
        soundEngine.playInvalid();
        setInvalidCardId(cardId);
        setTimeout(() => {
          setInvalidCardId((prev) => (prev === cardId ? null : prev));
        }, 420);
        if (res.reason) showToast("warning", res.reason);
      } else {
        soundEngine.playBeanPlace();
      }
    });
  };

  const handleClaimLoteria = () => {
    socketRef.current?.emit("game:claimLoteria", (res) => {
      if (!res.ok && res.reason) {
        soundEngine.playInvalid();
        showToast("warning", res.reason);
      }
    });
  };

  const handleCopyInvite = async () => {
    if (!roomState) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?sala=${encodeURIComponent(
      roomState.roomId
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast("success", "Enlace de la sala copiado al portapapeles.");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast("info", `Comparte el código de sala: ${roomState.roomId}`);
    }
  };

  if (!roomState || !me) {
    return (
      <LobbyScreen
        initialRoomCode={initialRoomCode}
        initialName=""
        joining={joining}
        error={joinError}
        onJoin={handleJoin}
      />
    );
  }

  const myMarksSet = new Set(me.marks);
  const winningCellsSet = new Set(
    roomState.winner && roomState.winner.playerId === me.id
      ? roomState.winner.winningPattern
      : []
  );

  return (
    <div className="app-shell">
      <ZapotecBackdrop />
      <a href="#main-board" className="skip-link visually-hidden">
        Ir al tablero principal
      </a>

      <header className="topbar">
        <div className="topbar-brand">
          <h1>Lotería Zapoteca</h1>
          <div className="room-pill">
            <span>Sala</span>
            <strong>{roomState.roomId}</strong>
            <button
              type="button"
              className="btn-copy"
              onClick={handleCopyInvite}
              aria-label="Copiar enlace de invitación"
            >
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedLink ? "Copiado" : "Invitar"}</span>
            </button>
          </div>
        </div>

        <nav className="topbar-controls" aria-label="Opciones de mesa">
          <button
            type="button"
            className={`btn-toggle ${learnMode ? "is-on" : ""}`}
            aria-pressed={learnMode}
            onClick={() => setLearnMode((v) => !v)}
          >
            <BookOpen size={15} />
            <span>Español</span>
          </button>

          <button
            type="button"
            className={`btn-toggle ${soundEnabled ? "is-on" : ""}`}
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled((v) => !v)}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>Sonido</span>
          </button>

          <button
            type="button"
            className="btn-toggle"
            onClick={() => setRulesOpen(true)}
          >
            <HelpCircle size={15} />
            <span>Cómo ganar</span>
          </button>
        </nav>
      </header>

      <MitlaFret className="topbar-fret" />

      {toast && (
        <div
          className={`toast-banner toast-${toast.kind}`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}

      <div className="tabletop-grid">
        {/* ZONA IZQUIERDA: REGLA ACTIVA + OPONENTES */}
        <aside className="opponents-pane" aria-label="Reglas y oponentes">
          <section className="rule-banner">
            <span className="banner-kicker">Meta de la ronda</span>
            <h2>{WIN_MODE_LABELS[roomState.config.winMode]}</h2>
            <p>
              {roomState.config.intervalSec === 0
                ? "Canto manual del anfitrión"
                : `Carta cada ${roomState.config.intervalSec}s`}
            </p>
          </section>

          <section className="opponents-section">
            <div className="section-heading">
              <h2>Oponentes</h2>
              <span>{opponents.length}/4</span>
            </div>

            {opponents.length === 0 ? (
              <div className="empty-opponents">
                <p>Aún no hay otros jugadores en la mesa.</p>
                {me.isHost && roomState.phase === "waiting" && (
                  <button
                    type="button"
                    className="btn-secondary btn-full"
                    onClick={() =>
                      socketRef.current?.emit("room:addBot", handleActionAck)
                    }
                  >
                    <Bot size={16} />
                    Agregar bot
                  </button>
                )}
              </div>
            ) : (
              <div className="opponents-list">
                {opponents.map((player) => (
                  <OpponentMiniBoard
                    key={player.id}
                    player={player}
                    canRemoveBot={
                      me.isHost && roomState.phase === "waiting"
                    }
                    onRemoveBot={(botId) =>
                      socketRef.current?.emit(
                        "room:removeBot",
                        { botId },
                        handleActionAck
                      )
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </aside>

        {/* ZONA CENTRAL: MI TABLA 4x4 */}
        <main id="main-board" className="board-pane" tabIndex={-1}>
          <div className="board-toolbar">
            <div className="player-status">
              <span className="player-tag">Tu tabla</span>
              <strong>{me.name}</strong>
              <span className="marks-badge">{me.marksCount}/16 frijoles</span>
            </div>

            <div className="board-actions">
              {roomState.phase === "waiting" && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    socketRef.current?.emit(
                      "game:shuffleMyBoard",
                      handleActionAck
                    )
                  }
                >
                  <Shuffle size={15} />
                  Cambiar tabla
                </button>
              )}

              {roomState.phase === "playing" && (
                <button
                  type="button"
                  className={`btn-loteria ${
                    myWinReadyPattern ? "is-ready" : ""
                  }`}
                  onClick={handleClaimLoteria}
                >
                  <Sparkles size={17} />
                  ¡Lotería!
                </button>
              )}

              {roomState.phase === "finished" && me.isHost && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    socketRef.current?.emit("game:rematch", handleActionAck)
                  }
                >
                  <RotateCcw size={15} />
                  Nueva ronda
                </button>
              )}
            </div>
          </div>

          {/* Controles de sala de espera para anfitrión */}
          {roomState.phase === "waiting" && (
            <section
              className="waiting-panel"
              aria-label="Configuración de partida"
            >
              {me.isHost ? (
                <div className="host-controls">
                  <div className="control-field">
                    <label htmlFor="cfg-winmode">Modo de victoria</label>
                    <select
                      id="cfg-winmode"
                      value={roomState.config.winMode}
                      onChange={(e) =>
                        socketRef.current?.emit(
                          "room:updateConfig",
                          { winMode: e.target.value as WinMode },
                          handleActionAck
                        )
                      }
                    >
                      <option value="line">Cualquier línea (4)</option>
                      <option value="corners">Cuatro esquinas</option>
                      <option value="full">Tabla llena (16)</option>
                    </select>
                  </div>

                  <div className="control-field">
                    <label htmlFor="cfg-speed">Ritmo del cantor</label>
                    <select
                      id="cfg-speed"
                      value={roomState.config.intervalSec}
                      onChange={(e) =>
                        socketRef.current?.emit(
                          "room:updateConfig",
                          {
                            intervalSec: Number(
                              e.target.value
                            ) as DrawIntervalSec
                          },
                          handleActionAck
                        )
                      }
                    >
                      <option value={3}>Rápido (3 seg)</option>
                      <option value={5}>Clásico (5 seg)</option>
                      <option value={8}>Tranquilo (8 seg)</option>
                      <option value={0}>Manual (anfitrión canta)</option>
                    </select>
                  </div>

                  <div className="host-buttons">
                    {roomState.players.length < 5 && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          socketRef.current?.emit(
                            "room:addBot",
                            handleActionAck
                          )
                        }
                      >
                        <Bot size={16} />
                        + Bot
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() =>
                        socketRef.current?.emit("game:start", handleActionAck)
                      }
                    >
                      <Play size={16} />
                      Iniciar partida
                    </button>
                  </div>
                </div>
              ) : (
                <p className="waiting-guest-note">
                  Esperando a que el anfitrión inicie la partida. Mientras
                  tanto puedes cambiar tu tabla.
                </p>
              )}
            </section>
          )}

          {/* Cuadrícula 4x4 del jugador */}
          <section className="tabla-frame" aria-label="Cartas de tu tabla">
            <div className="tabla-grid">
              {me.board.map((cardId, idx) => {
                const card = CARD_BY_ID.get(cardId);
                if (!card) return null;
                const isMarked = myMarksSet.has(cardId);
                const isCurrent =
                  roomState.phase === "playing" &&
                  roomState.currentCardId === cardId;
                return (
                  <LoteriaCard
                    key={`${cardId}-${idx}`}
                    card={card}
                    marked={isMarked}
                    isCurrentCard={isCurrent}
                    isWinningCell={winningCellsSet.has(idx)}
                    showSpanish={learnMode}
                    interactive={roomState.phase === "playing"}
                    invalidFlash={invalidCardId === cardId}
                    onToggle={handleToggleMark}
                    onDropBean={handleToggleMark}
                  />
                );
              })}
            </div>
          </section>
        </main>

        {/* ZONA DERECHA: CANTOR Y CARTA EN JUEGO */}
        <CantorPanel
          phase={roomState.phase}
          currentCardId={roomState.currentCardId}
          drawnHistory={roomState.drawnHistory}
          remainingCount={roomState.remainingCount}
          totalCards={roomState.totalCards}
          nextDrawAt={roomState.nextDrawAt}
          intervalSec={roomState.config.intervalSec}
          isHost={me.isHost}
          showSpanish={learnMode}
          onDrawNext={() =>
            socketRef.current?.emit("game:drawNext", handleActionAck)
          }
        />
      </div>

      <RulesDialog
        open={rulesOpen}
        currentMode={roomState.config.winMode}
        onClose={() => setRulesOpen(false)}
      />

      <WinnerDialog
        winner={winnerDismissed ? null : roomState.winner}
        isMe={roomState.winner?.playerId === me.id}
        isHost={me.isHost}
        onRematch={() =>
          socketRef.current?.emit("game:rematch", handleActionAck)
        }
        onDismiss={() => setWinnerDismissed(true)}
      />
    </div>
  );
}
