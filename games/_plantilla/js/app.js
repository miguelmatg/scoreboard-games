/* Interfaz del juego. Depende de assets/js/core.js (SB) y js/rules.js. */
{
  const { $, esc, store } = SB;
  const STORE = store('juego-v1'); // una clave propia por juego
  let S = STORE.load() || { players: [], rounds: [] };
  const render = () => {
    $('app').innerHTML = `<p class="hint">Aquí va el marcador.</p>`;
    STORE.save(S);
  };
  render();
}
