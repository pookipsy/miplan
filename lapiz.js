/*!
 * Lápiz Global v3.0.1 (10-dic-2026) — módulo genérico para anotar sobre la pantalla de cualquier PWA del stack.
 * Base: Lápiz Global v2.2 de Vale Digital v15.2.9 (de ClimaObra v17.0.4 / PreKOM v9.1.1).
 *
 * Un solo archivo: trae su estilo, el lienzo, la barra y los íconos. No necesita Tabler ni fuentes.
 *
 * INTEGRACIÓN (2 líneas):
 *   <script src="lapiz.js"></script>
 *   Lapiz.init({ boton: '#btnLapiz', archivo: 'miapp' });
 *
 * OPCIONES de Lapiz.init (todas opcionales):
 *   boton      : selector o elemento que abre/cierra el Lápiz. Si no se indica, crea un botón flotante propio.
 *   archivo    : nombre base del PNG de la captura (texto o función que devuelve texto). Por defecto, el título.
 *   soloCompu  : true (por defecto) = en el celular no aparece (ni el botón ni el Lápiz). La tablet cuenta como compu.
 *   aviso      : función(mensaje) para mostrar avisos con los de la app. Si no se indica, usa un aviso propio.
 *   alCambiar  : función(abierto) — se llama al abrir y al cerrar (por ejemplo, para marcar el botón de la app).
 *   zIndex     : capa base (por defecto 9990). La barra va en zIndex + 1.
 *
 * FUNCIONES:
 *   Lapiz.abrir() · Lapiz.cerrar() · Lapiz.alternar() · Lapiz.borrar() · Lapiz.capturar()
 *   Lapiz.abierto()  → true/false · Lapiz.capturando() → true/false · Lapiz.version
 *
 * COMPORTAMIENTO (igual que v2.2):
 *   · Trazo libre, línea, rectángulo y círculo · 6 colores · 3 grosores · barra que se arrastra desde ⠿.
 *   · Esc cierra (y la app no recibe ese Esc). Al cerrar se borran las marcas. Al cambiar de pestaña se cierra.
 *   · Cámara: captura la pestaña con las marcas (pide permiso al navegador) y descarga un PNG. Durante la captura
 *     la barra se oculta y el cambio de tamaño de la ventana (barra "compartiendo pestaña") NO borra lo dibujado.
 *   · Si la página crece mientras está abierto, el lienzo se agranda y conserva lo dibujado.
 * NUEVO en v3.0.1:
 *   · Mientras captura, <html> recibe la clase "lpz-capturando" y Lapiz.capturando() devuelve true. Sirve para que la app
 *     no cambie la pantalla cuando el navegador sale solo de pantalla completa al abrir la ventana de compartir.
 * NUEVO en v3.0.0:
 *   · Genérico (sin depender de la app), íconos propios, botones accesibles con teclado.
 *   · Trazo nítido en pantallas de alta densidad (hasta 2x).
 *   · El botón de la app recibe la clase "lpz-on" y aria-pressed mientras está abierto; <html> recibe "lpz-abierto".
 */
(function (global) {
  'use strict';
  if (global.Lapiz && global.Lapiz.version) return;   // ya cargado

  const VERSION = '3.0.1';
  const COLORES = [['#ef4444', 'Rojo'], ['#f97316', 'Naranja'], ['#eab308', 'Amarillo'], ['#22c55e', 'Verde'], ['#38bdf8', 'Celeste'], ['#ffffff', 'Blanco']];
  const GROSORES = [2, 4, 8];
  const CEL_MQ = '(max-width: 560px), (pointer: coarse) and (max-height: 560px)';
  const SVG = (d) => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    lapiz: SVG('<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
    libre: SVG('<path d="M3 17c3-6 5-9 7-6s1 7 4 6 4-7 7-9"/>'),
    linea: SVG('<path d="M5 19L19 5"/>'),
    rectangulo: SVG('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
    circulo: SVG('<ellipse cx="12" cy="12" rx="8" ry="7"/>'),
    goma: SVG('<path d="M8 20h12M4.5 15.5l9-9a2 2 0 012.8 0l2.2 2.2a2 2 0 010 2.8l-7.5 7.5H8.5z"/><path d="M9 11l5 5"/>'),
    camara: SVG('<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    x: SVG('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const MODOS = [['libre', 'Trazo libre'], ['linea', 'Línea'], ['rectangulo', 'Rectángulo'], ['circulo', 'Círculo']];

  const cfg = { boton: null, archivo: null, soloCompu: true, aviso: null, alCambiar: null, zIndex: 9990 };
  const st = { abierto: false, color: '#ef4444', grosor: 4, modo: 'libre', dibujando: false, pid: null, sx: 0, sy: 0, capturando: false, arrBarra: null };
  let canvas = null, ctx = null, bar = null, btn = null, btnPropio = false, foto = null, toastEl = null, toastT = null, listo = false, dpr = 1;
  const mq = global.matchMedia ? global.matchMedia(CEL_MQ) : { matches: false };
  const esCelular = () => !!mq.matches;
  const deshabilitado = () => cfg.soloCompu && esCelular();

  /* ---------------- estilo ---------------- */
  function css() {
    const z = cfg.zIndex;
    return '.lpz-canvas{position:absolute;top:0;left:0;z-index:' + z + ';touch-action:none;cursor:crosshair;display:none}' +
      '.lpz-canvas.lpz-activo{display:block}' +
      '.lpz-bar{position:fixed;bottom:48px;left:50%;transform:translateX(-50%);z-index:' + (z + 1) + ';display:none;align-items:center;flex-wrap:wrap;justify-content:center;gap:10px;max-width:96vw;' +
      'background:rgba(15,23,42,.95);border:1px solid #334155;border-radius:14px;padding:8px 12px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:13px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e2e8f0;user-select:none;-webkit-user-select:none}' +
      '.lpz-bar.lpz-show{display:flex}' +
      '.lpz-grupo{display:flex;align-items:center;gap:6px}' +
      '.lpz-asa{cursor:grab;color:#64748b;font-size:16px;padding:0 4px;touch-action:none;line-height:1}.lpz-asa:active{cursor:grabbing}' +
      '.lpz-b{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}' +
      '.lpz-b:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}' +
      '.lpz-modo{width:28px;height:28px;border-radius:8px;background:#1e293b;border:1px solid #334155;color:#94a3b8}' +
      '.lpz-modo:hover{color:#fff}.lpz-modo.lpz-sel{background:#334155;border-color:#fff;color:#fff}' +
      '.lpz-color{width:20px;height:20px;border-radius:50%;border:2px solid transparent}' +
      '.lpz-color.lpz-sel{border-color:#fff;box-shadow:0 0 0 2px #0f172a,0 0 0 3px #fff}' +
      '.lpz-grosor{width:24px;height:24px;border-radius:50%;background:#1e293b;border:1px solid #334155}' +
      '.lpz-grosor span{display:block;border-radius:50%;background:#94a3b8}.lpz-grosor.lpz-sel{border-color:#fff;background:#334155}.lpz-grosor.lpz-sel span{background:#fff}' +
      '.lpz-borrar{gap:5px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;padding:6px 12px;border-radius:99px;border:1px solid #ef4444;color:#ef4444;white-space:nowrap}' +
      '.lpz-borrar svg{width:13px;height:13px}.lpz-borrar:hover{background:#ef4444;color:#fff}' +
      '.lpz-cerrar{width:26px;height:26px;border-radius:8px;color:#94a3b8}.lpz-cerrar:hover{color:#fff;background:#1e293b}' +
      '.lpz-sep{width:1px;align-self:stretch;background:#334155}' +
      '.lpz-flot{position:fixed;right:18px;bottom:18px;z-index:' + (z - 1) + ';width:48px;height:48px;border-radius:50%;background:#0f172a;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.35)}' +
      '.lpz-flot svg{width:22px;height:22px}.lpz-flot.lpz-on{background:#ef4444}' +
      '.lpz-toast{position:fixed;left:50%;bottom:110px;transform:translateX(-50%) translateY(8px);z-index:' + (z + 2) + ';background:#1e293b;color:#fff;border-radius:10px;padding:9px 16px;font:13px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}' +
      '.lpz-toast.lpz-show{opacity:1;transform:translateX(-50%)}' +
      '@media ' + CEL_MQ + '{.lpz-solo-compu{display:none!important}}';
  }

  /* ---------------- armado ---------------- */
  function armar() {
    if (listo) return;
    listo = true;
    const s = document.createElement('style'); s.id = 'lpz-estilo'; s.textContent = css(); document.head.appendChild(s);
    canvas = document.createElement('canvas'); canvas.className = 'lpz-canvas'; canvas.id = 'lpz-canvas'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    bar = document.createElement('div'); bar.className = 'lpz-bar'; bar.id = 'lpz-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Lápiz');
    bar.innerHTML = '<span class="lpz-asa" title="Arrastrar la barra">⠿</span>' +
      '<span class="lpz-grupo">' + MODOS.map(m => '<button type="button" class="lpz-b lpz-modo' + (m[0] === st.modo ? ' lpz-sel' : '') + '" data-modo="' + m[0] + '" title="' + m[1] + '" aria-label="' + m[1] + '">' + IC[m[0]] + '</button>').join('') + '</span>' +
      '<span class="lpz-sep"></span>' +
      '<span class="lpz-grupo">' + COLORES.map(c => '<button type="button" class="lpz-b lpz-color' + (c[0] === st.color ? ' lpz-sel' : '') + '" data-color="' + c[0] + '" style="background:' + c[0] + '" title="' + c[1] + '" aria-label="Color ' + c[1] + '"></button>').join('') + '</span>' +
      '<span class="lpz-grupo">' + GROSORES.map(g => '<button type="button" class="lpz-b lpz-grosor' + (g === st.grosor ? ' lpz-sel' : '') + '" data-grosor="' + g + '" title="Grosor ' + g + '" aria-label="Grosor ' + g + '"><span style="width:' + (g + 2 + (g > 4 ? 2 : 0)) + 'px;height:' + (g + 2 + (g > 4 ? 2 : 0)) + 'px"></span></button>').join('') + '</span>' +
      '<button type="button" class="lpz-b lpz-borrar" data-acc="borrar" title="Borrar las marcas">' + IC.goma + 'Borrar marcas</button>' +
      '<span class="lpz-sep"></span>' +
      '<button type="button" class="lpz-b lpz-modo" data-acc="capturar" title="Capturar la pantalla con las marcas (guarda un PNG)" aria-label="Capturar la pantalla">' + IC.camara + '</button>' +
      '<button type="button" class="lpz-b lpz-cerrar" data-acc="cerrar" title="Cerrar (Esc)" aria-label="Cerrar el Lápiz">' + IC.x + '</button>';
    document.body.appendChild(bar);

    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.modo) { st.modo = b.dataset.modo; marcar('.lpz-modo[data-modo]', b); }
      else if (b.dataset.color) { st.color = b.dataset.color; marcar('.lpz-color', b); }
      else if (b.dataset.grosor) { st.grosor = +b.dataset.grosor; marcar('.lpz-grosor', b); }
      else if (b.dataset.acc === 'borrar') borrar();
      else if (b.dataset.acc === 'capturar') capturar();
      else if (b.dataset.acc === 'cerrar') cerrar();
    });
    bar.querySelector('.lpz-asa').addEventListener('pointerdown', barraDesde);

    canvas.addEventListener('pointerdown', abajo);
    canvas.addEventListener('pointermove', mover);
    canvas.addEventListener('pointerup', arriba);
    canvas.addEventListener('pointercancel', arriba);
    canvas.addEventListener('wheel', e => { if (st.abierto) global.scrollBy(0, e.deltaY); }, { passive: true });

    global.addEventListener('resize', alRedimensionar);
    // Esc: lo atiende el Lápiz primero (fase de captura) y la app no lo recibe mientras está abierto
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.abierto) { e.stopImmediatePropagation(); e.preventDefault(); cerrar(); } }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden && st.abierto && !st.capturando) cerrar(); });
    const alCambiarMq = () => { if (deshabilitado() && st.abierto) cerrar(); };
    if (mq.addEventListener) mq.addEventListener('change', alCambiarMq); else if (mq.addListener) mq.addListener(alCambiarMq);
  }
  function marcar(sel, b) { bar.querySelectorAll(sel).forEach(x => x.classList.remove('lpz-sel')); b.classList.add('lpz-sel'); }

  function conectarBoton() {
    if (btn) { btn.removeEventListener('click', alternar); if (btnPropio) btn.remove(); }
    btn = null; btnPropio = false;
    let b = cfg.boton;
    if (typeof b === 'string') b = document.querySelector(b);
    if (!b && cfg.boton) console.warn('[Lápiz] no encontré el botón', cfg.boton);
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'lpz-b lpz-flot'; b.innerHTML = IC.lapiz;
      b.title = 'Lápiz — anotar sobre la pantalla (Esc para salir)'; b.setAttribute('aria-label', 'Lápiz');
      document.body.appendChild(b); btnPropio = true;
    }
    if (cfg.soloCompu) b.classList.add('lpz-solo-compu'); else b.classList.remove('lpz-solo-compu');
    b.addEventListener('click', alternar);
    b.setAttribute('aria-pressed', 'false');
    btn = b;
  }

  /* ---------------- lienzo ---------------- */
  function tamDoc() {
    const de = document.documentElement, bd = document.body;
    return { w: Math.max(de.scrollWidth, bd.scrollWidth, global.innerWidth), h: Math.max(de.scrollHeight, bd.scrollHeight, global.innerHeight) };
  }
  function ajustar(w, h) {               // cambia el tamaño (en px CSS) — borra el contenido del lienzo
    dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const anchoCss = () => canvas ? parseFloat(canvas.style.width) || 0 : 0;
  const altoCss = () => canvas ? parseFloat(canvas.style.height) || 0 : 0;
  function borrar() {
    if (!canvas) return;
    if (!st.abierto) { canvas.width = 0; canvas.height = 0; canvas.style.width = '0px'; canvas.style.height = '0px'; return; }   // cerrado: no ocupa lugar
    canvas.width = 0; canvas.height = 0; canvas.style.width = '0px'; canvas.style.height = '0px';   // primero se achica: así no agranda la página al medirla
    const t = tamDoc(); ajustar(t.w, t.h);
  }
  /** v2.2: si se está capturando no toca nada; si la página creció, agranda el lienzo y vuelve a pintar lo dibujado; nunca lo achica. */
  function alRedimensionar() {
    if (!canvas || st.capturando || !st.abierto) return;
    const t = tamDoc(), w = Math.max(t.w, anchoCss()), h = Math.max(t.h, altoCss());
    if (w === anchoCss() && h === altoCss() && dpr === Math.min(2, global.devicePixelRatio || 1)) return;
    const copia = document.createElement('canvas'); copia.width = canvas.width; copia.height = canvas.height;
    if (canvas.width && canvas.height) copia.getContext('2d').drawImage(canvas, 0, 0);
    const wa = anchoCss(), ha = altoCss();
    ajustar(w, h);
    if (wa && ha) ctx.drawImage(copia, 0, 0, wa, ha);
  }

  /* ---------------- dibujo ---------------- */
  function pincel() { ctx.strokeStyle = st.color; ctx.lineWidth = st.grosor; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
  function abajo(e) {
    if (!st.abierto || st.dibujando) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    st.dibujando = true; st.pid = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* nada */ }
    pincel();
    if (st.modo === 'libre') { ctx.beginPath(); ctx.moveTo(e.pageX, e.pageY); ctx.lineTo(e.pageX + 0.01, e.pageY + 0.01); ctx.stroke(); }   // un toque deja un punto
    else { st.sx = e.pageX; st.sy = e.pageY; foto = ctx.getImageData(0, 0, canvas.width, canvas.height); }
  }
  function mover(e) {
    if (!st.abierto || !st.dibujando || e.pointerId !== st.pid) return;
    pincel();
    if (st.modo === 'libre') { ctx.lineTo(e.pageX, e.pageY); ctx.stroke(); }
    else figura(e.pageX, e.pageY);
  }
  function arriba(e) {
    if (!st.dibujando || (e && e.pointerId !== st.pid)) return;
    if (st.modo !== 'libre' && e && e.type === 'pointerup') figura(e.pageX, e.pageY);
    else if (st.modo !== 'libre' && foto) ctx.putImageData(foto, 0, 0);       // cancelado: vuelve como estaba
    st.dibujando = false; st.pid = null; foto = null;
  }
  function figura(x, y) {
    if (!foto) return;
    ctx.putImageData(foto, 0, 0);
    pincel(); ctx.beginPath();
    const sx = st.sx, sy = st.sy;
    if (st.modo === 'linea') { ctx.moveTo(sx, sy); ctx.lineTo(x, y); }
    else if (st.modo === 'rectangulo') ctx.rect(sx, sy, x - sx, y - sy);
    else if (st.modo === 'circulo') { const rx = Math.abs(x - sx) / 2 || 0.01, ry = Math.abs(y - sy) / 2 || 0.01; ctx.ellipse((sx + x) / 2, (sy + y) / 2, rx, ry, 0, 0, Math.PI * 2); }
    ctx.stroke();
  }

  /* ---------------- barra que se arrastra ---------------- */
  function barraDesde(e) {
    e.preventDefault();
    const r = bar.getBoundingClientRect();
    st.arrBarra = { dx: e.clientX - r.left, dy: e.clientY - r.top, pid: e.pointerId };
    bar.style.transform = 'none'; bar.style.bottom = 'auto'; bar.style.left = r.left + 'px'; bar.style.top = r.top + 'px';
    document.addEventListener('pointermove', barraMueve);
    document.addEventListener('pointerup', barraFin);
    document.addEventListener('pointercancel', barraFin);
  }
  function barraMueve(e) {
    const a = st.arrBarra; if (!a || e.pointerId !== a.pid) return;
    const r = bar.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - a.dx, global.innerWidth - r.width)), y = Math.max(0, Math.min(e.clientY - a.dy, global.innerHeight - r.height));
    bar.style.left = x + 'px'; bar.style.top = y + 'px';
  }
  function barraFin() {
    st.arrBarra = null;
    document.removeEventListener('pointermove', barraMueve); document.removeEventListener('pointerup', barraFin); document.removeEventListener('pointercancel', barraFin);
  }

  /* ---------------- abrir / cerrar ---------------- */
  function pintarEstado() {
    canvas.classList.toggle('lpz-activo', st.abierto);
    bar.classList.toggle('lpz-show', st.abierto);
    document.documentElement.classList.toggle('lpz-abierto', st.abierto);
    if (btn) { btn.classList.toggle('lpz-on', st.abierto); btn.setAttribute('aria-pressed', String(st.abierto)); }
  }
  function abrir() {
    if (!listo) init({});
    if (st.abierto) return;
    if (deshabilitado()) { avisar('El Lápiz es para la compu o la tablet'); return; }
    st.abierto = true;
    bar.style.left = '50%'; bar.style.top = ''; bar.style.bottom = '48px'; bar.style.transform = 'translateX(-50%)';
    pintarEstado();
    borrar();
    llamar(true);
  }
  function cerrar() {
    if (!st.abierto) return;
    st.abierto = false; st.dibujando = false; foto = null;
    pintarEstado();
    borrar();
    llamar(false);
  }
  function alternar() { if (st.abierto) cerrar(); else abrir(); }
  function llamar(v) { if (typeof cfg.alCambiar === 'function') { try { cfg.alCambiar(v); } catch (e) { console.error('[Lápiz] alCambiar', e); } } }

  /* ---------------- avisos ---------------- */
  function avisar(m) {
    if (typeof cfg.aviso === 'function') { try { cfg.aviso(m); return; } catch (e) { /* sigue con el propio */ } }
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'lpz-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = m; toastEl.classList.add('lpz-show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('lpz-show'), 2400);
  }

  /* ---------------- captura (getDisplayMedia, igual que v2.2) ---------------- */
  function marcaTiempo() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
  function limpioArchivo(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'captura'; }
  function nombreArchivo() {
    let base = cfg.archivo;
    if (typeof base === 'function') { try { base = base(); } catch (e) { base = ''; } }
    return limpioArchivo(base || document.title || 'captura') + '_' + marcaTiempo() + '.png';
  }
  async function capturar() {
    if (st.capturando) return;
    const md = navigator.mediaDevices;
    if (!md || !md.getDisplayMedia) { avisar('Este navegador no permite capturar la pantalla'); return; }
    let stream = null;
    st.capturando = true;
    document.documentElement.classList.add('lpz-capturando');      // v3.0.1: la app puede no tocar la pantalla mientras tanto
    if (bar) bar.style.visibility = 'hidden';
    try {
      await new Promise(r => requestAnimationFrame(() => r()));
      stream = await md.getDisplayMedia({ video: true, preferCurrentTab: true });
      const video = document.createElement('video');
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play();
      if (!video.videoWidth) await new Promise(r => { video.onloadedmetadata = r; });
      const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      stream.getTracks().forEach(t => t.stop()); stream = null;
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = nombreArchivo();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      avisar('Captura guardada');
      await new Promise(r => setTimeout(r, 600));    // deja pasar el cambio de tamaño de la ventana al terminar de compartir
    } catch (err) {
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (err && err.name === 'NotAllowedError') avisar('Captura cancelada');
      else { avisar('No se pudo capturar: ' + (err && err.message ? err.message : err)); console.error('[Lápiz] captura', err); }
    } finally {
      st.capturando = false;
      document.documentElement.classList.remove('lpz-capturando');
      if (bar) bar.style.visibility = '';
    }
  }

  /* ---------------- init ---------------- */
  function init(opciones) {
    Object.assign(cfg, opciones || {});
    const go = () => { const primera = !listo; armar(); conectarBoton(); pintarEstado(); if (primera) borrar(); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go, { once: true });
    return global.Lapiz;
  }

  global.Lapiz = { version: VERSION, init, abrir, cerrar, alternar, borrar: () => { if (st.abierto) borrar(); }, capturar, abierto: () => st.abierto, capturando: () => st.capturando };
})(window);
