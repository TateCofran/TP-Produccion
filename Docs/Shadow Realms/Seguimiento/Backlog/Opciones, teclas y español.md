---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-25
probado_en_play_mode: Parcial
commit: "0625b61"
---

# Opciones, teclas y español

## Qué se hizo

- **Un solo panel de opciones** (`OptionsPanelUI`) en el menú y en la pausa, con pestañas:
  - General: idioma y reducir destellos
  - Sonido: música y efectos. Los volúmenes no se guardaban; ahora sí
  - Pantalla: modo de ventana (sin bordes, completa, ventana), resolución y calidad. El modo y la resolución se confirman con Aplicar
  - Controles: 10 teclas para cambiar y un botón para restablecerlas
- **Calidad**: tres niveles en Project Settings (High, Medium, Low), cada uno con su asset de URP. High es el que ya tenía el juego
- **Teclas** (`GameKeys`): si la tecla ya estaba en uso, las dos acciones se intercambian. Escape, los números, las flechas y el mouse son fijos. Los textos del juego muestran la tecla elegida
- **Español** (`Loc`): los textos siguen en inglés en el código y se traducen al dibujarse. Están en `Assets/Resources/Localization/es.txt`, uno por renglón. La primera vez se usa el idioma del sistema, y se puede cambiar en plena partida
- **Cartel "+N cells"**: se sacó la cantidad de celdas de las cartas. Solo queda el texto cuando la pieza cambia los carriles
- Se borraron `ForceDefaultResolution`, `ScreenSettings`, `ResolutionsSettings`, `AudioSettingsUI` y `ReduceFlashesToggle`
- De paso: el aviso de copia gratis mostraba el nombre del asset, y las flechas para colocar una pieza se veían por encima de la pausa

## Cómo agregar un texto

Escribirlo en inglés en el código y sumar `English => Español` en `es.txt`. Las partes que cambian van como `{0}`, y una tecla como `{key:SwitchRealm}`. `LocalizationTests` avisa si falta el español de un enemigo, modificador, torreta, pieza, consejo o paso del tutorial.

## Probado

- 142 tests en verde, 17 nuevos
- En Play, en español: menú, Progreso, Colección, cartas, modificadores, panel de torreta, tutorial, pausa, opciones y resultado, sin textos cortados
- Cambio de idioma en plena partida

## Falta probar

- Resolución y modo de ventana: en el editor no hacen nada, hay que probarlos en una build
- Tocar las teclas a mano (cambiarlas y jugar con ellas) y cerrar Opciones con Escape
- Una partida completa en español
