/**
 * Fondo decorativo estático inspirado en la cultura zapoteca:
 * - Grecas escalonadas de Mitla (xicalcoliuhqui)
 * - Rombos y zigzags de telar de Teotitlán del Valle
 * - Flores bordadas estilo huipil del Istmo de Tehuantepec
 * Se mantiene detrás de la interfaz (aria-hidden, pointer-events: none)
 * para dar color y vida sin competir con la lectura de las cartas.
 */
export function ZapotecBackdrop() {
  return (
    <div className="zapotec-backdrop" aria-hidden="true">
      <svg
        className="backdrop-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          {/* Patrón sutil de telar zapoteco con rombos y grecas */}
          <pattern
            id="zapotec-loom"
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            {/* Rombo central */}
            <path
              d="M60 14 L106 60 L60 106 L14 60 Z"
              fill="none"
              stroke="#C45A32"
              strokeWidth="1.6"
              opacity="0.22"
            />
            <path
              d="M60 30 L90 60 L60 90 L30 60 Z"
              fill="none"
              stroke="#E09F2D"
              strokeWidth="1.6"
              opacity="0.28"
            />
            <path
              d="M60 46 L74 60 L60 74 L46 60 Z"
              fill="#9E1B3B"
              opacity="0.12"
            />
            {/* Puntos de esquina */}
            <circle cx="0" cy="0" r="4" fill="#1B3B5F" opacity="0.18" />
            <circle cx="120" cy="0" r="4" fill="#1B3B5F" opacity="0.18" />
            <circle cx="0" cy="120" r="4" fill="#1B3B5F" opacity="0.18" />
            <circle cx="120" cy="120" r="4" fill="#1B3B5F" opacity="0.18" />
            {/* Pequeñas hojas de maguey */}
            <path
              d="M60 4 L64 12 L60 16 L56 12 Z M60 104 L64 112 L60 116 L56 112 Z M4 60 L12 56 L16 60 L12 64 Z M104 60 L112 56 L116 60 L112 64 Z"
              fill="#2D6A4F"
              opacity="0.22"
            />
          </pattern>

          {/* Flor bordada estilo Istmo reusable */}
          <g id="istmo-flower">
            {/* Hojas */}
            <path
              d="M0 -34 C14 -58, 34 -52, 22 -24 Z"
              fill="#2D6A4F"
              stroke="#1F1B18"
              strokeWidth="2"
            />
            <path
              d="M0 -34 C-14 -58, -34 -52, -22 -24 Z"
              fill="#2D6A4F"
              stroke="#1F1B18"
              strokeWidth="2"
            />
            <path
              d="M34 0 C58 14, 52 34, 24 22 Z"
              fill="#2D6A4F"
              stroke="#1F1B18"
              strokeWidth="2"
            />
            <path
              d="M-34 0 C-58 14, -52 34, -24 22 Z"
              fill="#2D6A4F"
              stroke="#1F1B18"
              strokeWidth="2"
            />
            {/* Pétalos exteriores grana cochinilla */}
            <circle cx="0" cy="-24" r="16" fill="#9E1B3B" stroke="#1F1B18" strokeWidth="2.2" />
            <circle cx="23" cy="-8" r="16" fill="#C45A32" stroke="#1F1B18" strokeWidth="2.2" />
            <circle cx="14" cy="20" r="16" fill="#9E1B3B" stroke="#1F1B18" strokeWidth="2.2" />
            <circle cx="-14" cy="20" r="16" fill="#C45A32" stroke="#1F1B18" strokeWidth="2.2" />
            <circle cx="-23" cy="-8" r="16" fill="#9E1B3B" stroke="#1F1B18" strokeWidth="2.2" />
            {/* Centro cempasúchil y añil */}
            <circle cx="0" cy="0" r="14" fill="#E09F2D" stroke="#1F1B18" strokeWidth="2.2" />
            <circle cx="0" cy="0" r="6" fill="#1B3B5F" />
          </g>

          {/* Greca escalonada de Mitla en esquina */}
          <g id="mitla-corner">
            <path
              d="M0 0 H150 V22 H112 V48 H74 V74 H36 V112 H0 Z"
              fill="#1B3B5F"
              opacity="0.16"
            />
            <path
              d="M0 16 H124 V38 H90 V64 H56 V92 H22 V130 H0"
              fill="none"
              stroke="#9E1B3B"
              strokeWidth="4"
              strokeLinecap="square"
              opacity="0.45"
            />
            <path
              d="M0 32 H96 V52 H68 V78 H40 V106 H12"
              fill="none"
              stroke="#E09F2D"
              strokeWidth="3.5"
              strokeLinecap="square"
              opacity="0.55"
            />
          </g>
        </defs>

        {/* Textura general de telar */}
        <rect width="1440" height="900" fill="url(#zapotec-loom)" />

        {/* Cenefas laterales de zigzag textil */}
        <path
          d="M18 0 L34 30 L18 60 L34 90 L18 120 L34 150 L18 180 L34 210 L18 240 L34 270 L18 300 L34 330 L18 360 L34 390 L18 420 L34 450 L18 480 L34 510 L18 540 L34 570 L18 600 L34 630 L18 660 L34 690 L18 720 L34 750 L18 780 L34 810 L18 840 L34 870 L18 900"
          fill="none"
          stroke="#C45A32"
          strokeWidth="4"
          opacity="0.28"
        />
        <path
          d="M1422 0 L1406 30 L1422 60 L1406 90 L1422 120 L1406 150 L1422 180 L1406 210 L1422 240 L1406 270 L1422 300 L1406 330 L1422 360 L1406 390 L1422 420 L1406 450 L1422 480 L1406 510 L1422 540 L1406 570 L1422 600 L1406 630 L1422 660 L1406 690 L1422 720 L1406 750 L1422 780 L1406 810 L1422 840 L1406 870 L1422 900"
          fill="none"
          stroke="#C45A32"
          strokeWidth="4"
          opacity="0.28"
        />

        {/* Grecas de Mitla en las 4 esquinas */}
        <use href="#mitla-corner" x="0" y="0" />
        <use href="#mitla-corner" x="0" y="0" transform="translate(1440 0) scale(-1 1)" />
        <use href="#mitla-corner" x="0" y="0" transform="translate(0 900) scale(1 -1)" />
        <use href="#mitla-corner" x="0" y="0" transform="translate(1440 900) scale(-1 -1)" />

        {/* Medallones florales estilo Istmo en esquinas */}
        <g opacity="0.62">
          <use href="#istmo-flower" transform="translate(66 84) scale(0.85)" />
          <use href="#istmo-flower" transform="translate(1374 84) scale(0.85)" />
          <use href="#istmo-flower" transform="translate(66 820) scale(0.95)" />
          <use href="#istmo-flower" transform="translate(1374 820) scale(0.95)" />
        </g>

        {/* Rombos de acento sutiles en márgenes */}
        <g opacity="0.34">
          <path d="M52 450 L72 420 L92 450 L72 480 Z" fill="#E09F2D" stroke="#1F1B18" strokeWidth="2" />
          <path d="M1348 450 L1368 420 L1388 450 L1368 480 Z" fill="#E09F2D" stroke="#1F1B18" strokeWidth="2" />
          <circle cx="72" cy="450" r="6" fill="#9E1B3B" />
          <circle cx="1368" cy="450" r="6" fill="#9E1B3B" />
        </g>
      </svg>
    </div>
  );
}
