---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-24
probado_en_play_mode: "Sí, falta una partida completa"
commit: "60fa236"
---

# Bifurcaciones, injerto, transiciones y rendimiento

Parte del [[Backlog]]. Sale de la prueba del 2026-12-24.

## Qué cambió

- **Rendimiento:** con 45 tiles, 50 torretas y la oleada 28, de 34 a 90 FPS (editor, 1080p). El destello de golpe y de subida de nivel dejaba una copia de material por objeto.
- **Salas del menú:** el panel sale, la cámara se mueve hacia el costado, unas columnas de piedra tapan el corte y el panel nuevo entra por partes.
- **Botones:** el cambio de reino, las cartas y los modificadores responden al pasar el mouse y al elegir. La entrada de los modificadores es más corta.
- **N02 y O02:** la opción extra aparece enseguida, también si la elección ya estaba abierta, y lleva la marca *Extra option*.
- **Panel de daño:** corregido el error visual.
- **Enemigos que no reciben daño:** se ven como fantasma del color de su reino, con un cartel encima. Si algo los golpea sale *Mortal only* o *Shadow only*. Los invulnerables llevan un escudo.

## Tiles y modificadores

- Se quitó Plaza. Serpent tiene la entrada y la salida centradas: antes corría el mapa una celda.
- Nuevos: [[Tile Fork Y]], [[Tile Ring]], [[Tile Fork Fire-Ice]] y [[Tile Graft]], que abre una salida en un tile ya colocado.
- Nuevos: [[N19 Crossroads]] y [[LN4 Endless Roads]].

## Pendiente

- Verlo en una partida completa. Más carriles también llenan antes las barras: revisar el balance.
- Pasar a Unity [[Sinergias y tiles unidos]].

## Técnico

- Injerto: `GridGenerator.Graft.cs`. Carteles: `EnemyMarkers`. Paneles: `UiPanelMotion`. Columnas: `HubWipe`.
- Tests: `TileLayoutTests`, `OfferDrawTests`.
