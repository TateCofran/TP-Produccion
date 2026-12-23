---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-12-23
probado_en_play_mode: "Sí"
commit: ""
---

# Correcciones de habilidades de enemigos

Parte del [[Backlog]]. Sigue a [[Habilidades voxel de enemigos]].

## Bugs corregidos

- **Slow sin efecto en enemigos acelerados**: el tope de x2 se aplicaba después del slow. Ahora se topa el buff y después se resta el slow (`EnemyEffects`).
- **MiniBoss Goblin sobrevivía al golpe mortal**: el escudo saltaba con 0 de vida.
- **Fallen Angel destruía una torreta al morir de un golpe**: misma causa.
- **La oleada terminaba con hijos de Splitter vivos**: ahora se crean antes de avisar la muerte (`Enemy` llama a `EliteController.HandleDeath`).
- **Los esqueletos del Necromancer daban esencias**: ahora se marcan como invocados.
- **Evil Eye y Progenitor mostraban la curación sin curar**: `EnemyHealth.Heal` devuelve si curó.
- **Los esqueletos del Necromancer aparecían dentro de él**: ahora salen en fila por el camino, delante.
- **Muertes**: cubos en lugar del anillo rayado.

## Valores igualados a la descripción

- Boss Goblin: 3 goblins cada 5 s (antes 1 cada 10 s).
- Progenitor: 3 vampiros (antes 1 goblin).
- MiniBoss Goblin: escudo del 100% al 25% de vida (antes 50% al 32,7%).
- Big Goblin: +50% de velocidad (antes +100%).
- Fallen Angel: apaga torretas 10 s (antes 5 s).
- Black Knight y rápidos: x2 en el prefab. En juego no cambia, ya estaban topados en x2.

## Probado

- En Play, en pista de prueba: todos los puntos de arriba, más el Warden contra el Fallen Angel y un élite con escudo.
- `EnemyAbilityTests` (EditMode).

## Falta

- Partida completa, para ver el balance de las oleadas 10, 25, 29 y 30.
- Decidir si varios Big Goblin suman su aura (hoy suman, con tope de x2).
