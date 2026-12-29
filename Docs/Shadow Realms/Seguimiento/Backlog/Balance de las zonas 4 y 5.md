---
tags: [shadow-realms, backlog]
estado: Hecho, falta partida real
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit:
---

# Balance de las zonas 4 y 5

Puntos 1, 2 y 3 del balance de [[Auditoría 2026-12-29]]. Detalle por oleada en [[Oleadas]].

- **Vida total:** zona 4 de 220.490 a 316.650; zona 5 de 357.600 a 470.600. La 51 no cambió.
- **Sin bajón:** la 31 pasa de 9.100 a 16.900 y la 34 ya está en 31.200. Sigue habiendo un respiro después de cada jefe.
- **Recetas propias:** la zona 4 aprieta con hordas de Diablillos y Sabuesos; la 5, con muros de Centinelas curados por Medusas.
- **Esencias:** zona 4 de 1.218 a 2.129; zona 5 de 1.218 a 2.267 (la 3 da 1.985). Bruto de Magma 4, Centinela 6, Verdugo y Heraldo 20.
- **Test nuevo:** cada zona tiene más vida y paga más que la anterior, y su jefe es la oleada más dura.

## Probado

Tablero automático en Play a x6, con 1,8 torretas por oleada (6 tipos), hasta 45 piezas y 8% de daño cada 5 oleadas:

- Oleadas 28, 33, 35, 37, 43, 45, 47, 49 y 50: sin fugas.
- Se le escapan los jefes de la 30 y la 40 y las dos mitades del Rey en la 51.
- Si nunca cambia de reino, se le fugan 130 de los 130 Sabuesos de la 33.

## Falta mirar

- Una partida real: el tablero no elige modificadores ni arma sinergias.
- Rendimiento con 200 enemigos en la 37.
- Más esencias adelantan el final de la progresión: una primera victoria da cerca de 3.840 XP por barra más hasta 1.800 de hitos.
- La oleada dura entre 75 y 170 s a x1, así que una partida a x1 pasa de los 45 a 60 minutos que estima el GDD.
- Error visto en la simulación, corregido en [[Correcciones chicas de la auditoría]]: si la zona cambia dos veces en pocos segundos, un santuario puede caer dos veces (`ShrineSystem.Fall`, `ArgumentOutOfRangeException`). Aparece al saltar oleadas; en una partida normal hay 10 oleadas entre cambios.
