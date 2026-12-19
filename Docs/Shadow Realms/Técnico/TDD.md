---
title: Technical Design Document v2.0
aliases: [Technical Design Document, TDD v2.0]
tags: [shadow-realms, tecnico, tdd]
---

> La arquitectura actual, con diagramas de sistemas y de datos, está en [[Arquitectura]].

# Propuesta Técnica y Funcional - Shadow Realms

# 1. Análisis Funcional

## 1.1 Identificación de Actores

En esta sección se identifica a los actores a los que irá dirigido el producto. Todos los usuarios serán jugadores, por lo que existe un único actor (en caso de un juego Single Player).

- **ACT-01 Jugador** — Versión: V1; Descripción: Usuario/ Jugador de la aplicación

## 1.2 Objetivos

En esta sección se identifican los objetivos del proyecto.

**Plantilla de objetivos**

- **ID y Nombre**: OBJ-XY
- **Versión**: Número de Versión
- **Descripción**: Descripción detallada del contenido
- **Prioridad**: Implementación de la estructura general del videojuego
- **Estado**: Implementado/No implementado
- **Otra información**

**Objetivos**

- **OBJ-01 Diseño del Videojuego** — Versión: V1; Descripción: Implementación de la estructura general del videojuego; Prioridad: Muy alta; Estado: Implementado
- **OBJ-02 Creación de la UI** — Versión: V1; Descripción: Crear una interfaz de usuario que sea fácil de navegar y entender; Prioridad: Muy Alta; Estado: Parcialmente Implementado; Otra información: Menú principal (Jugar - Opciones - Salir); Menú de pausa; HUD (Jugar - Mejoras permanentes); Pantalla Victoria; Pantalla Derrota
- **OBJ-03 Programación de la mecanicas basicas del videojuego** — Versión: V1; Descripción: Implementar y asegurar el correcto funcionamiento de las mecánicas básicas del juego.; Prioridad: Muy Alta; Estado: Parcialmente Implementado; Otra información: Mecánicas:; ● Movimiento de Cámara; ● Sistema de colocación de tiles; ● Sistema de colocación de torretas; ● Sistema de vida, daño de las torretas y de los enemigos; ● Movimiento del enemigo sobre el tile
- **OBJ-04 Creación de nivel** — Versión: V1; Descripción: Diseñar, desarrollar y testear un nivel beta que demuestre las principales mecánicas del juego.; Prioridad: Muy Alta; Estado: Implementado
- **OBJ-06 Creación de sonido del juego** — Versión: V1; Descripción: Se implementara la música y efectos de sonido del videojuego; Prioridad: Media; Estado: Implementado; Otra información: Tanto la música como los efectos de sonidos serán obtenidos de fuentes externas
- **OBJ-07 Implementar assets en el juego** — Versión: V1; Descripción: Implementar assets propios y ajenos al videojuego; Prioridad: Alta; Estado: Implementado; Otra información: Arte de: Enemigos, jugador, niveles y UI

## 1.3 Especificación de requisitos

En esta sección se describen los requisitos de la aplicación, dando a conocer las funcionalidades a desarrollar y la información necesaria para el conocimiento del juego. La siguiente tabla muestra una plantilla de cómo van a ir organizados/definidos los requisitos del sistema.

**Plantilla de requisitos**

- **ID y Nombre**: RQF-XY
- **Versión**: v1
- **Descripción**: Descripción detallada del contenido
- **Dependencias**: Requisitos necesarios para su funcionamiento
- **Prioridad**: Nivel de importancia en la implementación
- **Frecuencia de Uso**: Uso del contenido
- **Otra información**: Comentarios

### 1.3.1 Requisitos funcionales

Se muestran divididas en listas las funcionalidades que debe tener la aplicación. Todos los requisitos son versión v1.

- **RQF-01 Mover Cámara hacia la derecha** — Descripción: El sistema deberá poder detectar si la tecla "D" del teclado es presionada, entonces la cámara podrá moverse hacia la derecha.; Dependencias: Cámara, Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-02 Mover Cámara hacia la izquierda** — Descripción: El sistema deberá poder detectar si la tecla "A" del teclado es presionada, entonces la cámara podrá moverse hacia la izquierda.; Dependencias: Cámara, Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-03 Mover Cámara hacia adelante** — Descripción: El sistema deberá poder detectar si la tecla "W" del teclado es presionada, entonces la camara podrá moverse hacia adelante; Dependencias: Cámara, Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-04 Mover Cámara hacia atrás** — Descripción: El sistema deberá poder detectar si la tecla "S" del teclado es presionada, entonces la cámara podrá moverse hacia atrás; Dependencias: Cámara, Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-05 Colocacion de torretas** — Descripción: El sistema verificará si el click izquierdo del mouse es presionado sobre el botón de la torreta, entonces el jugador colocará la torreta; Dependencias: Jugador, UI, Torreta; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-06 Colocación de tiles** — Descripción: El sistema verificará si el click izquierdo del mouse es presionado sobre el tile correspondiente, entonces el jugador colocará el tile; Dependencias: Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-07 Cambio de mundo** — Descripción: El sistema deberá poder detectar si la tecla "J" del teclado es presionada, entonces el jugador podrá cambiar de mundo; Dependencias: Jugador; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-08 Muerte del jugador** — Descripción: Ejecutar la muerte del jugador al quedarse sin puntos de vida.; Dependencias: Colisión del núcleo del jugador con enemigos; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-09 Elección de torretas** — Descripción: El sistema debe permitir que el jugador seleccione qué torreta quiere posteriormente colocar; Dependencias: Jugador, UI, Torreta; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-10 Elección de tile** — Descripción: El sistema debe permitir que el jugador seleccione el tile; Dependencias: Jugador, UI, tile; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-11 Elección de Modificador** — Descripción: El sistema debe permitirle al jugador elegir un modificador (cada 3 waves).; Dependencias: Jugador, UI, Waves; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-12 Mejora de torretas** — Descripción: El sistema incrementará el nivel de la torreta de tipo X cada vez que el jugador construya o seleccione otra torreta del mismo tipo, mejorando sus atributos asociados.; Dependencias: Jugador, UI, Torreta; Prioridad: Alta; Frecuencia de Uso: Alta
- **RQF-13 Reproducir música de fondo** — Descripción: Reproducir las canciones que suenan de fondo en cada parte del juego.; Dependencias: Menú, Niveles; Prioridad: Media; Frecuencia de Uso: Alta; Otra información: La música de fondo estaría en el nivel, y cambiaria de música dependiendo del mundo en el que se está
- **RQF-14 Reproducir efectos de fondo** — Descripción: El sistema deberá, ante determinadas acciones, reproducir el efecto de sonido designado para ello; Dependencias: Jugador, enemigos, torretas, tiles; Prioridad: Media; Frecuencia de Uso: Alta
- **RQF-15 Menú Pantalla de derrota** — Descripción: El sistema deberá mostrar al usuario un menú cuando el personaje pierda todos sus puntos de vida.; Dependencias: Muerte del jugador; Prioridad: Alta; Frecuencia de Uso: Alta; Otra información: Este menú contendrá:; ● Un botón de Salir al hub; ● Título Game Over
- **RQF-16 Menú Pantalla de victoria** — Descripción: El sistema deberá mostrar al usuario un menú cuando el personaje cumpla las condiciones de victoria.; Prioridad: Alta; Frecuencia de Uso: Alta; Otra información: Este menú contendrá:; ● Un botón de Volver al hub
- **RQF-17 Salir del juego** — Descripción: Que se pueda salir del juego en la pantalla de derrota o en el menú de pausa; Dependencias: Menú, botón de salir; Prioridad: Media; Frecuencia de Uso: Media

## 1.4 Casos de uso

En esta sección se describe el comportamiento entre el sistema y los actores que harán uso de él.

Dado que es un juego de un solo jugador para PC, sólo habrá un actor que es el mismo jugador.

### 1.4.1 Diagrama de casos de uso

El diagrama especifica los casos de uso del videojuego implementado los objetivos principales.

*[Diagrama en el documento original]*

# 2. Diseño Técnico

## 2.1 Diagrama de clases del diseño

En esta sección se llevará a cabo una presentación sobre las clases que conforman el sistema y cómo se relacionan, permitiéndonos conocer la estructura del sistema.

Los diagramas de clases actuales están en [[Arquitectura]].

- Diagrama: Sistema de Torretas *[imagen en el documento original]*
- Diagrama: Sistema de Enemigos *[imagen en el documento original]*

# 3. Implementación

En esta sección se explica cómo se ha desarrollado la estructura y el diseño especificados.

## 3.1 Organización

La organización de carpetas y archivos de todos los assets del juego.

- **Assets:**
  - **Animations:** contiene todas las animaciones empleadas en el videojuego. A su vez, está dividida en subcarpetas (Enemy, Buttons) para mayor organización.
  - **Material:** materiales del Núcleo.
  - **Materials:**
    - **Turrets:** materiales de las torretas.
  - **Models:**
    - **Turrets:** modelos de las torretas.
      - **M_Tesla Turret:** materiales de la Tesla Turret.
    - **Texture**
    - **path:** modelos de los caminos/path.
      - **M_DPS:** materiales del path de daño.
      - **M_Slow:** materiales del path de slow.
      - **M_Stun:** materiales del path de stun.
    - **Enemies:** modelos de los enemigos.
      - **Zone1**
    - **Effect**
    - **core:** modelo del Núcleo.
  - **Prefabs:** se encuentran las plantillas de los objetos, es decir, objetos los cuales se quiere que mantengan propiedades específicas para su posterior utilización.
    - **Effects**
    - **Enemies:** prefabs de los enemigos.
    - **Turrets:** prefabs de las torretas.
    - **UI**
  - **Scenes:**
    - **GameScene:** escena principal donde se desarrollará el juego.
    - **Menu:** primera escena que aparece antes de comenzar el juego.
    - **Result Scene:** escena de pantalla de resultados luego de finalizar la partida.
  - **Scriptable Object:** en esta carpeta se guardan datos que el juego necesita de forma reutilizable. Los Scriptable Objects permiten tener la información separada de las escenas y de los prefabs, lo que ayuda a mantener todo más ordenado y fácil de ajustar. Se usan para cosas como estadísticas de enemigos, tiles, torretas, waves, evitando repetir datos y haciendo que sea más práctico trabajar en el proyecto. Está organizada en subcarpetas, cada una correspondiente a los distintos elementos del juego (enemigos, tiles, torretas, waves/oleadas de enemigos), para mayor claridad y organización de los datos.
    - **Enemies:**
      - **Zone1**
    - **Tiles:**
      - **Basic**
      - **Dps**
      - **Slow**
      - **Stun**
    - **Turrets**
    - **Wave**
  - **Scripts:** esta carpeta tiene todos los códigos en C# que controlan el comportamiento del juego. Acá se define la lógica de las torretas, el Núcleo, los enemigos, oleadas, el cambio de mundos, proyectiles, UI, Cámara, escenas. Incluye subcarpetas correspondientes a cada elemento relevante del juego mencionados anteriormente. Dentro de las mismas hay, a su vez, carpetas correspondientes a las interfaces que se usan para organizar comportamientos comunes entre distintas clases.
    - **Camera:** scripts para controlar el movimiento de cámara.
    - **Core:** script que maneja la vida del Núcleo.
    - **Editor**
    - **Enemies:** scripts de los enemigos.
      - **Interfaces:** scripts de las interfaces de enemigos.
      - **Variables:** scripts de las variantes de enemigos.
    - **MainMenu:** scripts del menú principal.
    - **Projectiles:** scripts de stats de los proyectiles, inicialización de pool de proyectiles.
    - **ResultScene:** script para controlar la pantalla de resultados.
    - **Tiles:**
      - **Dijkstra**
      - **Grid:** scripts para manejar la generación de tiles.
      - **Interfaces:** scripts de las interfaces de los tiles.
      - **Pooling:** script para inicializar pool de tiles.
      - **SpatialLocation:** scripts para manejar la ubicación y orientación de los tiles.
    - **Turret:**
      - **Data:** scripts para manejar las stats de las torretas.
      - **DupeSystem:** scripts para manejar los niveles de las torretas.
      - **Interface:** scripts de las interfaces de las torretas.
      - **Manager:** scripts que se encargan de controlar el sistema de torretas.
      - **Variants:** scripts de las variantes de enemigos.
    - **UI**
  - **Shader**
  - **Sounds:** archivos de los sonidos del juego.
  - **Sprites:** en esta carpeta se guardan las imágenes usadas en el proyecto para los distintos elementos del juego. Está organizada en las siguientes subcarpetas:
    - **Card**
    - **Effect**
    - **MainMenu**
    - **ResultsScene**
    - **Stat Panel**
    - **TimeSpeed**
    - **UI**
  - **Visual Effects:** archivos de los efectos visuales de torretas, disparos, etc.
