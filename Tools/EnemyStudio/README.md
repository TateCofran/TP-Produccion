# Voxel Studio — Shadow Realms (Three.js → Unity)

Visor local sin dependencias (no requiere Node.js ni Python) con los **139 modelos Voxel** del proyecto (**26 enemigos** de Zonas 1–5 y jefe final, **13 torretas**, **25 tiles**, **23 impactos**, **32 habilidades**, **4 santuarios**, la **guarida del jefe** y **15 decorados**), una **recreación interactiva de la UI del juego sobre tablero 3D en vivo**, y exportación directa a `.glb` para Unity URP.

## 1. Cómo abrirlo
Hacé doble clic en `Abrir_EnemyStudio.bat` (o ejecutá `.\start.ps1` desde PowerShell).
Se abre en `http://localhost:5173/` y recarga automáticamente al guardar cambios en `src/`.

> Si tenías `Abrir_EnemyStudio.bat` abierto desde antes de actualizar `start.ps1` (exportación de santuarios y decorado), cerralo una sola vez y volvelo a abrir.

## 2. Nueve vistas incluidas
- **⊞ Grilla Completa (139):** muestra enemigos (Zonas 1 a 5 y jefe final), santuarios, decorado, torretas, tiles y efectos juntos, con filtros por grupo, animaciones en vivo, **clic sobre cualquier modelo** para inspeccionarlo en detalle y botón **Exportar visibles a Unity**.
- **◎ Vista Individual:** selector agrupado + flechas `←` / `→`, presets de cámara (*Vista Juego* 3/4, Frente, Perfil, Arriba), referencia humana de `1.8m`, Wireframe, Bounding Box, animaciones, sliders de pose manual, **Probar GLB** lado a lado y **Guardar en Unity**.
- **🎮 Simulación + UI:** el HUD del juego sobre un tablero voxel 7×5 con las 10 oleadas de la Zona 1. Se cambia de mundo con `Shift` y se pausa con `Espacio`. `Esc` abre la pausa, los números eligen carta o, sin cartas abiertas, una torreta de la grilla, y `H` deja solo lo que vería el jugador. El panel *Pruebas* fuerza elecciones, jefe, daño al núcleo, victoria, derrota, carriles y niebla.
- **🏰 Entrada + Hub:** título, puertas y las tres salas, con los paneles *Progression* y *Collection*. *Nivel de cuenta* muestra los desbloqueos de cada nivel, y la Simulación ofrece todo lo desbloqueado salvo lo apagado. *Exportar a Unity* guarda las salas en `Assets/Models/Hub/Hub.glb`; los recorridos de los constructores están copiados en `Assets/Scripts/MainMenu/Hub/`.
  - *Taller (izquierda):* cantera → banco de tallado → cinta de tiles; horno, engranajes y esencia → banco de montaje → cinta de torretas.
  - *Depósito (derecha):* cinta → pila de tiles o estantería → pozo.
  - Cada pieza existe una sola vez y pasa de mano en mano. Los recorridos están en `src/models/hubWorkers.js` y el motor (caminar, esquivar muebles, tomar y dejar) en `src/models/hubCrew.js`.
- **✨ Editor VFX:** arma efectos por capas y los exporta a `.glb`.
- **🔗 Sinergias:** tablero para pintar tiles y poner torretas. *Propuesta* une los tiles del mismo efecto y transforma las torretas con sinergia. El bono crece con el tamaño de la zona, los bordes entre dos efectos reaccionan y al pasar el mouse se ve qué cambiaría; *Como está hoy* muestra los modelos actuales. Ya está en Unity, pero no se exporta: los cambios se pasan a mano a `Assets/Scripts/Synergy/Look/SynergyModels.cs`. El código está en `src/synergyRules.js`, `src/models/tileSynergy.js` y `src/synergyLab.js`.
- **🗺️ Zonas + Santuarios:** un mismo tablero en las cinco zonas y la arena final. *Derrotar al jefe* hace avanzar la zona siguiente como una onda desde donde cayó: cambian piso, luz, aire, decorado y enemigos. Los santuarios y la guarida se activan con clic y muestran su alcance. Ya está en Unity (`ZoneController`, `ShrineSystem`). Colores, enemigos y textos en `src/zones.js`; la vista en `src/zonesLab.js`; el piso en `src/models/realmGround.js` (`setZoneGround`). En cada santuario trabajan constructores, con una rutina dormida (*Idle*) y otra activa (*Active*): se escriben por poses con `src/models/shrineCrew.js` y las escenas están en `src/models/shrinesVoxel.js`. El decorado (`src/models/zoneProps.js`) va agrupado alrededor de los santuarios y la guarida.
- **💀 Muertes:** cómo se deshace cada enemigo según el ataque que lo mató. Tres vistas: *De cerca*, *Comparar con hoy* y *Los diez ataques a la vez*, con velocidad lenta y pausa. Está en Unity (`Assets/Scripts/Enemies/Death/`): si cambia un valor acá, hay que cambiarlo también en `DeathLook.cs`. Los ataques, tiempos y colores están en `DEATHS` (`src/deathFx.js`), junto con el efecto; la vista está en `src/deathLab.js`.
- **🎬 Intro:** la película del comienzo, 45 segundos en seis tomas. Se pausa, se recorre con la barra y se salta por toma; *Cámara libre* deja mirar la escena desde cualquier lado. Teclas: Espacio pausa, flechas cambian de toma, H oculta los paneles. Todo sale de un solo número, el segundo: `src/intro/intro.js` (cámara, luz, textos), `heartSet.js` (núcleo, rey y grieta), `chasmSet.js` (jefes) y `landSet.js` (camino y torretas). Todavía no está en Unity.
  - *Clips de los santuarios:* `Idle` → `Activate` → `Active` → `Deactivate`. Las luces se animan con la posición X de los nodos `Light_*` (0 apagada, 1 encendida) y el fuego con cuadros `*_Frame0..9` que se prenden y se apagan: al pasarlo a Unity, un script tiene que leer esos nodos.

Los datos de la UI (torretas, tiles, oleadas, modificadores, niveles) están copiados de los ScriptableObjects en `src/gameData.js`. Si cambia el balance en Unity, hay que actualizar ese archivo.

## 3. Rutas de exportación en Unity
- Enemigos → `Assets/Models/Enemies/Zona 1/`, … `Zona 5/` y `Final/`.
- Torretas → `Assets/Models/Turrets/`.
- Tiles → `Assets/Models/Tiles/`.
- Impactos → `Assets/Models/Impacts/`.
- Habilidades → `Assets/Models/Abilities/`. Las de las zonas 4 y 5 y el jefe final arrancan en el mismo segundo que la animación *Ability* (*Split* en el Rey Escindido). Las que duran traen *Play*, *Loop* y *End*. Tiempos, radios, pausas y avances: `src/powers.js`.
- Santuarios y guarida → `Assets/Models/Shrines/`. Decorado → `Assets/Models/Props/`.

## 4. Preparar Unity (una sola vez)
En Unity (*Window → Package Manager → `+` → Install package by name...*), instalá:
```
com.unity.cloud.gltfast
```

## Detalle de los modelos

- Cada modelo se sigue dibujando en voxels normales. `voxelBuilder.js` lo pasa al doble de resolución, le bisela las esquinas y le hornea sombras, filos y grano en la textura de paleta. Unity no necesita ningún shader extra.
- `kinds`, en cada paleta, dice de qué está hecho cada color (`stone`, `wood`, `metal`, `cloth`, `skin`…) y define su grano.
- El relieve fino está en `src/models/relief/`, por material y nombre de malla. No cambia nodos ni animaciones.
- *Variaciones de pasto* (`CellGrass_*`): las cuatro filas del borde son siempre las de `CellGrass_Full`, así todas empalman entre sí y con los caminos, giradas o no. Solo se dibuja el centro (`buildGrassCell`). Después de exportarlas: `Shadow Realms > Voxel > Instalar variaciones de pasto`.
- *Núcleo* (`TileCore`, en `coreVoxel.js`): ocupa un tile entero de 5x5 celdas. `setCoreState` maneja la rotura y los tanques, y `CoreVisual.cs` hace lo mismo en Unity. El clip *Damage* muestra la rotura completa. Después de exportarlo: `Shadow Realms > Voxel > Instalar núcleo`.
- *Reino:* con un tile a la vista, el botón *Reino: Mortal / Shadow* de la barra inferior lo muestra en cada reino, en Grilla y en Individual. Es solo del visor: el `.glb` no cambia. Las reglas están en `realmGround.js` y en `VoxelTerrain.hlsl` de Unity; si se cambia una, hay que cambiar la otra.
- Los tiles comparten `src/models/tileTerrain.js`; las formas de los impactos están en `src/models/impactShapes.js`.
- `http://localhost:5174/prueba-detalle.html` compara el GLB que hoy está en Unity con el del Studio, lado a lado. Usá el puerto con el que abriste el Studio.
- Después de guardar en Unity, usá el menú `Shadow Realms > Voxel > Actualizar clips e impactos (sin rearmar prefabs)`.

## UI del juego

- La UI es la máquina del hub: dos reinos enfrentados, un portal en el medio y cintas que llevan las piezas. Mortal va siempre a la izquierda y Shadow a la derecha.
  - *Abajo:* un tubo de esencia por reino (Tiles y Turrets) que se llena hacia el portal, los modificadores como runas y las torretas activadas sobre la cinta. El núcleo es un arco de cristales, uno por punto de vida.
  - *Arriba a la derecha:* oleada actual y enemigos de la próxima, con cantidades.
  - *Arriba a la izquierda:* menú, velocidad y daño por reino (tecla D).
  - *Cartas:* llegan sobre una cinta.
  - *Progression:* dos tubos que suben, un piso por nivel. *Collection:* todo lo desbloqueado entra activado; se apaga tocándolo en los estantes (mínimo 3 por lado).
- *Daño por torreta:* se cuenta por zona y por reino (`sim.zoneDealt`). Lo muestran el medidor de la cinta, la corona sobre la líder y el panel de daño. El daño de los tiles no se cuenta.
- *Daño al núcleo:* se rompe un cristal de la UI y un trozo del núcleo, el santuario se hunde, sale una onda roja con el número y se enrojece el borde un instante. Con 3 de vida o menos los cristales titilan en rojo. La opción *Reduce flashes* baja el destello y quita el temblor.
- Los marcos, barras, íconos, tiles isométricos, logo y portal se dibujan con bloques en `src/voxelUi.js`. Un bloque de UI mide 3 px a 1280x720 y todo crece con la pantalla.
- Los marcos son PNG de 9 cortes (15 px de borde): en Unity pueden ir como Sprites *Sliced*.
- `game-ui.css`: estilos de la partida, el hub y los menús. `styles.css` queda solo para el estudio.
- `src/worldOverlay.js`: vida y estados de los enemigos, esencias en vuelo y flechas de reino. `src/gameMenus.js`: pausa, opciones y resultado.
- Títulos y números grandes en *Jersey 15*; el resto en *Inter*. Las dos vienen de Google Fonts, así que sin internet se ven con la fuente del sistema.
- Amarillo: acciones y recompensas. Rojo: amenazas. Azul: Mortal Realm. Carmesí: Shadow Realm.

## Niebla de guerra

- Está en la Simulación, alrededor del tablero. El código es `src/fogOfWar.js`: una pieza por celda y un mapa chico que le dice al shader qué está despejado, dónde hay recompensa y qué celda se apunta.
- Al elegir un tile se coloca sobre la niebla que toca el tablero: clic para ponerlo, `R` para girarlo, `Esc` para cancelar sin perder la elección.
- **Habilidades de las zonas 4 y 5 y del jefe final:** en *Zonas + Santuarios* cada una tiene su botón, y los enemigos también las usan solos. En *Vista Individual*, el clip *Ability* (*Split* en el Rey Escindido) se ve con su efecto. Modelos en `src/models/powerFx.js`, reproducción en `src/powerCast.js`.
- Las zonas usan los premios y pesos de `RewardTable.asset`. Las malditas dan dos premios y suman seis enemigos a la oleada.
- Los tiles nuevos no cambian el recorrido de los enemigos en la Simulación.
- En Unity la dibuja `FogVoxelRenderer` con los shaders de `Assets/Shader/Voxel/`. No se exporta: si cambia el diseño acá, hay que pasarlo a mano.
