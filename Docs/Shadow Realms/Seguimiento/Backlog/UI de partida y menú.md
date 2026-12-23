---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-22
probado_en_play_mode: "Parcial"
commit: ""
---

# UI de partida y menú

Parte del [[Backlog]].

## Notas

- Diseño aprobado en [[UI voxel en Enemy Studio]], pasado a Unity el 2026-12-22.
- Títulos en *Jersey 15* (Google Fonts, OFL), en `Assets/UI/Fonts`.
- Estilo común en `UiKit`; piezas animadas en `Assets/Scripts/UI/Voxel` (cintas, portal, barras de cubos). `UiSpriteBaker` genera marcos e íconos en `Assets/Resources/UI`.
- Partida: portal central con el núcleo en cristales, un reino a cada lado, cintas con las torretas y runas de modificadores. `GameUiInstaller` arma `Canvas/UI/HUD` de `GameScene`: los cambios a mano se pierden si se vuelve a ejecutar.
- Oleadas: solo el número, los enemigos que vienen y sus cantidades.
- Golpe al núcleo: borde de bloques rojos, cristales que se rompen, número de daño y aviso con poca vida. Se quitó la viñeta roja anterior de `Core`.
- Daño por torreta: medidor en la cinta y panel de la corona, por zona y por reino.
- Menú: logo, pestañas, cintas con el loadout guardado sobre Play, Progression como escalera de dos tubos y Loadout con estantes. Lo aplica *Rearmar solo la UI del menú*, sin tocar el modelo del hub.
- Resultado: un solo panel (`ResultProgressionUI`), con la mejor torreta y el mejor tile. `RunSummaryUI` ya no se usa.
- Menú `Shadow Realms > Voxel`: *Instalar UI de la partida*, *Rearmar solo la UI (sin íconos)*, *Rearmar solo la UI del menú* y *Rehacer íconos de torretas y enemigos*.
- La UI anterior quedó apagada en `Canvas/UI/UI vieja`.

## Probado

- En Play a 1920x1080: cartas de tile y torreta, cambio de reino, panel de torreta, daño por reino, golpe al núcleo, modificadores, jefe, pausa, opciones, derrota, victoria (forzada), portada y las tres pestañas.
- Tests de EditMode: 14 de 14.

## Falta

- Jugar una partida completa y el tutorial con el HUD nuevo.
- Revisar en otras resoluciones que no sean 16:9.
- Incluir el texto de la licencia OFL de *Jersey 15* en los créditos antes de publicar.
