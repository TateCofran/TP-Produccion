---
tags: [shadow-realms, decision]
estado: "Resuelta"
area: "Duplicados"
origen: "[[MD02 Sin tope de nivel]]"
fecha: 2026-11-09
---

# Curva de bonus por nivel

## Contexto

Sin tope de nivel, la curva de bonus quedó centralizada en `TurretLevelData.GetLevelBonus` pero el valor final está pendiente. El GDD pide que crezca más lento en niveles altos.

Origen: [[MD02 Sin tope de nivel]].

## Opciones

- Definir la fórmula (por ejemplo, logarítmica o con rendimientos decrecientes) y los valores por tipo de torreta y tile.

## Decisión

Resuelta en [[15_balance_ritmo_y_recorte]] (bloque A5), 2026-11-16.

- Rendimientos decrecientes: multiplicador de cada stat que escala = `1 + levelCurveFactor × log2(nivel)`, con `levelCurveFactor` 0,35 (campo `[SerializeField]` en `TurretDupeSystem`, clase `LevelCurve`).
- Nivel 1 = 1,00; 2 = 1,35; 4 = 1,70; 8 = 2,05; 16 = 2,40.
- Torretas: daño, rango y cadencia usan el mismo multiplicador. `GetLevelBonus` mantiene la firma y devuelve el incremento de ese nivel.
- Tiles: daño, slow y stun usan el mismo multiplicador; el slow tiene tope 0,9.
