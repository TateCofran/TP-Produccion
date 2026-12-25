---
tags: [shadow-realms, backlog]
estado: "Pasado a Unity, falta balance"
fecha: 2026-12-24
probado_en_play_mode: "No"
commit: "97f0247"
---

# Zonas, santuarios y jefe final en Enemy Studio

Parte del [[Backlog]]. Vista *Zonas + Santuarios* de Enemy Studio. Pasado a Unity en [[Zonas, santuarios, jefe final y tutorial en Unity]].

## Zonas

- La estética cambia al derrotar al jefe de cada zona: una onda sale de donde cayó y cambia piso, luz, aire, decorado y enemigos.
- Zona 1 *Goblin Woods*, 2 *The Boneyard*, 3 *Crimson Court*: mismos enemigos de hoy, con aspecto propio.
- **Zona 4 *The Cinder Forge* (31 a 40):** Diablillo, Sabueso de Brasas, Bruto de Magma, Verdugo de Hierro (mini-jefe) y Rey Forjador (jefe).
- **Zona 5 *The Rift* (41 a 50):** Acechante, Medusa del Vacío, Centinela de Cristal, Heraldo de la Grieta (mini-jefe) y Devorador (jefe).
- **Arena final *Between 2 Worlds*:** medio tablero en cada reino. Jefe final: Rey Escindido, mitad Mortal y mitad Shadow, con un clip *Split* en el que se parte en dos.

## Santuarios y guarida

Son el destino de los caminos: se ven desde el comienzo y se activan cuando un camino llega. Ocupan 3x3 celdas y alcanzan 3 celdas desde su borde.

- **Forge:** las torretas cercanas hacen +50% de daño.
- **Watchtower:** +30% de alcance y despeja la niebla.
- **Graveyard:** los enemigos que mueren cerca dan el doble de esencias.
- **Obelisk:** las torretas cercanas usan su bono de reino en los dos mundos.
- **Boss lair:** si el camino llega antes que el jefe, aparece con 25% menos de vida.

### Qué pasa adentro

| Lugar | Dormido | Activo |
|---|---|---|
| Forge | Uno remueve las brasas, el herrero cabecea sobre la maza y el fogonero duerme | Uno saca el acero y lo sostiene, el herrero lo martilla, lo templan en el barril y va al cajón: espada, hacha o escudo. El fogonero mueve el fuelle y el fuego responde |
| Watchtower | El vigía revisa la barra trabada y el cartógrafo relee un mapa con niebla | El vigía empuja la barra que gira la lente; el cartógrafo da vuelta cada parte del mapa cuando la luz la descubre |
| Graveyard | El sepulturero duerme sobre la pala y el cuidador tiembla | Uno cava; el otro recibe un alma en el farol, la vuelca en el altar y salen dos esencias |
| Obelisk | Un cantero por reino talla su mitad | Juntan dos cristales en el altar y el pulso sube hasta la punta |
| Boss lair | Un preso en la jaula y un explorador escondido | Cae la reja, el preso sale y tira las monedas del cofre; el explorador clava el escudo |

### Encendido y apagado

- Clips: *Idle*, *Activate*, *Active* y *Deactivate*. Cada uno empieza en la pose en la que termina el anterior.
- Nada se achica ni se agranda: las luces se encienden, el fuego sube desde las brasas y los objetos salen de algún lado.
- Al apagar, la luz baja enseguida y la cuadrilla termina lo que estaba haciendo antes de volver a dormir.

## Animaciones de los enemigos de las zonas 4 y 5

| Enemigo | Caminata | Habilidad | Muerte |
|---|---|---|---|
| Diablillo | Saltitos con la horquilla en alto | Trompo en el aire y clavada | Queda clavado de cuernos, pataleando |
| Sabueso de Brasas | Galope | Se para, aúlla y golpea el piso | Patina con el pecho y se apaga la crin |
| Bruto de Magma | Con los nudillos, como gorila | Arranca lava del piso | Se desarma en piedras |
| Verdugo de Hierro | Arrastra la cuchilla | Molinete de dos vueltas | De rodillas sobre la cuchilla y de cara |
| Rey Forjador | Martillo al hombro, pisadas pesadas | Tres martillazos crecientes | Se ahoga el horno y cae sentado |
| Acechante | Zancadas bajas, cabeza quieta | Se enrosca y corta en cruz | Marioneta a la que le cortan los hilos |
| Medusa del Vacío | Nada a chorros | Se cierra y abre los tentáculos girando | Baja hamacándose como paracaídas |
| Centinela de Cristal | Bloques que se levantan y caen | Se junta en una muralla | Los bloques caen de a uno |
| Heraldo de la Grieta | Apoya el báculo como peregrino | Los anillos forman un portal | Los anillos caen al piso y lo tragan |
| Devorador | Una joroba recorre el cuerpo | Se yergue y aspira barriendo | Se retuerce y los segmentos se sueltan |

## Habilidades de los enemigos de las zonas 4 y 5

El efecto sigue a la animación: cada onda sale cuando el golpe toca el piso. Los números son propuestas. Una celda mide 2 m.

| Enemigo | Habilidad | Qué hace |
|---|---|---|
| Diablillo | Ember Leap | Salta 3 m hacia adelante; en el aire no le pegan |
| Sabueso de Brasas | Pack Howl | Los aliados a 5 m corren 60% más rápido durante 4 s |
| Bruto de Magma | Magma Shell | Ocho placas de piedra absorben daño hasta romperse |
| Verdugo de Hierro | Executioner's Whirl | Con poca vida, destruye la torreta más cercana |
| Rey Forjador | Anvil Quake | Tres ondas de 4, 7 y 10 m apagan las torretas que tocan |
| Acechante | Rift Step | Desaparece y sale 4 m más adelante cortando |
| Medusa del Vacío | Void Bloom | Cura a los aliados a 5 m |
| Centinela de Cristal | Crystal Bulwark | Se planta 3,6 s y recibe mucho menos daño |
| Heraldo de la Grieta | Rift Gate | Un portal escupe dos enemigos más adelante |
| Devorador | Void Maw | Las torretas del cono de enfrente pierden alcance durante 5 s |
| Rey Escindido | Sundered Crown | A mitad de vida se parte en dos, uno por reino |

- *Range Drained* marca la torreta que perdió alcance.
- En el tablero la torreta destruida se reconstruye sola, solo para poder repetir la prueba.
- Arena final: se dieron vuelta los reinos del piso para que cada mitad del jefe pise el suyo.

## Decorado

- 15 piezas, 3 por zona, cada una con su propia escena animada (la mano que sale de la tumba, el cuervo que cambia de rama, el respiradero que estalla).
- Van solo cerca de los santuarios (5 por santuario) y la guarida (2): 22 en total, antes 67.

## Probado en el navegador

- Los 31 modelos nuevos se arman, se exportan a GLB y se vuelven a leer con todas sus mallas y clips.
- Santuarios y decorado nuevos: exportan a GLB completos y sus ciclos empalman sin saltos.
- Los 12 efectos de habilidades se exportan a GLB completos, y los de las zonas 4 y 5 y el jefe final se usaron en el tablero.
- Las transiciones, los dos reinos, los santuarios y la guarida, sin errores en la consola.

## Pendiente

- Probarlo y elegir valores: todos los números son propuestas.
- Definir vida y velocidad de los enemigos nuevos.
- Programar las habilidades en Unity: hoy son solo efecto y animación, sin lógica de juego.
- Medir el rendimiento de Anvil Quake: es el efecto más pesado (135 mil triángulos).
- Pasar a Unity: modelos, oleadas 31 a 50, jefe final, colores por zona en `VoxelTerrain.hlsl`, santuarios y guarida.
- Decidir cuántos santuarios salen por partida (idea: 3 o 4, a 3 o 4 tiles del núcleo).
