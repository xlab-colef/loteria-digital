import { useEffect, useRef } from "react";
import { RotateCcw, Trophy } from "lucide-react";
import type { WinnerInfo } from "@loteria/shared";
import { MitlaFret } from "./MitlaFret";

interface WinnerDialogProps {
  winner: WinnerInfo | null;
  isMe: boolean;
  isHost: boolean;
  onRematch: () => void;
  onDismiss: () => void;
}

const MODE_LABELS: Record<WinnerInfo["mode"], string> = {
  line: "Línea ganadora",
  corners: "Cuatro esquinas",
  full: "Tabla llena"
};

export function WinnerDialog({
  winner,
  isMe,
  isHost,
  onRematch,
  onDismiss
}: WinnerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (winner && !el.open) {
      el.showModal();
    } else if (!winner && el.open) {
      el.close();
    }
  }, [winner]);

  return (
    <dialog
      ref={dialogRef}
      className="zapotec-dialog winner-dialog"
      aria-labelledby="winner-dialog-title"
      onClose={onDismiss}
    >
      <div className="winner-crest">
        <Trophy size={36} className="icon-gold" />
      </div>
      <h1 id="winner-dialog-title">¡Lotería!</h1>
      <MitlaFret className="winner-fret" />

      {winner && (
        <div className="winner-body">
          <p className="winner-headline">
            {isMe
              ? "¡Felicidades! Ganaste la partida."
              : `${winner.playerName} cantó Lotería y ganó la ronda.`}
          </p>
          <p className="winner-sub">
            Patrón verificado: <strong>{MODE_LABELS[winner.mode]}</strong>
          </p>
        </div>
      )}

      <div className="dialog-actions">
        <button type="button" className="btn-secondary" onClick={onDismiss}>
          Ver tableros
        </button>
        {isHost && (
          <button
            type="button"
            className="btn-primary"
            autoFocus
            onClick={() => {
              onRematch();
              onDismiss();
            }}
          >
            <RotateCcw size={16} />
            Nueva ronda
          </button>
        )}
      </div>
    </dialog>
  );
}
