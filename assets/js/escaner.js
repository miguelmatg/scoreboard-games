/*
 * Lector de QR dentro de la página, para no tener que salir a la cámara. Global: Escaner.
 * Usa BarcodeDetector si el navegador lo trae y, si no, jsQR (assets/vendor/jsQR.js), que solo
 * se descarga entonces. La cámara necesita HTTPS (GitHub Pages lo es) o localhost.
 * Pide la cámara trasera en alta resolución (sin pedirla, un iPhone da 640 × 480: se ve borroso y
 * un QR pequeño no se lee) y con enfoque continuo. Si el móvil tiene varias cámaras traseras deja
 * cambiar de una a otra, y recuerda la última con la que se leyó algo; si tiene zum, saca un mando.
 * En los iPhone con varias lentes empieza por la cámara que las junta, que pasa sola a la que enfoca
 * de cerca; la suelta no enfoca a menos de unos 20 cm.
 * Enfocar tocando la imagen solo se puede en Android: Safari enfoca solo y no deja que una página
 * lo cambie (sí el zum). Por eso en iPhone se empieza con zum 2: el QR se ve grande desde más
 * lejos, donde la lente sí enfoca, y se dice a qué distancia ponerse.
 * Necesita assets/css/escaner.css.
 *
 *   Escaner.abrir({ texto, alLeer, jsqr })
 *     texto        lo que se pide («Apunta al QR de la pantalla de ayuda»)
 *     alLeer(t)    se llama con el texto de cada QR leído; si devuelve true, se cierra; si
 *                  devuelve un texto, se enseña como aviso y sigue buscando
 *     jsqr         ruta de jsQR.js desde la página (por defecto ../assets/vendor/jsQR.js)
 */
const Escaner = (() => {
  const CAMARA = 'sb-camara-qr'; // el nombre de la última cámara que leyó un QR
  const iPhone = /iPhone/.test(navigator.userAgent);
  let jsQR = null;
  const cargarJsQR = src => jsQR || (jsQR = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => ok(globalThis.jsQR); s.onerror = mal;
    document.head.append(s);
  }));

  function abrir({ texto = 'Apunta al QR', alLeer, jsqr = '../assets/vendor/jsQR.js' }) {
    const caja = document.createElement('dialog');
    caja.className = 'escaner';
    caja.innerHTML = `<div class="escaner-v"><video playsinline muted autoplay></video><i></i></div><p class="escaner-t" role="status"></p><p class="escaner-c hide"></p>
<label class="escaner-z hide">Zum<input type="range"></label>
<div class="escaner-b"><button class="sec hide" type="button" data-otra>Cambiar de cámara</button><button class="sec" type="button" data-cerrar>Cerrar</button></div>`;
    document.body.append(caja);
    const video = caja.querySelector('video'), aviso = caja.querySelector('p');
    const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true });
    const BD = globalThis.BarcodeDetector, detector = BD ? new BD({ formats: ['qr_code'] }) : null;
    let flujo = null, vivo = true, vuelta = 0, traseras = [];
    aviso.textContent = texto;

    const cerrar = () => {
      vivo = false;
      flujo?.getTracks().forEach(t => t.stop());
      video.srcObject = null;
      if (caja.open) caja.close();
      caja.remove();
    };
    caja.querySelector('[data-cerrar]').onclick = cerrar;
    caja.addEventListener('cancel', cerrar);
    caja.showModal();

    const leer = async () => {
      if (detector) {
        try { return (await detector.detect(video))[0]?.rawValue; } catch (e) { /* sigue con jsQR */ }
      }
      // Una vez el centro, donde apunta el marco, y otra la imagen entera.
      const V = video.videoWidth, H = video.videoHeight, centro = vuelta++ % 2 === 0;
      const lado = Math.min(V, H), sw = centro ? lado : V, sh = centro ? lado : H;
      const k = Math.min(1, (centro ? 720 : 1000) / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
      ctx.drawImage(video, (V - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, w, h);
      const lector = await cargarJsQR(jsqr);
      return lector(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data;
    };
    const buscar = async () => {
      if (!vivo) return;
      if (video.readyState >= 2) {
        let t;
        try { t = await leer(); } catch (e) { aviso.textContent = 'No he podido cargar el lector de QR.'; return; }
        if (t && vivo) {
          const r = alLeer(t);
          if (r === true) { recordar(); navigator.vibrate?.(80); cerrar(); return; }
          if (typeof r === 'string') aviso.textContent = r;
        }
      }
      setTimeout(buscar, 80);
    };

    if (!navigator.mediaDevices?.getUserMedia) { aviso.textContent = 'Este navegador no deja usar la cámara aquí. Escribe el código.'; return { cerrar }; }
    const pista = () => flujo?.getVideoTracks()[0];
    const recordar = () => { try { localStorage.setItem(CAMARA, pista()?.label || ''); } catch (e) { /* sin almacenamiento */ } };
    const guardada = () => { try { return localStorage.getItem(CAMARA) || ''; } catch (e) { return ''; } };

    /* Abre una cámara: la trasera que elija el móvil, o una en concreto (deviceId). */
    async function encender(id) {
      flujo?.getTracks().forEach(t => t.stop());
      const cual = id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } };
      const s = await navigator.mediaDevices.getUserMedia({ video: { ...cual, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      flujo = s;
      if (!vivo) { cerrar(); return; }
      video.srcObject = s;
      await video.play();
      await preparar();
    }
    /* Lo que esa cámara sepa hacer: enfocar sola y zum. */
    async function preparar() {
      const p = pista(), puede = p?.getCapabilities?.() || {};
      if (puede.focusMode?.includes?.('continuous')) await p.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      const cerca = puede.focusDistance?.min, pista2 = caja.querySelector('.escaner-c'), tocar = !!puede.focusMode?.includes?.('single-shot');
      const lejos = iPhone && cerca >= 0.08 ? Math.ceil(cerca * 20 + 0.5) * 5 : 0; // en cm, con algo de margen
      pista2.textContent = tocar ? 'Toca la imagen para enfocar' : lejos ? `Enfoca solo a partir de unos ${lejos} cm. Si sale borroso, aléjate y acerca con el zum.` : iPhone ? 'Si sale borroso, aléjate un poco y acerca con el zum.' : '';
      pista2.classList.toggle('hide', !pista2.textContent);
      video.onclick = !tocar ? null : async e => {
        // De la pantalla a la imagen, que va recortada (object-fit: cover).
        const r = video.getBoundingClientRect(), k = Math.max(r.width / video.videoWidth, r.height / video.videoHeight);
        const x = 0.5 + (e.clientX - r.left - r.width / 2) / (video.videoWidth * k), y = 0.5 + (e.clientY - r.top - r.height / 2) / (video.videoHeight * k);
        await p.applyConstraints({ advanced: [{ ...(puede.pointsOfInterest || navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest ? { pointsOfInterest: [{ x, y }] } : {}), focusMode: 'single-shot' }] }).catch(() => {});
      };
      const mando = caja.querySelector('.escaner-z'), z = mando.querySelector('input'), hay = puede.zoom && puede.zoom.max > puede.zoom.min;
      mando.classList.toggle('hide', !hay);
      if (!hay) return;
      z.min = puede.zoom.min; z.max = Math.min(puede.zoom.max, puede.zoom.min * 8); z.step = puede.zoom.step || 0.1;
      z.value = p.getSettings?.().zoom ?? puede.zoom.min;
      if (iPhone && puede.zoom.max >= 2) { z.value = 2; await p.applyConstraints({ advanced: [{ zoom: 2 }] }).catch(() => {}); }
      z.oninput = () => p.applyConstraints({ advanced: [{ zoom: +z.value }] }).catch(() => {});
    }
    /* Los nombres de las cámaras solo se saben con el permiso ya dado, y van en el idioma del móvil. */
    async function buscarTraseras() {
      const todas = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId);
      traseras = todas.filter(d => /back|rear|environment|traser|posterior/i.test(d.label));
      if (!traseras.length) traseras = todas.filter(d => !/front|user|frontal|delanter|facetime/i.test(d.label));
      caja.querySelector('[data-otra]').classList.toggle('hide', traseras.length < 2);
    }
    let cambiando = false;
    caja.querySelector('[data-otra]').onclick = async () => {
      if (cambiando) return;
      cambiando = true;
      const i = traseras.findIndex(d => d.label === pista()?.label);
      try { await encender(traseras[(i + 1) % traseras.length].deviceId); } catch (e) { await encender().catch(() => {}); }
      cambiando = false;
    };

    (async () => {
      await encender();
      await buscarTraseras().catch(() => {});
      const suya = traseras.find(d => d.label && d.label === guardada()) || (iPhone && (traseras.find(d => /tripl/i.test(d.label)) || traseras.find(d => /(dual|doble).*(wide|angular)/i.test(d.label))));
      if (vivo && suya && suya.label !== pista()?.label) await encender(suya.deviceId).catch(() => encender());
      if (vivo) buscar();
    })().catch(() => { aviso.textContent = 'No puedo usar la cámara. Dale permiso o escribe el código.'; });
    return { cerrar };
  }

  return { abrir };
})();
