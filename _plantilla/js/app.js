/* Interfaz del juego. Depende de assets/js/core.js (SB), assets/js/exit.js y js/rules.js. */
{
  const { $, esc, store } = SB;
  const STORE = store('juego-v1'); // una clave propia por juego
  let S = STORE.load() || { players: [], rounds: [] };
  // Salir al menú: pide confirmación con partida a medias y avisa a la home para que ofrezca seguirla.
  // Cambia 'juego' por el slug de la carpeta y ajusta cuándo hay partida en curso.
  const syncExit = SB.exitToMenu({
    slug: 'juego',
    inProgress: () => S.rounds.length > 0,
    status: () => `Ronda ${S.rounds.length + 1}`,
  });
  const save = () => { STORE.save(S); syncExit(); };
  const render = () => {
    $('app').innerHTML = `<p class="hint">Aquí va el marcador.</p>`;
    save();
  };
  render();
}
