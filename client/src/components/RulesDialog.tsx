import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { WinMode } from "@loteria/shared";

interface RulesDialogProps {
  open: boolean;
  currentMode: WinMode;
  onClose: () => void;
}

const MINI_INDICES = Array.from({ length: 16 }, (_, i) => i);

const PATTERNS: Array<{
  mode: WinMode;
  title: string;
  desc: string;
  active: number[];
}> = [
  {
    mode: "line",
    title: "Cualquier línea",
    desc: "Completa 4 cartas en fila horizontal, columna vertical o diagonal.",
    active: [4, 5, 6, 7]
  },
  {
    mode: "corners",
    title: "Cuatro esquinas",
    desc: "Marca las cuatro esquinas exteriores de tu tabla.",
    active: [0, 3, 12, 15]
  },
  {
    mode: "full",
    title: "Tabla llena",
    desc: "Llena las 16 cartas de tu tabla con frijoles.",
    active: MINI_INDICES
  }
];

export function RulesDialog({ open, currentMode, onClose }: RulesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers lacking closedby="any"
  useEffect(() => {
    const el = dialogRef.current;
    if (!el || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) el.close();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="zapotec-dialog"
      aria-labelledby="rules-dialog-title"
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={onClose}
    >
      <div className="dialog-header">
        <h1 id="rules-dialog-title">Cómo ganar en esta mesa</h1>
        <button
          type="button"
          className="btn-icon-sm"
          aria-label="Cerrar reglas"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} />
        </button>
      </div>

      <p className="dialog-intro">
        Coloca un frijol sobre cada carta de tu tabla conforme el cantor las
        vaya nombrando. Al completar el patrón activo, pulsa{" "}
        <strong>¡Lotería!</strong>
      </p>

      <div className="rules-grid">
        {PATTERNS.map((p) => (
          <div
            key={p.mode}
            className={`rule-card ${currentMode === p.mode ? "is-selected" : ""}`}
          >
            <div className="rule-mini-grid" aria-hidden="true">
              {MINI_INDICES.map((i) => (
                <span
                  key={i}
                  className={p.active.includes(i) ? "is-hit" : ""}
                />
              ))}
            </div>
            <h2>
              {p.title}
              {currentMode === p.mode && (
                <span className="rule-active-tag">Activa</span>
              )}
            </h2>
            <p>{p.desc}</p>
          </div>
        ))}
      </div>

      <form method="dialog" className="dialog-actions">
        <button type="submit" className="btn-primary" autoFocus>
          Entendido
        </button>
      </form>
    </dialog>
  );
}
