---
title: Revisión GDD vs Proyecto
tags: [shadow-realms, seguimiento, revision]
actualizado: 2026-11-06
---

> [!info] Actualización del 2026-11-06
> Los MD de implementación 01 a 09 (bloques A–E) están implementados y commiteados en `main` (sin push). El seguimiento de cada uno está en [[Backlog]] y el detalle en `Docs/Shadow Realms/Implementación/REPORTE_IMPLEMENTACION.md`.

> [!note] Contexto
> Revisión del 2026-11-06. GDD de referencia: **GDD Shadow Realms - Beta.docx** (Google Drive, 27/11/2025), que es la versión más nueva y la que coincide con el proyecto (dos modos: tiles / torretas, sin oro). Proyecto: `D:/Unity/TP-Produccion`, Unity 6000.3.12f1, rama `main`.

> [!warning] GDD oficial
> La nota [[GDD]] es desde el 06/11 el **GDD oficial**. Se pasó el contenido de la Beta y se aplicaron las decisiones de la sección 0. Los .docx quedan obsoletos. Las secciones 1 a 5 de esta nota son la revisión original, contra la Beta.

# 0. Decisiones del 06/11 y tareas nuevas

- **Queda el concepto de 2 modos (tiles / torretas)**
- **Sin oro: las esencias son el único recurso**: Ninguno (el oro ya no existe)
- **Sin tope de nivel en torretas ni en tiles**: Quitar el tope de `TileLevelCapProviderSO`. Definir curvas de stats por nivel
- **Tiles con la misma lógica de duplicados que las torretas, con las mismas copias por nivel**: Unificar con `Turret/DupeSystem`. Duplicado = misma forma + mismo efecto
- **Esencias por kill, según el modo activo. Se elimina la ganancia por cambio de mundo**: Reemplazar `WorldSwitchPoints.cs`. Agregar `essenceReward` en `EnemyData`
- **Modificadores cada 3 oleadas: 15 por modo, combinables**: Implementar 30 `IGameModifier` y poner `ModifierPanelSelection` en GameScene
- **Niebla, zoom y zonas de recompensa**: Tiles de niebla que el camino reemplaza, zoom con la rueda del mouse y zona con borde amarillo

## Checklist nuevo

- [x] Esencias por kill: `essenceReward` por tipo y suma según el modo activo, con multiplicadores de "More Essences". Excluir llegadas al core, reciclado del pool, la primera muerte del Black Knight y los spawns (MD 01)
- [x] Eliminar la ganancia de esencias en `WorldSwitchPoints.cs` (MD 01)
- [x] Quitar el tope de nivel de tiles (`TileLevelCapProviderSO`) y reemplazar las mejoras permanentes "Lvl Cap" y "Tile Dupe System" (MD 02 y MD 07)
- [x] Duplicados de tiles con la misma tabla de copias que las torretas. Clave de duplicado: forma + efecto (MD 03)
- [ ] Curvas de stats por nivel, sin tope (torretas y efectos de tiles). Hoy son lineales: pendiente de decisión
- [x] HUD: nivel y copias para el siguiente nivel en el panel de tile y de torreta (MD 03 y MD 08)
- [x] Modificadores: 15 de modo Normal (N01–N15) y 15 de Other World (O01–O15), según el GDD 2.6.3. Panel cada 3 oleadas con 3 opciones del modo activo, sin repetidos (MD 04; falta armar el panel en el Editor)
- [x] Tiles de niebla en todo lo que no es camino. Al colocar un tile, reemplaza la niebla que cubre (MD 05; con disolve en el MD 09)
- [x] Zoom con la rueda del mouse (mín./máx.) en el script de cámara (MD 05; el zoom máximo está en conflicto)
- [x] Zonas de recompensa con borde amarillo, visibles con zoom out. Recompensa al cubrirlas con un tile. Validar que `Candidates.cs` siempre ofrezca un camino válido (MD 06)
- [ ] Rebalancear los costos de las mejoras permanentes por el nuevo ingreso de esencias (propuesta lista en el reporte, espera aprobación)
- [ ] GDD 2.6.5: completar el detalle por oleada según `WaveList.asset`

Leyenda: ✅ hecho · 🟡 a medias / con problemas · ❌ falta · ⚪ fuera del alcance de la Beta

# 1. Resumen de lo pendiente (por prioridad)

- **1** — Estado: ✅ Corregido; Tema: Progenitor (MiniBoss zona 3); Qué falta: El prefab usaba los datos del Vampiro común. Corregido el 2026-11-06 (detalle en 2.3).
- **2** — Estado: 🟡 Implementado (MD 04); Tema: Modificadores / eventos cada 3 rondas; Qué falta: 30 modificadores y trigger cada 3 oleadas. Falta armar el panel y el HUD en el Editor.
- **3** — Estado: ✅ Decidido (MD 02); Tema: Tope de nivel de torretas = nivel del core; Qué falta: Se sacó: no hay tope de nivel.
- **4** — Estado: ✅ Implementado (MD 01); Tema: Obtención de esencias; Qué falta: Por kill, según el modo activo. Cambiar de mundo ya no da esencias.
- **5** — Estado: 🟡 Implementado (MD 07); Tema: Mejora permanente "General" (vida inicial del core); Qué falta: Core Vitality. Falta la lista General en el menú.
- **6** — Estado: 🟡; Tema: Sistema de puntaje / rendimiento; Qué falta: La pantalla de resultado muestra datos, pero no hay puntaje ni bonus por rendimiento (bosses, kills rápidas).
- **7** — Estado: 🟡; Tema: Big Goblin "mucha vida y defensa"; Qué falta: `defense = 0` en todos los enemigos.
- **8** — Estado: 🟡; Tema: Splash Screen con logo; Qué falta: `IntroScene` muestra 3 slides de intro. Verificar que aparezca el logo.
- **9** — Estado: 🟡; Tema: Documentación desactualizada; Qué falta: Tanto el GDD Beta como el GDD viejo tienen restos de la versión vieja (sección 5).

# 2. Detalle por sección del GDD

## 1.3 / 1.8 — USPs y Feature Set

- **Cambio entre modos (Shift)** — Estado: ✅; Dónde / notas: `ShiftingWorldMechanic.cs`, cooldown de 5 s
- **Construcción de caminos (3 opciones al llenar la barra)** — Estado: ✅; Dónde / notas: `GridGenerator.cs`, `Candidates.cs`
- **Mejoras de torretas** — Estado: ✅; Dónde / notas: Sistema de duplicados: `Turret/DupeSystem/*`
- **Mejoras entre partidas** — Estado: ✅; Dónde / notas: `Upgrades/*`, menú Laboratory / Workshop
- **Sistema de puntaje y eficiencia** — Estado: 🟡; Dónde / notas: `ResultSceneController` muestra tiempo, oleadas, kills y esencias. No calcula puntaje.
- **Estética dark fantasy low poly** — Estado: ✅; Dónde / notas: `PolygonDungeonRealms`, VFX y shaders de mundo
- **Música ambiente** — Estado: ✅; Dónde / notas: `ShiftingWorldAudio` y música por mundo

## 1.4 / 1.5 — Idioma y plataforma

- ✅ Todo el texto de UI está en inglés, con traducción a ocho idiomas. Ver [[Siete idiomas nuevos]].
- ✅ Build: StandaloneWindows64.
- 🟡 Placeholder "Tittle" (con typo) en `Menu.unity`. Revisar si se ve en pantalla.

## 1.9 — Project Scope (Beta)

- **Oleadas** — Beta pide: Máx. 45; Proyecto: `WaveList.asset`: 45 oleadas; `wavesToWin: 45` en GameScene; Estado: ✅
- **Enemigos** — Beta pide: 15 (5 por zona); Proyecto: 15 `EnemyData` en Zone1/2/3; Estado: ✅ (ver 2.3)
- **Torretas** — Beta pide: Basic, Fire, Tesla, Sniper, Energy; Proyecto: Las 5 en `Database.asset`; Estado: ✅
- **Mejoras permanentes** — Beta pide: 1 por mundo; Proyecto: 3 de Tiles + 4 de Torretas; Estado: ✅ (supera lo pedido)
- **Oleadas infinitas, fusión de torretas** — Beta pide: Deseado; Estado: ⚪

`GameManager.prefab` tiene `wavesToWin: 20`. La escena lo pisa con 45, pero si se reemplaza la instancia vuelve a 20.

## 2.1.1 / 2.1.2 — Core Loop y mecánicas

- ✅ La primera oleada empieza al colocar el primer tile o torreta, con botón "Start Wave".
- ✅ Al terminar la partida se acumulan las 2 esencias (`EssenceBank`) y se gastan en el menú.
- ❌ **"The cap of level up is the current level of the core, the player can upgrade to surpass this limit."** `Core.cs` no tiene nivel ni forma de subirlo. Las torretas suben por duplicados sin ese tope. Para tiles existe un tope, pero viene de una mejora permanente (`TileLevelCapProviderSO`), no del core. Opciones: implementarlo, o sacarlo del GDD (2.1.2 y 2.6.9.3).

## 2.1.3 / 2.2 — Progresión y esencias

- ✅ Dos tipos de esencia: Normal (azul) y Other World (roja), visibles en el HUD y en el resultado.
- 🟡 El GDD pide esencias por kill y por tiempo en cada mundo. Hoy solo se ganan **al cambiar de mundo** (`WorldSwitchPoints.cs`).
- ❌ 2.1.3.5: experiencia de metajuego por rendimiento (sobrevivir más, kills rápidas, derrotar bosses, cambiar seguido). No existe.

## 2.3 — Enemigos

- **Goblin Minion** — Asset / prefab: GoblinMinion / DirectEnemy; Estado: ✅
- **Goblin Sprint** — Asset / prefab: FastGoblin; Habilidad implementada: SprintOnLowHP; Estado: ✅
- **Big Goblin ("lot of health and defense")** — Asset / prefab: BigGoblin; Habilidad implementada: SpeedAura (no figura en el GDD); Estado: 🟡 `defense: 0`
- **Mini boss Goblin (5 de daño al core)** — Asset / prefab: MiniBossGoblin; Habilidad implementada: ShieldOnLowHP; Estado: ✅
- **Boss Goblin (destruye el core, solo en oleada 15)** — Asset / prefab: BossGoblin, 100 de daño; Habilidad implementada: SpawnMinionsPeriodic; Estado: ✅
- **Esqueleto** — Asset / prefab: MinionSkeleton; Estado: ✅
- **Calavera** — Asset / prefab: FastSkeleton; Habilidad implementada: SprintOnLowHP; Estado: ✅
- **Mago Esqueleto (escuda aliados)** — Asset / prefab: BigSkeleton; Habilidad implementada: ShieldAura; Estado: ✅
- **Caballero negro (revive y corre)** — Asset / prefab: MiniBossSkeleton; Habilidad implementada: SecondLife; Estado: ✅
- **Nigromante (escudo invulnerable)** — Asset / prefab: BossSkeleton; Habilidad implementada: LinkedShield; Estado: ✅
- **Vampiro** — Asset / prefab: MinionVampire; Estado: ✅
- **Pesadilla** — Asset / prefab: FastVampire; Habilidad implementada: SprintOnLowHP; Estado: ✅
- **Ojo Maligno (cura aliados)** — Asset / prefab: BigVampire; Habilidad implementada: HealAura; Estado: ✅
- **Progenitor (se cura a sí mismo)** — Asset / prefab: EnemyMiniBossPrefab3; Habilidad implementada: SelfHealPeriodic + SpawnOnDeath; Estado: ✅ (bug corregido)
- **Ángel Caído (desactiva torres, con cooldown)** — Asset / prefab: BossVampire; Habilidad implementada: DisableTowersEMP + DestroyTurretOnLowHP; Estado: ✅

> [!success] Bug del Progenitor — corregido el 2026-11-06
> El campo `data` del componente `Enemy` en `EnemyMiniBossPrefab3.prefab` apuntaba a `MinionVampire.asset`. Por eso aparecía con 50 de vida en vez de 1500 y, al morir, se reciclaba en la cola de `Minion3`. Ahora apunta a `MiniBossVampire.asset`. Verificado en Unity: vida 1500, velocidad 1.7, daño 5, `Type = MiniBoss3`. Falta probarlo en partida (oleada 35).

- 🟡 `defense` está en 0 en los 15 enemigos. El GDD (Big Goblin) y la sección de QA asumen que existe armadura.
- 🟡 Los nombres del GDD están en español, pero el juego está en inglés (Black Knight, Necromancer, Progenitor, Fallen Angel). Conviene unificar.
- 🟡 La columna "Description" de la tabla de enemigos está vacía en el GDD.

## 2.4 — Torretas

- **Normal Turret (poco daño, mucha cadencia)** — Proyecto: BasicTurret, daño 7, fireRate 1; Estado: ✅
- **Fire Turret (daño por tick)** — Proyecto: FireTurret + `FireTurret.cs`; Estado: ✅
- **Generator (más energía)** — Proyecto: EnergyTurret + `TurretEnergy.cs`; Estado: ✅ (nombre distinto en 1.9: unificar)
- **Electric Turret (varios enemigos)** — Proyecto: TeslaTurret + `TeslaTurret.cs`; Estado: ✅ (nombre distinto en 1.9: unificar)
- **Sniper (más daño y rango, más cooldown)** — Proyecto: sniperTurret, daño 17, rango 10, fireRate 0.1; Estado: ✅

- ✅ `TurretType` ya incluye `Sniper` y las 5 `TurretDataSO` tienen el campo `turretType` asignado (MD 04). El campo string `type` sigue vacío.
- `TurretInfoUI.cs` es código muerto (sin uso) y tiene `SellTurret()` vacío. El panel que se usa es `TurretInfoPanel`, con "Remove Turret".
- La columna "Visual" de la tabla de torretas está vacía en el GDD.

## 2.5 — Path Building

- ✅ 3 opciones de tiles prearmados cuando se llena la barra.
- ➕ El proyecto tiene **tiles con efectos** (Basic, DPS, Slow, Stun) y niveles de tiles por duplicados. Nada de esto está en el GDD: falta documentarlo.

## 2.6 — Mejoras permanentes

- **General: vida inicial del core** — Proyecto: — (`Core.maxHealth = 10` fijo); Estado: ❌
- **Normal Mode (tiles)** — Proyecto: Lvl Cap, More Essences, Tile Dupe System; Estado: ✅
- **Dark Mode (torretas)** — Proyecto: Damage, Fire Rate, Range, More Essences; Estado: ✅

## 2.6.4 — World Shifting

- ✅ Cambio de modo durante la oleada, con cooldown y barras de progreso por modo.
- 🟡 2.6.6 menciona que la corrupción sube, pero no hay corrupción en el proyecto. Sacarlo del GDD.

## 2.6.7 — Oleadas

- ✅ 45 oleadas. Boss en la 15 (Goblin), la 30 (Skeleton) y la 45 (Vampire). Cada bloque de 15 corresponde a una zona.
- 🟡 El texto de "General Structure" no coincide con los datos:
  - "Wave 10: first MiniBoss": ya hay un MiniBoss en la **oleada 5**.
  - "Wave 30: Five MiniBosses": hay **4**.
  - "Waves 21–29: Super units": no existen. Desde la 16 entran los enemigos de la zona 2.
  - Falta describir las oleadas 40–44.
  - **Acción:** reescribir esta sección según las 3 zonas reales.
- ⚪ El "valor interno" de cada enemigo para balancear es una herramienta de diseño. No hace falta en código.

## 2.6.8 / 2.6.9 — Rejugabilidad y objetivos

- ❌ **Modificadores y eventos especiales cada 3 rondas** (2.6.9.3). Existen `GameModifiersManager`, `IGameModifier` y `ModifierPanelSelection`, pero no hay ninguna clase que implemente `IGameModifier`, y el panel no está en ninguna escena ni prefab. Implementarlos o sacarlos del GDD.

## 3.1 — HUD

- **Arriba a la derecha: oleada, enemigos, vida, esencias por modo**: ✅
- **Abajo a la izquierda: stats de la torreta + mejorar + vender**: 🟡 Muestra stats, nivel, targeting y "Remove Turret". No hay botón de mejora (se mejora por duplicados). Actualizar el GDD.
- **Abajo al centro: cooldown + barra de tiles + barra de torretas**: ✅ `ShiftingWorldUI` (verificar el layout en juego)

## 3.2 — Escenas

- **Splash Screen (logo)** — Proyecto: `IntroScene` (3 slides, una sola vez); Estado: 🟡 Confirmar logo
- **Main Menu (upgrade, play, exit)** — Proyecto: `Menu`: Play, Laboratory, Workshop, Options, Tutorial, Exit; Estado: ✅
- **Game Scene** — Proyecto: `GameScene`; Estado: ✅
- **Game Over / Win** — Proyecto: `ResultScene` (Won!/Lose…, tiempo, oleadas, kills, esencias); Estado: ✅ (sin puntaje)

## 4 — Arte / Audio

- ✅ Hay assets de arte y audio (música por mundo, SFX de flecha, fuego, rayo y clicks).
- 🟡 La sección Audio → Music / Sound Effects está en el índice del GDD Beta, pero sin contenido. Concept Art tampoco tiene imágenes en el texto.

## 5 — Producción / QA

- 🟡 La sección de QA dice que se redujo la armadura del Big, pero la armadura es 0 en todos.
- 🟡 Aviso en la consola de Unity: el proyecto usa el Input Manager, que está marcado como obsoleto. Conviene migrar a Input System.

# 3. En el proyecto pero no en el GDD

- Tiles con efectos (DPS / Slow / Stun) y niveles de tiles.
- Afinidad de mundo en enemigos (`vulnerableIn`) y torretas (`affinity`, `affinityBonus`, `offWorldPenalty`).
- Tutorial interactivo, menú de pausa, opciones, velocidad de juego.
- Ciclo día/noche, niebla por mundo y pulso visual al cambiar.
- Habilidades extra de enemigos: SpeedAura (Big Goblin), ShieldOnLowHP (MiniBoss Goblin), SpawnMinionsPeriodic (Boss Goblin), SpawnOnDeath (Progenitor), DestroyTurretOnLowHP (Ángel Caído).

# 4. Checklist de tareas

## Código / proyecto

- [x] Asignar `MiniBossVampire.asset` en `EnemyMiniBossPrefab3.prefab` (bug del Progenitor)
- [x] Decidir: implementar modificadores o eliminarlos del GDD y del código (se implementan: ver sección 0)
- [x] Decidir: implementar nivel del core como tope de torretas o sacarlo del GDD (se saca: no hay tope)
- [x] Esencias por kill (solo por kill: ver sección 0)
- [x] Mejora permanente General: vida inicial del core (falta la lista en el menú)
- [ ] Puntaje de rendimiento en `ResultScene`
- [ ] Valores de `defense` para los enemigos Big (o sacar armadura del GDD)
- [ ] Confirmar el logo en `IntroScene`
- [ ] Limpieza: borrar `TurretInfoUI.cs`, agregar `Sniper` a `TurretType`, `wavesToWin: 45` en el prefab `GameManager`, corregir placeholder "Tittle"

## Documento

- [x] Reemplazar el GDD viejo por la versión Beta (o marcarlo como obsoleto)
- [x] Quitar del GDD las menciones a corrupción, oro y core upgrades
- [x] Reescribir "General Structure" según las 3 zonas reales (ahora 2.6.5; falta el detalle por oleada)
- [x] Unificar nombres de torretas (Generator/Energy, Electric/Tesla) y de enemigos (ES/EN)
- [ ] Completar columnas vacías (Description de enemigos, Visual de torretas) y la sección Audio
- [ ] Documentar tiles con efectos, afinidades, tutorial, pausa, opciones y velocidad

# 5. Diferencias del GDD viejo

Estaban en el GDD viejo y **no** en el proyecto: economía de **oro** (costo de torretas, "Fast Turret 15 gold", 1270 de oro hasta nivel 10), **corrupción**, **nivel del core**, mejoras de tipo "lower corruption" / "extra gold per wave", **modificadores**, y el mensaje "You must upgrade the core to upgrade this further". El concepto de "dos mundos con enemigos y recursos distintos" cambió en la Beta a "dos modos: tiles vs torretas".
