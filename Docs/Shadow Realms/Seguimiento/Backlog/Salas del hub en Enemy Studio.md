---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-22
probado_en_play_mode: "Parcial"
commit: ""
---

# Salas del hub en Enemy Studio

Parte del [[Backlog]].

## Notas

- Taller, tiles: la losa sale de la cantera, se talla en el banco y el tile va a la cinta.
- Taller, torretas: la base del horno, los engranajes y la esencia se juntan en el banco; la torreta va a la cinta.
- Depósito, tiles: de la cinta a la pila y de la pila al pozo.
- Depósito, torretas: de la cinta a la estantería y de la estantería al pozo.
- Los constructores rodean los muebles. Los bancos y las cintas bajaron a la altura de la cintura.
- Las piezas viajan centradas en los tubos y cruzan los muros por aberturas con collar.

## En Unity

- La escena `Menu` usa la entrada y las tres salas de `Assets/Models/Hub/Hub.glb`. `HubStage` mueve la cámara, las puertas y la luz; `HubHalls` y `HubCrew`, a los constructores.
- *Progression* y *Loadout* usan el diseño del Studio y conservan su lógica: [[UI de partida y menú]].
- El decorado anterior quedó en la escena, apagado, en `Decorado anterior (apagado)`.
- Si cambian las salas: *Exportar a Unity* en Entrada + Hub. Si cambian las luces o los botones: `Shadow Realms > Voxel > Instalar entrada y hub en el menú`.

## Falta

- Mirar las salas en movimiento y decir si el ritmo gusta.
