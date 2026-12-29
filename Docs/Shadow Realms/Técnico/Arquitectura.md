---
tags: [shadow-realms, tecnico, diagrama]
generado: 2026-11-09
---

# Arquitectura

Vista de alto nivel de los sistemas actuales (después de los MD 01–13). Armada a partir de la estructura de `Assets/Scripts/` (251 scripts) y de los ScriptableObjects del proyecto el 2026-11-09. Reemplaza como referencia al [[Diagrama de clases]] original, que es anterior a los MD.

> [!note] Alcance
> Las flechas muestran el flujo principal entre sistemas, no cada llamada. Para el detalle de una clase, abrí el script en Unity.

## Sistemas

```mermaid
flowchart LR
  subgraph Meta["Meta-progresión (MainMenu / ResultScene)"]
    PS[ProgressionStore] --> XP[XpCurveSO]
    PS --> UT[UnlockTableSO]
    LP[LoadoutPanelUI] --> LS[LoadoutStore]
    UT --> LP
    RSC[ResultSceneController] --> PS
  end

  subgraph Run["Partida (GameScene)"]
    GM[GameManager] --> GT[GameTime]
    SW[ShiftingWorldMechanic] --> WS[WorldState]
    LS --> RL[RunLoadout]

    subgraph Waves["Oleadas"]
      WM[WaveManager] --> WRL[WaveRecipeList]
      WM --> SM[SpawnManager] --> EP[EnemyPool] --> EN[Enemy]
      EN --> AB[Abilities]
      EN --> EL[EliteController]
      BS[BountySpawner] --> EN
    end

    subgraph Tiles["Modo Normal: camino"]
      RL --> CA[Candidates]
      CA --> TOB[TileOptionButton] --> PL[Placements]
      PL --> GG[GridGenerator] --> TL[TileLayout]
      PL --> TDS[TileDupeSystem]
      TL --> PEM[PathEffectManager] --> PCE[PathCellEffect]
      PL --> FOW[FogOfWarSystem]
      FOW --> RZ[RewardZoneSystem]
    end

    subgraph Turrets["Modo Other World: torretas"]
      RL --> TOP[TurretOptionButton] --> TP[TurretPlacer] --> TU[Turret]
      TP --> TDU[TurretDupeSystem]
      TU --> TDB[TurretDatabaseSO]
      TU --> SY[SynergyService]
      SY --> PCE
    end

    subgraph Mods["Modificadores"]
      MWT[ModifierWaveTrigger] --> MPS[ModifierPanelSelection] --> GMM[GameModifiersManager]
      LT[LegendaryTrigger] --> MPS
    end

    WM --> MWT
    EN -- kill --> EB[EssenceBank]
    WS --> EB
    GMM -. stats .-> PCE
    GMM -. stats .-> TU
    GMM -. stats .-> EB
    PCE --> EN
    TU --> EN
    WS --> TU
    WS --> PCE
  end

  EB --> RSC
```

## Datos (ScriptableObjects)

```mermaid
classDiagram
  class TileLayout {
    gridWidth, gridHeight
    tiles : TileEntry[]
    entry, exits
    mirrorOf : TileLayout
    activeIn : WorldAffinity
    defaultPathMods : PathModifiers
    perCellOverrides
    onPlaceEssenceReward
  }
  class PathModifiers {
    dps
    slow
    stun
    exposure
    antiHeal
  }
  class TurretDataSO {
    id, displayName
    turretType : TurretType
    damage, range, fireRate
    affinity : WorldAffinity
    affinityBonus, offWorldPenalty
  }
  class EnemyData {
    enemyName
    type : EnemyType
    maxHealth, defense, moveSpeed
    damageToCore, essenceReward
  }
  class ModifierSO {
    id, displayName, description
    category : ModifierCategory
    entries : ModifierEntry[]
  }
  class SynergyTableSO {
    rules : SynergyRule[]
  }
  class SynergyRule {
    turret : TurretType
    requiredEffect : TileEffectKind
    stat : SynergyStat
    value
  }
  class UnlockTableSO {
    startingTiles, startingTurrets
    startingNormalModifiers, startingOtherModifiers
    normalLevels, otherLevels
  }
  class XpCurveSO {
    baseXp = 20
    exponent = 2.5
    XpToNext(level)
  }
  class WaveRecipeList {
    waveRecipes : WaveRecipe[45]
  }
  class EliteSpawnRules {
    chancePerZone
    affixWeights
    wavesPerZone = 15
  }
  TileLayout *-- PathModifiers
  TileLayout --> TileLayout : mirrorOf
  SynergyTableSO *-- SynergyRule
  UnlockTableSO --> TileLayout
  UnlockTableSO --> TurretDataSO
  UnlockTableSO --> ModifierSO
  WaveRecipeList --> EnemyData : enemyType
```

## Carpetas de `Assets/Scripts/`

- `Core`: `GameTime` (pausas con `RequestPause` / `ReleasePause`), `WorldState` (mundo actual), pools de VFX
- `SwitchMechanic`: Cambio de mundo, energía, UI y audio del cambio
- `Tiles` (+ `Grid`, `Services`, `Dupes`, `Ghost`, `UI`, `Pooling`): Layouts, generación de la grilla, candidatos, colocación, efectos de camino, duplicados y previews
- `Fog`, `Rewards`, `Camera`: Niebla por tiles, zonas de recompensa, zoom
- `Turret` (+ `Variants`, `DupeSystem`, `Data`, `Ghost`): Torretas base y T1–T8, duplicados, base de datos, previews
- `Synergy`: Reglas y servicio de sinergias torreta–tile
- `Enemies` (+ `Abilities`, `Elite`, `Bounty`): Enemigos, 12 habilidades, élites y bounty
- `Waves`: `WaveManager`, `SpawnManager`, recetas de oleadas
- `Modifiers`: Panel, triggers cada 3 oleadas, legendarios, HUD
- `Progression` (+ `UI`): XP por modo, tabla de desbloqueos, loadout
- `ResultScene`, `MainMenu`, `Intro`, `Tutorial`: Escenas fuera de la partida
- `Feedback`, `UI`: Game feel (MD09) y UI general
- `Editor`: Creadores de assets (modificadores, tiles, torretas, progresión) e íconos

Ver también [[TDD]] y [[Contenido.base#Desbloqueos]].
