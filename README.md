# Lotería Digital Zapoteca

Reconstrucción completa del juego tradicional mexicano **Lotería** con baraja en idioma zapoteco, multijugador en tiempo real, oponentes automáticos (bots) y dirección visual inspirada en la cultura zapoteca de Oaxaca.

## Arquitectura del Monorepo

- `packages/shared` (`@loteria/shared`): catálogo tipado de las 20 cartas en zapoteco, generación de tableros únicos 4×4 y motor puro de reglas/validación de victoria.
- `server`: servidor Express + Socket.IO autoritativo con gestión de salas por código, reconexión mediante `sessionToken`, bots y modo de canto automático o manual.
- `client`: aplicación web React + Vite + TypeScript con colorimetría zapoteca (*Manta Cruda*, *Barro Negro*, *Grana Cochinilla*, *Añil Istmeño*, *Cempasúchil*, *Verde Maguey* y *Terracota*), grecas de Mitla, mini-tableros `4×4` de oponentes, modo aprendizaje español/zapoteco y diseño responsivo.

## Scripts

```bash
npm install
npm run build
npm test
npm start        # Sirve cliente compilado + Socket.IO en http://localhost:4567
npm run dev      # Modo desarrollo (servidor + cliente Vite con recarga en vivo)
```
