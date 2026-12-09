import { useEffect, useState, type DragEvent } from "react";
import { SkipForward, Volume2 } from "lucide-react";
import { CARD_BY_ID, type DrawIntervalSec, type RoomPhase } from "@loteria/shared";
import { soundEngine } from "../utils/sound";

interface CantorPanelProps {
  phase: RoomPhase;
  currentCardId: string | null;
  drawnHistory: string[];
  remainingCount: number;
  totalCards: number;
  nextDrawAt: number | null;
  intervalSec: DrawIntervalSec;
  isHost: boolean;
  showSpanish: boolean;
  onDrawNext: () => void;
}

export function CantorPanel({
  phase,
  currentCardId,
  drawnHistory,
  remainingCount,
  totalCards,
  nextDrawAt,
  intervalSec,
  isHost,
  showSpanish,
  onDrawNext
}: CantorPanelProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [progressPct, setProgressPct] = useState<number>(0);

  const currentCard = currentCardId ? CARD_BY_ID.get(currentCardId) ?? null : null;

  useEffect(() => {
    if (!nextDrawAt || intervalSec === 0 || phase !== "playing") {
      setSecondsLeft(0);
      setProgressPct(0);
      return;
    }

    const totalMs = intervalSec * 1000;
    const tick = () => {
      const rem = Math.max(0, nextDrawAt - Date.now());
      setSecondsLeft(Math.ceil(rem / 1000));
      setProgressPct(Math.min(100, Math.max(0, ((totalMs - rem) / totalMs) * 100)));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [nextDrawAt, intervalSec, phase]);

  const recentCards = drawnHistory
    .slice(0, -1)
    .slice(-5)
    .reverse()
    .map((id) => CARD_BY_ID.get(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const handleBeanDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData("text/plain", "frijol");
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside className="cantor-panel" aria-label="Carta en juego y mazo">
      <div className="cantor-header">
        <div>
          <span className="cantor-kicker">Cantor</span>
          <h2 className="cantor-title">Carta en juego</h2>
        </div>
        <span className="deck-counter">
          {drawnHistory.length}/{totalCards}
        </span>
      </div>

      {currentCard ? (
        <div className="stage-card-wrap">
          <article
            key={currentCard.id}
            className={`stage-card accent-${currentCard.accent}`}
            aria-live="polite"
          >
            <div className="stage-card-top">
              <span className="stage-number">#{currentCard.number}</span>
              <button
                type="button"
                className="btn-pronounce"
                aria-label={`Escuchar pronunciación de ${currentCard.zapotec}`}
                onClick={() =>
                  soundEngine.speakCard(
                    currentCard.zapotec,
                    currentCard.spanish,
                    showSpanish
                  )
                }
              >
                <Volume2 size={16} />
              </button>
            </div>

            <div className="stage-art">
              <img src={currentCard.image} alt={currentCard.alt} />
            </div>

            <div className="stage-footer">
              <p className="stage-zapotec" lang="zap">
                {currentCard.zapotec}
              </p>
              {showSpanish && (
                <>
                  <p className="stage-spanish">{currentCard.spanish}</p>
                  <p className="stage-note">{currentCard.culturalNote}</p>
                </>
              )}
            </div>
          </article>
        </div>
      ) : (
        <div className="stage-placeholder">
          <div className="stage-back-pattern">
            <span>Lotería</span>
            <small>Zapoteca</small>
          </div>
          <p>
            {phase === "waiting"
              ? "Esperando al anfitrión para cantar la primera carta."
              : "Mazo completado."}
          </p>
        </div>
      )}

      {/* Progreso hacia carta siguiente */}
      {phase === "playing" && (
        <div className="next-card-box">
          {intervalSec > 0 && nextDrawAt ? (
            <>
              <div className="next-card-row">
                <span>Carta siguiente</span>
                <strong>{secondsLeft}s</strong>
              </div>
              <div
                className="countdown-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progressPct)}
                aria-label="Tiempo para la siguiente carta"
              >
                <div
                  className="countdown-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </>
          ) : (
            <div className="next-card-row">
              <span>Modo cantor manual</span>
              <strong>{remainingCount} restantes</strong>
            </div>
          )}

          {isHost && remainingCount > 0 && (
            <button
              type="button"
              className="btn-secondary btn-full"
              onClick={onDrawNext}
            >
              <SkipForward size={16} />
              Cantar siguiente carta
            </button>
          )}
        </div>
      )}

      {/* Platito de frijoles arrastrable + tip de clic */}
      <div className="bean-tray">
        <div
          className="bean-bowl"
          draggable
          onDragStart={handleBeanDragStart}
          title="Arrastra un frijol o haz clic directo en tu carta"
        >
          <img src="/cards/frijol-token.svg" alt="Frijol para marcar" />
        </div>
        <div className="bean-tray-copy">
          <strong>Pon tu frijol</strong>
          <span>Toca la carta o arrastra desde el platito</span>
        </div>
      </div>

      {/* Historial reciente */}
      {recentCards.length > 0 && (
        <div className="history-strip">
          <h3>Cartas anteriores</h3>
          <ul>
            {recentCards.map((c) => (
              <li key={c.id} className="history-chip">
                <img src={c.image} alt="" />
                <span lang="zap">{c.zapotec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
