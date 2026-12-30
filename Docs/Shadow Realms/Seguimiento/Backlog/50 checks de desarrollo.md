---
tags: [shadow-realms, backlog, seguimiento]
estado: Hecho, faltan los que necesitan jugadores
fecha: 2026-12-30
probado_en_play_mode: Parcial
commit:
---

# 50 checks de desarrollo

Lista de David Norman ([50 checks for game developers](https://davidnorman.dev/game-checks/)) aplicada a Shadow Realms sobre el commit `39d8bd7`. Se eligieron los de estrategia y roguelike, más los generales que se podían comprobar.

**Cómo se probó:** el editor abierto era el de otro proyecto. Por eso se clonó el repo en una carpeta temporal y ahí se corrieron los tests, una medición en Play Mode, un build de Windows y el benchmark del proyecto. No se jugó ninguna partida a mano.

## Fallan

- **025, mismo resultado a distintos FPS.** Preparación: `TurretShooter` y un enemigo por cada velocidad, 30 s a 30, 60, 120 y 240 FPS, en x1 y x3. Observado: el Purifier (5 disparos por segundo) hace 4,00 a x3 y 60 FPS. Los enemigos caminan casi igual, con 5% de diferencia como máximo. Corregido el mismo día: [[Cadencia de torretas según los FPS]].
- **011, el tráiler promete lo que hay.** Preparación: cuadros del tráiler y las 10 capturas contra los datos del juego. Observado: dicen 30 oleadas, 3 zonas y 3 jefes; son 51, 5 y 6. La acción del primer plano, colocar un camino, sí se puede hacer apenas empieza una partida sin tutorial. Siguiente paso: [[Tráiler y capturas dicen 30 oleadas]].
- **028, reconocer sin color.** Preparación: capturas 01, 04 y 05 en grises. Observado: fuego, hielo y camino normal se distinguen; las zonas malditas casi no se ven. Siguiente paso: [[Zonas malditas sin depender del color]].
- **024, repetir una partida con su semilla.** Preparación: búsqueda en el código. Observado: no hay semilla. Las ofertas, las zonas y los santuarios usan el mismo azar global que los efectos visuales, así que no se puede repetir una partida para reproducir un error. Siguiente paso: un `System.Random` propio para el juego, con la semilla en el registro. Es también la base del desafío diario, que el [[Roadmap]] deja para después de publicar.
- **031, recuperarse de una interrupción.** Preparación: lectura del guardado. Observado: se guarda al ganar, perder o salir desde la pausa. Cerrar la ventana, Alt+F4 o un cuelgue pierden todo lo ganado. Siguiente paso: registrar las esencias al terminar cada oleada, cuidando de no pagarlas dos veces.

## Pasan con observaciones

- **002, entender por qué se perdió.** Observado: la pantalla de derrota no dice qué enemigos llegaron al núcleo. Falta preguntarle a un jugador. Siguiente paso: [[Decir por qué se perdió]].
- **003, una táctica que le gana a todo.** Observado, solo con datos: la Guillotina le saca al Rey 1% de la vida cada 4 s, unos 200 de daño por segundo contra 6,8 de una Sniper a nivel 1. Siguiente paso: anotar en las próximas pruebas cuántas victorias la usaron.
- **010, clip sin sonido.** Observado: camino, cambio de reino y torretas se entienden en los primeros 9 s y los carteles ayudan. "NEVER BOTH AT ONCE" cae sobre una escena de la oleada 27 muy cargada. Siguiente paso: poner ese cartel sobre un cambio de reino con pocos enemigos.
- **020, un guardado viejo en un build nuevo.** Observado: hay migración y los hitos no se pagan dos veces, con test. La curva nueva baja de nivel a quien ya jugó: 5.700 XP eran nivel 10 y ahora son 7. No se cargó un guardado viejo real. Siguiente paso: no tocar más la curva después del primer build público, o guardar el nivel alcanzado.
- **021, la peor escena en el equipo mínimo.** Preparación: build a 1920x1080, oleada 27, x3, 12 torretas, en un i9-12900K con RTX 4070 SUPER. Observado: 4,8 ms de promedio, p99 de 8,7 ms y 6 cuadros de 3.055 por encima de 16,7 ms. Sin errores. No hay equipo mínimo definido. Siguiente paso: repetirlo en una PC modesta y con las oleadas 37 y 49.
- **048, recrear un build viejo.** Observado: no hay etiquetas en git, la versión sigue en 0.1.0 y `unity-mcp` apunta a `#main`. `packages-lock.json` sí fija el resto. Siguiente paso: subir la versión y crear una etiqueta en cada build que salga.
- **033, una descripción con dos lecturas.** Observado: "Protects nearby turrets" del Warden no dice de qué. Podría ser de daño, pero bloquea los ataques que anulan o destruyen torretas. Siguiente paso: decirlo así. El Warden está fuera de la versión de salida.

## Pasan

- **019, guardar sin conexión.** No hay telemetría ni red: el progreso es local.
- **023, compilar en otro lado.** El clon limpio importa en unos 3 minutos y pasa 169 de 169 tests. Fue en la misma PC. Siguiente paso: repetirlo en otra.
- **032, el arreglo de ayer sigue.** Con las oleadas y la vida anteriores a `4d566b3` falla un solo test, el que vigila las oleadas 10 a 20. Con las actuales pasan todos.
- **036, encontrar el motivo de un cambio.** El freno desde 20 torretas y su 8% se explican solos en [[Freno por cantidad de torretas]], con mediciones.
- **038, una acción bloqueada dice qué falta.** La colección muestra el reino y el nivel que piden, y el cambio de reino, los segundos que quedan.
- **046, sobrevivir sin un plugin.** Sin `unity-mcp` el proyecto compila y los tests corren igual.

## Tiempos

- **016, de terminar a publicar:** importar de cero, 3 minutos; build de Windows sin caché de shaders, 7 min 49 s, con otra copia de Unity corriendo a la vez. El build pesa 351 MB.

## Sin probar

Necesitan una persona que no conozca el juego:

- **001**, qué decisión queda cuando ya se domina.
- **005**, si se divierte antes de que termine el tutorial, que tiene 19 pasos.
- **006 y 007**, si guarda recursos y si se arriesga por una zona maldita.
- **009, 012 y 014**, qué entiende de la imagen, si la reconoce y qué espera del texto de la tienda.
- **029**, si sabe qué hacer sin ayuda.
- **037**, si entiende un cambio anunciado.

Necesitan algo que todavía no existe:

- **013**, encontrar la demo: no hay página ni demo.
- **022**, cambiar de dispositivo: no hay soporte de mando. Pesa para Steam Deck.

El resto no se eligió por género o porque repite algo ya cubierto.

## Orden recomendado

1. ~~Cadencia según los FPS.~~ Hecho.
2. Guardar lo ganado en cada oleada.
3. Forma propia para las zonas malditas.
4. Capturas y tráiler, después de los cambios visuales.
5. Una prueba con alguien de afuera que cubra 002, 005 y 029 en la misma sesión.
