---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Sí
commit:
---

# Correcciones chicas de la auditoría

Prioridad media de [[Auditoría 2026-12-29]], más lo que apareció en [[Balance de las zonas 4 y 5]].

- **Quitar una torreta con Shift + clic o clic del medio:** el primer clic avisa y el segundo, dentro de 2,5 s y sobre la misma torreta, la quita. `TurretPlacer.AskOrRemove`. El botón Quitar del panel sigue igual.
- **Barra del otro reino:** ahora cuenta los modificadores de velocidad de barra. `ShiftingWorldMechanic`.
- **Pasto de la celda:** vuelve siempre que se va una torreta, la saque el jugador, el Ángel Caído o el Verdugo. `CellSlot.Remove`.
- **Santuarios:** un cambio de zona nuevo reemplaza al que estaba en curso, así ninguno cae dos veces. `ShrineSystem.HandleZone`.
- **Oleada 14:** de 1.060 a 3.660 de vida, con Esqueletos y Magos detrás de las Calaveras.
- **Oleada 23:** de 6.250 a 15.850 de vida, con Vampiros y Ojos Malignos entre las Pesadillas.
- **GDD:** elecciones de modificadores (10), hitos (6), élites desde la zona 3, esencias (7.814) y vida por zona.

## Probado

- 147 tests de EditMode (1 nuevo: ninguna oleada es un pozo después de la anterior).
- En Play: los dos clics, el aviso en español y el límite de tiempo; el pasto que vuelve; la barra de torretas de 5,5 a 6,6 por segundo con +20%; dos cambios de zona en 1 s sin errores.

## Falta mirar

- Los clics se probaron por código, no con el mouse.
- La dificultad de la 14 y la 23 en una partida real.
