---
tags: [shadow-realms, decision]
estado: "Resuelta"
area: "Enemigos"
origen: "[[GDD#2.3 Enemies]]"
fecha: 2026-11-09
---

# Defensa de los enemigos

## Contexto

Todos los enemigos tienen `defense: 0` en los assets. El GDD dice que el Big Goblin tiene mucha defensa, y el afijo élite Armored da +3.

Origen: [[GDD#2.3 Enemies]].

## Opciones

- (a) Asignar valores de defensa por enemigo.
- (b) Dejar la defensa solo para élites Armored y corregir el texto del GDD.

## Decisión

Resuelta con la opción (b) en [[15_balance_ritmo_y_recorte]] (bloque A7), 2026-11-16.

- `defense` queda en 0 en los 15 `EnemyData`.
- La élite Armored ya no suma +3 de defensa: recibe 30% menos daño (`armoredDamageReduction` 0,3, aplicado como multiplicador en `EnemyHealth.TakeDamage`).
- Motivo: un tick de tile DPS es de unos 2 de daño y cualquier defensa plana lo anula.
