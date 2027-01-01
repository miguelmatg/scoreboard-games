# Repetidor de reserva

Los móviles hablan directamente con la tele. Cuando no pueden (Android 17 sin el permiso «Dispositivos cercanos», una wifi que separa a los aparatos, datos móviles…), `assets/js/reserva.js` pasa los mensajes por este repetidor. El camino directo se prueba siempre primero.

Es un Worker de Cloudflare con un Durable Object por sala. No guarda nada.

## Coste

Está pensado para el **plan gratuito**. Al agotar el cupo del día, Cloudflare [corta](https://developers.cloudflare.com/workers/platform/limits/) con un error hasta las 00:00 UTC, y lo mismo con los [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/). Solo falla la reserva: quien conecta directo sigue jugando. No contrates el plan de pago, porque ahí el exceso sí se cobra.

## Protección

La web y el repositorio son públicos, así que la dirección también. No hay claves que se puedan copiar; hay topes (en `src/index.mjs` y `wrangler.jsonc`):

- Solo se entra en una sala abierta ahora mismo por una pantalla. Al cerrarse la pantalla se echa a todos.
- Nadie puede quedarse una sala que ya está abierta.
- 24 móviles por sala, 1 MB por mensaje y un ritmo máximo de mensajes por conexión.
- 60 conexiones nuevas por minuto y por dirección de internet (aproximado, lo cuenta Cloudflare).
- Un navegador solo entra desde `https://miguelmatg.github.io`. Un programa puede fingirlo, por eso están los demás topes.

Aun así, alguien con ganas puede gastar el cupo de un día. Lo peor que pasa es que ese día no hay reserva.

## Ponerlo en marcha

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up>.
2. En **Workers & Pages**, **Create application**, conecta GitHub y elige solo el repositorio `scoreboard-games`.
3. Nombre `salas`, directorio raíz (**Root directory**) `reserva`, sin comando de build y con `npx wrangler deploy` para desplegar.
4. Despliega y copia la dirección, `https://salas.<cuenta>.workers.dev`. Al abrirla dice «Repetidor de las salas en marcha».
5. Ponla en `DIRECCION` de `assets/js/reserva.js`, con `wss://` en vez de `https://`.

Para apagarlo, deja `DIRECCION` vacía.

## Probarlo

`tests/reserva.test.js` lo prueba en memoria. De verdad, en local: `npx wrangler dev --var ORIGENES:http://localhost:8123` en esta carpeta y `globalThis.SALA_RESERVA = 'ws://localhost:8787'` en la página.
