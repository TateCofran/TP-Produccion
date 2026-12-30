---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit: "4d566b3"
---

# Dificultad desde la oleada 11

Sale de [[Comentarios de prueba 2026-12-29]]: "me pareció fácil una vez le ganás al primer jefe".

## Qué pasaba

- La oleada 11 tenía menos de la mitad de la vida total de la 10 (1.640 contra 3.965), y de la 12 a la 19 casi no subía.

## Qué cambió

- **Vida de la zona 2:** Skeleton 50 → 75, Skull 20 → 30, Skeleton Mage 200 → 350, Black Knight 750 → 1.350, Necromancer 6.000 → 9.000.
- **Oleadas 11, 14, 15, 16, 18 y 19:** más Skeleton Mage; la 19 suma además dos Black Knight. La 12 pierde seis magos.
- **Oleadas 21, 24 y 25:** la 21 y la 24 bajan (la 21 se bajó otra vez en [[Freno por cantidad de torretas]]; eran un golpe para quien construye poco), la 25 sube.
- **Vida total por oleada, 11 a 20:** 3.860, 6.015, 5.825, 6.690, 8.185, 9.200, 11.125, 10.350, 14.250, 28.800.
- **Vida de la zona 2:** 56.000 → 104.300. Esencias de una partida completa: 7.814 → 7.916.

## Medido con un jugador automático

Colección de nivel 1, sin mejorar torretas y con +15% de daño cada 5 oleadas. El número es cuántas veces más vida aguantaría antes de perder el núcleo. Son una o dos partidas por caso, con azar distinto: sirven de orientación.

- **Usa el 40% de las barras, antes:** oleada 15, 3,3; oleada 19, 3,1; oleada 20, 1,9.
- **Usa el 40% de las barras, ahora:** oleada 15, 2,4; oleada 19, 1,8; oleada 20, 1,7. Se le escapan 1 a 3 enemigos en las oleadas 13, 14 y 21, y llega a la 25.
- **Usa todas las barras, antes:** oleada 11, más de 8; oleada 13, más de 11.
- **Usa todas las barras, ahora:** oleada 11, más de 4,8; oleada 20, 6. Llega a la 20 con 98 torretas y sin fugas.

## Probado

- Tests: 168 de 168. Nuevo: las oleadas 10 a 20 no pueden bajar más de 10% de una a la otra.

## Falta

- Quien usa todas las barras seguía holgado: ver [[Freno por cantidad de torretas]].
- Jugarlo a mano.
