import { Bot, Crown, WifiOff, X } from "lucide-react";
import type { PlayerPublicState } from "@loteria/shared";

interface OpponentMiniBoardProps {
  player: PlayerPublicState;
  canRemoveBot?: boolean;
  onRemoveBot?: (botId: string) => void;
}

export function OpponentMiniBoard({
  player,
  canRemoveBot = false,
  onRemoveBot
}: OpponentMiniBoardProps) {
  const markedSet = new Set(player.marks);

  return (
    <article
      className={`opponent-card accent-border-${player.accent} ${
        !player.connected && !player.isBot ? "is-offline" : ""
      }`}
      aria-label={`Tablero de ${player.name}: ${player.marksCount} de 16 cartas marcadas`}
    >
      <header className="opponent-header">
        <div className="opponent-identity">
          {player.isHost && (
            <Crown size={14} aria-label="Anfitrión" className="icon-gold" />
          )}
          {player.isBot && (
            <Bot size={14} aria-label="Jugador automático" className="icon-indigo" />
          )}
          {!player.connected && !player.isBot && (
            <WifiOff size={14} aria-label="Desconectado" className="icon-muted" />
          )}
          <span className="opponent-name">{player.name}</span>
        </div>

        <div className="opponent-meta">
          <span className="opponent-score">{player.marksCount}/16</span>
          {canRemoveBot && player.isBot && (
            <button
              type="button"
              className="btn-icon-xs"
              aria-label={`Quitar a ${player.name}`}
              onClick={() => onRemoveBot?.(player.id)}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </header>

      <div className="mini-board-grid" role="presentation">
        {player.board.map((cardId, idx) => {
          const isMarked = markedSet.has(cardId);
          return (
            <div
              key={`${player.id}-${idx}`}
              className={`mini-cell ${isMarked ? "is-marked" : ""}`}
            >
              {isMarked && (
                <img
                  src="/cards/frijol-token.svg"
                  alt=""
                  className="mini-bean"
                />
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}
