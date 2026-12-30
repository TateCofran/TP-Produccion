---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-30
probado_en_play_mode: Sí
commit: "34ea396"
---

# Zonas malditas sin depender del color

Sale del check 028 de [[50 checks de desarrollo]].

## Notas

- En la captura 05 pasada a grises, las zonas doradas se siguen viendo y las rojas casi desaparecen en la niebla.
- **Contraste del rojo `ff2f3d`** contra los tonos medios de la niebla: 1,2 en el Reino Mortal y 1,1 en el de las Sombras. Lo recomendado para un elemento de la interfaz es 3.
- El dorado tiene más contraste con los tonos medios (1,9 y 2,6), pero cae a 1,0 sobre la niebla más clara.
- La zona maldita usa el mismo ícono de recompensa, teñido de rojo. Es una decisión de riesgo (dos premios y un grupo de élite), así que confundirla cuesta caro.
- **Lo que sí funciona sin color:** fuego, hielo y camino normal se distinguen por textura y por ícono en las cartas.

## Qué cambió

- Detrás del ícono de la recompensa hay una placa casi negra con borde claro y picos. La placa resalta sobre la niebla clara y el borde sobre la oscura.
- La recompensa se sigue viendo adentro, en rojo.
- **Zonas doradas:** la misma placa, pero redonda y con borde dorado, como una moneda. Redondo es premio y con picos es riesgo.
- Código: `FogVoxelRenderer.AddPlate`.

## Probado

- Capturas en Play de lejos y de cerca, en los dos reinos, en color y en grises: las dos se distinguen de la niebla y entre sí. Tests: 181 de 181.

## Falta

- Mirarla con un simulador de daltonismo.
