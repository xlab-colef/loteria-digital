import { useState, type FormEvent } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import { ZAPOTEC_DECK } from "@loteria/shared";
import { MitlaFret } from "./MitlaFret";
import { ZapotecBackdrop } from "./ZapotecBackdrop";

interface LobbyScreenProps {
  initialRoomCode: string;
  initialName: string;
  joining: boolean;
  error: string | null;
  onJoin: (roomId: string, name: string) => void;
}

const PREVIEW_CARDS = [
  ZAPOTEC_DECK[0],  // Guchachi'
  ZAPOTEC_DECK[9],  // Biulú
  ZAPOTEC_DECK[17]  // Bidaani'
];

export function LobbyScreen({
  initialRoomCode,
  initialName,
  joining,
  error,
  onJoin
}: LobbyScreenProps) {
  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [mode, setMode] = useState<"create" | "join">(
    initialRoomCode ? "join" : "create"
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || "Jugador";
    if (mode === "create") {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let generated = "";
      for (let i = 0; i < 5; i++) {
        generated += chars[Math.floor(Math.random() * chars.length)];
      }
      onJoin(generated, cleanName);
    } else {
      onJoin(roomCode.trim().toUpperCase(), cleanName);
    }
  };

  return (
    <main className="lobby-shell">
      <ZapotecBackdrop />
      <div className="lobby-layout">
        <section className="lobby-story">
          <div className="brand-crest">
            <span className="crest-subtitle">Oaxaca · Juego de Mesa Tradicional</span>
            <h1>Lotería Zapoteca</h1>
            <MitlaFret className="crest-fret" />
          </div>

          <p className="lobby-lead">
            Reúne a tu mesa en línea, escucha el canto de las cartas en
            zapoteco, coloca tus frijoles sobre tu tabla y sigue el avance de
            tus oponentes en tiempo real.
          </p>

          <div className="preview-fan" aria-label="Cartas de muestra del mazo">
            {PREVIEW_CARDS.map((card, i) => (
              <figure key={card.id} className={`fan-card fan-card-${i}`}>
                <span className="fan-num">{card.number}</span>
                <img src={card.image} alt={card.alt} />
                <figcaption>
                  <strong lang="zap">{card.zapotec}</strong>
                  <span>{card.spanish}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="lobby-panel" aria-label="Entrar a una partida">
          <div className="mode-switch" role="tablist" aria-label="Tipo de acceso">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "create"}
              className={mode === "create" ? "is-active" : ""}
              onClick={() => setMode("create")}
            >
              <Plus size={16} />
              Crear sala nueva
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "join"}
              className={mode === "join" ? "is-active" : ""}
              onClick={() => setMode("join")}
            >
              <Users size={16} />
              Tengo un código
            </button>
          </div>

          <form onSubmit={handleSubmit} className="lobby-form">
            <div className="field-group">
              <label htmlFor="player-name">Tu nombre en la mesa</label>
              <input
                id="player-name"
                type="text"
                maxLength={20}
                autoComplete="nickname"
                placeholder="Ej. Nayeli, Mateo..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {mode === "join" && (
              <div className="field-group">
                <label htmlFor="room-code">Código de sala</label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={12}
                  placeholder="Ej. OAX20"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-primary btn-full btn-lg"
              disabled={joining}
            >
              {joining
                ? "Entrando a la mesa..."
                : mode === "create"
                  ? "Abrir mesa de lotería"
                  : "Unirme a la sala"}
              <ArrowRight size={18} />
            </button>
          </form>

          <p className="lobby-footnote">
            Puedes jugar con amistades compartiendo el código o practicar en
            solitario agregando oponentes automáticos dentro de la sala.
          </p>
        </section>
      </div>
    </main>
  );
}
