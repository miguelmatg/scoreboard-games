/*
 * «Echar a todos los jugadores»: la confirmación, igual en todos los juegos con tele.
 * Depende de assets/js/core.js (SB) y de los estilos de assets/css/exit.css.
 *
 *   SB.confirmarEchar({ detalle, alEchar })
 *     detalle   qué va a pasar (texto, sin HTML)
 *     alEchar   lo que se hace si se confirma
 *
 * Lo marcado de entrada es «No, seguir», para que un toque o un Enter de más no eche a nadie.
 */
SB.confirmarEchar = ({ detalle, alEchar }) => {
  const dlg = document.createElement('dialog');
  dlg.className = 'sb-exit';
  dlg.setAttribute('aria-labelledby', 'sbEcharT');
  dlg.innerHTML = `<h2 id="sbEcharT">¿Echar a todos los jugadores?</h2>
 <p>${SB.esc(detalle)}</p>
 <div class="sb-exit-btns"><button class="sb-exit-go" value="si">Echar a todos</button><button class="sb-exit-stay" value="no" autofocus>No, seguir</button></div>`;
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b && e.target !== dlg) return; // un toque fuera del cuadro lo cierra
    dlg.close();
    if (b?.value === 'si') alEchar();
  });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
};
