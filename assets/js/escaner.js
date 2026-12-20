/*
 * Lector de QR dentro de la página, para no tener que salir a la cámara. Global: Escaner.
 * Usa BarcodeDetector si el navegador lo trae y, si no, jsQR (assets/vendor/jsQR.js), que solo
 * se descarga entonces. La cámara necesita HTTPS (GitHub Pages lo es) o localhost.
 * Necesita assets/css/escaner.css.
 *
 *   Escaner.abrir({ texto, alLeer, jsqr })
 *     texto        lo que se pide («Apunta al QR de la pantalla de ayuda»)
 *     alLeer(t)    se llama con el texto de cada QR leído; si devuelve true, se cierra; si
 *                  devuelve un texto, se enseña como aviso y sigue buscando
 *     jsqr         ruta de jsQR.js desde la página (por defecto ../assets/vendor/jsQR.js)
 */
const Escaner = (() => {
  let jsQR = null;
  const cargarJsQR = src => jsQR || (jsQR = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => ok(globalThis.jsQR); s.onerror = mal;
    document.head.append(s);
  }));

  function abrir({ texto = 'Apunta al QR', alLeer, jsqr = '../assets/vendor/jsQR.js' }) {
    const caja = document.createElement('dialog');
    caja.className = 'escaner';
    caja.innerHTML = '<video playsinline muted></video><p class="escaner-t" role="status"></p><button class="sec" type="button">Cerrar</button>';
    document.body.append(caja);
    const video = caja.querySelector('video'), aviso = caja.querySelector('p');
    const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true });
    const BD = globalThis.BarcodeDetector, detector = BD ? new BD({ formats: ['qr_code'] }) : null;
    let flujo = null, vivo = true;
    aviso.textContent = texto;

    const cerrar = () => {
      vivo = false;
      flujo?.getTracks().forEach(t => t.stop());
      video.srcObject = null;
      if (caja.open) caja.close();
      caja.remove();
    };
    caja.querySelector('button').onclick = cerrar;
    caja.addEventListener('cancel', cerrar);
    caja.showModal();

    const leer = async () => {
      if (detector) {
        try { return (await detector.detect(video))[0]?.rawValue; } catch (e) { /* sigue con jsQR */ }
      }
      const w = 480, h = Math.round((w * video.videoHeight) / video.videoWidth) || 480;
      lienzo.width = w; lienzo.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const lector = await cargarJsQR(jsqr);
      return lector(ctx.getImageData(0, 0, w, h).data, w, h)?.data;
    };
    const buscar = async () => {
      if (!vivo) return;
      if (video.readyState >= 2) {
        let t;
        try { t = await leer(); } catch (e) { aviso.textContent = 'No he podido cargar el lector de QR.'; return; }
        if (t && vivo) {
          const r = alLeer(t);
          if (r === true) { navigator.vibrate?.(80); cerrar(); return; }
          if (typeof r === 'string') aviso.textContent = r;
        }
      }
      setTimeout(buscar, 150);
    };

    if (!navigator.mediaDevices?.getUserMedia) { aviso.textContent = 'Este navegador no deja usar la cámara aquí. Escribe el código.'; return { cerrar }; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(s => { flujo = s; if (!vivo) { cerrar(); return null; } video.srcObject = s; return video.play(); })
      .then(() => vivo && buscar())
      .catch(() => { aviso.textContent = 'No puedo usar la cámara. Dale permiso o escribe el código.'; });
    return { cerrar };
  }

  return { abrir };
})();
