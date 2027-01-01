---
tags: [shadow-realms, backlog, localizacion]
estado: Hecho, falta la revisión de nativos
fecha: 2027-01-01
probado_en_play_mode: Parcial
commit: ab49bd3
---

# Siete idiomas nuevos

Alemán, portugués de Brasil, francés, chino simplificado, ruso, coreano y japonés. El orden sale de [[Países e idiomas para tower defense]].

## Qué cambió

- **Textos:** 670 entradas por idioma en `Assets/Resources/Localization/` (`de`, `pt`, `fr`, `zh`, `ru`, `ko`, `ja`).
- **Opciones:** el selector recorre los nueve idiomas, cada uno con su nombre propio.
- **Primera vez:** el juego arranca en el idioma del sistema si está en la lista. Si no, en inglés. El chino tradicional también arranca en inglés.
- **Plurales rusos:** una entrada puede llevar tres formas, `{0:враг|врага|врагов}`.
- **Textos largos:** una traducción que no entra en su lugar se achica hasta un 60 %. Los textos en inglés no cambian.
- **Pantalla de juego:** el botón de cambiar cartas es más ancho y el nombre del reino tiene un alto fijo, para no pisar el texto de abajo.

## Letras

- Jersey 15 no tiene letras rusas, chinas, japonesas ni coreanas. Esos cuatro idiomas usan **Fusion Pixel Font** 2026.11.10 (TakWolf, licencia OFL 1.1), también pixelada.
- Las originales y sus licencias están en `Assets/UI/Fonts/Fusion/`. El ruso sale de la misma fuente que el chino.
- El juego usa `Resources/Localization/Font_zh`, `Font_ru`, `Font_ko` y `Font_ja`: solo tienen las letras que aparecen en los textos, y se cargan al elegir el idioma.
- Ya no depende de las fuentes de Windows. Quedan como respaldo si falta alguna de las cuatro.
- **Al cambiar textos:** correr `Tools > Shadow Realms > Rebuild letter fonts`. Un test avisa si falta una letra.

## Comprobado

- Tests: mismas entradas que en español, partes que cambian, teclas, plurales rusos y letras disponibles, por cada idioma.
- En Play, en los nueve idiomas y a 1920x1080: menú, Progreso, Colección, Opciones, cartas, modificadores, tutorial completo, consejos, panel de torreta, pausa y resultado. Ningún texto queda cortado.
- El más achicado es "Tutorial" en japonés, al 65 %.

## Falta

- Que una persona nativa revise cada idioma antes de publicar, sobre todo el chino.
- Una partida completa en alguno de los idiomas nuevos, y otras resoluciones.
- Probarlo en una build.
- Incluir la licencia OFL de la fuente con el juego y nombrarla en los créditos.
- Los textos de la tienda de Steam en estos idiomas.
- Decidir si el español sigue con voseo.

## Para agregar textos

El texto va en inglés en el código y suma un renglón en **cada** archivo de idioma. Los tests avisan si falta en alguno.
