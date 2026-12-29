---
tags: [shadow-realms, backlog]
estado: Hecho, falta partida real
fecha: 2026-12-29
probado_en_play_mode: No
commit:
---

# Progresión más larga

**Por qué:** con las 51 oleadas, la primera victoria llevaba las barras casi al nivel 10. Decidido el 2026-12-29: tiene que durar más.

**Cambio:** `exponent` de `XpCurve.asset` pasa de 2 a 2,5. No cambian las esencias, los hitos ni qué se desbloquea en cada nivel.

XP total para llegar a cada nivel:

- **2:** 20 (igual)
- **3:** 133 (antes 100)
- **4:** 445 (antes 280)
- **5:** 1.085 (antes 600)
- **6:** 2.203 (antes 1.100)
- **7:** 3.967 (antes 1.820)
- **8:** 6.560 (antes 2.800)
- **9:** 10.180 (antes 4.080)
- **10:** 15.040 (antes 5.700)

Nivel de una barra nueva después de cada victoria, con las esencias repartidas y sin élites ni modificadores:

- **Primera:** 7 (antes 10)
- **Segunda:** 8
- **Tercera:** 9
- **Cuarta:** 10

Una primera partida perdida en la oleada 10 llega al nivel 4 si venció al jefe y al 3 si no.

- El XP guardado no se toca: el nivel se vuelve a calcular con la curva nueva, así que puede bajar.
- Test: `Progression_LastsSeveralVictories_AndStartsFast`.

## Falta

- Ver en partidas reales si el ritmo gusta. Élites, bounty, Colapso y modificadores suman esencias y lo aceleran.
