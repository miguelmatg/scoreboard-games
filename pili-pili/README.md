# Pili Pili

Marcador guiado por rondas: configura la mesa (jugadores, orden, sentido de giro y límite de chilis) y en cada ronda pide la misión, las apuestas jugador a jugador y quién gana cada baza.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | Estructura de la página. |
| `css/pili-pili.css` | Estilos propios. Los comunes están en `assets/css/base.css`. |
| `js/rules.js` | Puntuación y misiones, sin interfaz. Probado en `tests/pili-pili.test.js`. |
| `js/icons.js` | Dibujos SVG. |
| `js/app.js` | Pantallas, navegación y menú. |
| `icon.svg` | Icono de la home. |

## Puntuación

- Cada jugador se lleva tantos chilis como bazas de diferencia entre lo que apostó y lo que hizo.
- El último en apostar no puede hacer que la suma de apuestas sea igual al número de cartas.
- Nadie baja de 0 chilis. La partida acaba cuando alguien llega al límite (7 por defecto) y gana quien tenga menos.
- Números malditos: +1 chili por cada baza ganada que contenga alguno de los números de la carta; se acumula durante la ronda.
- Misiones con cuenta atrás: **3 segundos** (mirar la mano antes de apostar) y **A ciegas** (memorizarla y jugar boca abajo). En las apuestas aparece el botón «Empezar cuenta atrás»: espera 1,5 s para coger las cartas y cuenta los segundos con pitidos y vibración. Los segundos se pueden ajustar (1–10).
- Misiones que cambian las apuestas o las bazas: **Prohibido el 0 / el 1** y **No copiar** (la apuesta prohibida sale tachada en el teclado), **Carta al azar** (se juega una baza más) e **Intercambio** (al ganar una baza avisa de que toca cambiar una carta).
- Misiones que cambian la cuenta: **Descarte de pilis** (acertar quita tantos chilis como lo apostado), **Primera y última** (+1 por cada una), **Números malditos** (+1 por baza maldita) y **Pareja** (sumas los chilis del jugador que elegiste).

La partida se guarda en `localStorage` con la clave `pilipili-v5`.
