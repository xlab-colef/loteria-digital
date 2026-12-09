import { useState, type DragEvent } from "react";
import type { CardDefinition } from "@loteria/shared";

interface LoteriaCardProps {
  card: CardDefinition;
  marked?: boolean;
  isCurrentCard?: boolean;
  isWinningCell?: boolean;
  showSpanish?: boolean;
  interactive?: boolean;
  invalidFlash?: boolean;
  onToggle?: (cardId: string) => void;
  onDropBean?: (cardId: string) => void;
}

export function LoteriaCard({
  card,
  marked = false,
  isCurrentCard = false,
  isWinningCell = false,
  showSpanish = false,
  interactive = false,
  invalidFlash = false,
  onToggle,
  onDropBean
}: LoteriaCardProps) {
  const [dragOver, setDragOver] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    e.preventDefault();
    if (!dragOver) setDragOver(true);
  };

  const handleDragLeave = () => {
    if (dragOver) setDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    e.preventDefault();
    setDragOver(false);
    if (onDropBean) {
      onDropBean(card.id);
    } else {
      onToggle?.(card.id);
    }
  };

  const classes = [
    "loteria-card",
    `accent-${card.accent}`,
    marked ? "is-marked" : "",
    isCurrentCard ? "is-current" : "",
    isWinningCell ? "is-winning" : "",
    dragOver ? "is-drag-over" : "",
    invalidFlash ? "is-invalid" : ""
  ]
    .filter(Boolean)
    .join(" ");

  const label = `${card.zapotec}, ${card.spanish}, número ${card.number}${
    marked ? ", marcada con frijol" : ""
  }`;

  if (!interactive) {
    return (
      <article className={classes} aria-label={label}>
        <span className="card-number">{card.number}</span>
        <div className="card-art-frame">
          <img src={card.image} alt={card.alt} loading="eager" />
        </div>
        <div className="card-caption">
          <span className="card-zapotec" lang="zap">
            {card.zapotec}
          </span>
          {showSpanish && (
            <span className="card-spanish">{card.spanish}</span>
          )}
        </div>
      </article>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      aria-pressed={marked}
      aria-label={label}
      onClick={() => onToggle?.(card.id)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <span className="card-number">{card.number}</span>
      <div className="card-art-frame">
        <img src={card.image} alt={card.alt} loading="eager" />
      </div>
      <div className="card-caption">
        <span className="card-zapotec" lang="zap">
          {card.zapotec}
        </span>
        {showSpanish && (
          <span className="card-spanish">{card.spanish}</span>
        )}
      </div>
      {marked && (
        <span className="bean-marker" aria-hidden="true">
          <img src="/cards/frijol-token.svg" alt="" />
        </span>
      )}
    </button>
  );
}
