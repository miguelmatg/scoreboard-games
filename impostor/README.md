# El Impostor

Juego de fiesta para un solo móvil que se va pasando. Todos reciben la misma palabra secreta menos el impostor, que solo sabe la categoría (y una pista, si está activada). Cada uno dice una palabra relacionada, se debate y se vota en secreto en la rueda de reconocimiento.

## Cómo se juega

1. **Sospechosos.** De 3 a 12 jugadores, en el orden de la mesa. Cada uno hace su ficha: cara, piel, ojos, boca, peinado, barba, gafas o gorro, cuerpo, altura y ropa (o «Al azar»).
2. **Ajustes.** Impostores (1 por defecto, hasta jugadores − 2), pista sí o no, última oportunidad, vueltas de palabras, tiempos (turno, debate y votación) y categorías.
3. **Reparto.** Se pasa el móvil; cada uno mantiene pulsado para ver su papel y al soltar se tapa.
4. **Palabras.** Empieza alguien al azar, nunca un impostor, y se sigue la mesa.
5. **Debate** y **votación**: pasando el móvil, cada uno vota en secreto (o pasa).
6. **Revelación** con redoble y sello. Empate: gana el impostor. Si pillan al impostor y la última oportunidad está activada, puede ganar diciendo la palabra.
7. Con varios impostores se juega por eliminación hasta que caen todos o igualan a los inocentes.

Las estadísticas (esta partida y todas las del móvil) cuentan rondas, victorias de cada bando y cinco clasificaciones: más veces impostor, más victorias como impostor y como inocente, más votos acertados y más palabras acertadas en la última oportunidad.

## Archivos

```
index.html              Página del juego
icon.svg                Icono en la home (un sospechoso del kit)
css/theme.css           Tema: pared de comisaría, Anton y Barlow (solo tokens)
css/impostor.css        Componentes
js/rules.js             Reparto, turnos, votos y resultado (con tests)
js/estado.js            Máquina de estados de la partida (con tests)
js/stats.js             Estadísticas (con tests)
js/words.js             Palabras y pistas en 9 categorías (ver scripts/palabras)
js/fuente-palabras.js   Elige la palabra de cada ronda sin repetir
js/piezas.js            Piezas del kit de dibujos (generado: scripts/arte/generar-piezas.mjs)
js/avatar.js            Monta los avatares, la placa, el sello y la rueda
js/sonido.js            Efectos y música, con pitidos de reserva
js/app.js               Pantallas
sonidos/                Archivos de sonido y lista de los que faltan (ver su README)
```

Guarda la partida en `localStorage` (`impostor-v1`), el histórico del móvil en `impostor-historial` y los ajustes de sonido en `impostor-sonido`. Al recargar nunca se ve un papel destapado.

## Créditos

- Palabras: candidatos de WordNet en español del Multilingual Central Repository 3.0 (Gonzalez-Agirre, Laparra y Rigau, 2012), CC BY 3.0, revisados a mano.
- Dibujos: kit propio de piezas SVG (`scripts/arte/kit`).
- Sonidos: ver `sonidos/README.md`.

Más adelante: varios móviles conectados por QR o código y una pantalla asistente que narra la partida (aparcado de momento).
