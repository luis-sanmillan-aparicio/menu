

// Golpecito al pasar cada juego por la tangente izquierda: al arrastrar y, en Samsung,
// también con la inercia. Nunca con el movimiento automático.
// Se carga al final del menú, justo antes de </body>.
(() => {
  const TICK_MS = 50;       // Samsung: duración de cada vibración (subir si se nota poco)
  const GAP_ANDROID = 80;   // mayor que TICK_MS, para que una vibración no corte la anterior
  const GAP_IPHONE = 60;
  const GRACE = 250;        // iPhone no sigue el dedo hasta unos 200 ms después de tocar
  const STRIP = 600;        // ancho de la tira en que se convierte el interruptor al tocar
  const COAST_GAP = 700;    // la inercia se da por acabada si no pasa ningún juego en este tiempo

  const page = document.querySelector('.page');
  const items = Array.from(document.querySelectorAll('#wheel .item'));

  // Se anula la vibración antigua del menú (también sonaba con la inercia)
  const vibrate = navigator.vibrate ? navigator.vibrate.bind(navigator) : null;
  if (vibrate) navigator.vibrate = () => false;

  // Cuántos juegos han pasado por encima del centro (cambia justo en la tangente)
  const passed = () => items.filter(el => parseFloat(el.style.transform.split(',')[1]) < 0).length;

  // iPhone: un interruptor nativo invisible cubre el menú. Al tocar se convierte en una
  // tira fina bajo el dedo y, al moverlo de lado, el iPhone cree que lo deslizamos.
  let sw = null, x = 0, y = 0, on = false, pending = false, startTime = 0, openedAt = -1000;
  const place = () => { sw.style.transform = `translate(${x - STRIP * (on ? 0.9 : 0.1)}px, ${y - 6}px)`; };
  const cover = el => { el.style.width = page.clientWidth + 'px'; el.style.height = page.clientHeight + 'px'; };

  // Se usa un interruptor nuevo en cada toque: iOS recuerda el primer toque del anterior
  function newSwitch() {
    const el = document.createElement('input');
    el.type = 'checkbox';
    el.setAttribute('switch', '');
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
    // Añadiendo #ver a la dirección se ve el interruptor (para hacer pruebas)
    el.style.cssText = 'position:absolute;left:0;top:0;margin:0;z-index:5;touch-action:none;' +
      '-webkit-tap-highlight-color:transparent;opacity:' + (location.hash === '#ver' ? 0.3 : 0);
    cover(el);

    let link = null, firstY = 0, moved = 0;
    const follow = e => {
      x = e.touches[0].clientX; y = e.touches[0].clientY;
      moved = Math.max(moved, Math.abs(y - firstY));
      pending = false; place();
    };
    el.addEventListener('touchstart', e => {
      sw = el; on = false; startTime = performance.now();
      const t = e.touches[0];
      firstY = t.clientY; moved = 0;
      // Juego que hay debajo del dedo, por si es un simple toque
      link = document.elementsFromPoint(t.clientX, t.clientY)
        .map(n => n.closest('.item')).find(Boolean);
      el.style.width = STRIP + 'px';
      el.style.height = '12px';
      follow(e);
    }, { passive: true });
    el.addEventListener('touchmove', follow, { passive: true });
    const replace = () => {
      sw = newSwitch();
      el.style.pointerEvents = 'none';
      setTimeout(() => el.remove(), 500);
    };
    // Un toque sin arrastrar abre el juego al levantar el dedo
    el.addEventListener('touchend', () => {
      if (link && moved < 6 && performance.now() - startTime < 600) {
        openedAt = performance.now();
        link.click();
      }
      replace();
    });
    el.addEventListener('touchcancel', replace);
    el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });

    page.appendChild(el);
    return el;
  }

  if (!vibrate && navigator.maxTouchPoints > 0) {
    page.style.overflow = 'hidden';
    // Evita que el mismo toque abra el juego dos veces
    page.addEventListener('click', e => {
      if (e.isTrusted && performance.now() - openedAt < 700) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    sw = newSwitch();
    addEventListener('resize', () => cover(sw));
  }

  let lastK = 0, lastTime = 0, dragged = false, coastUntil = 0;

  // true si un juego acaba de pasar por la tangente
  function crossed() {
    const k = passed();
    if (k === lastK) return false;
    lastK = k;
    return true;
  }

  function tick() {
    const now = performance.now();
    if (sw) {                                           // iPhone
      if (pending || now - startTime < GRACE || now - lastTime < GAP_IPHONE) return;
      on = !on; pending = true; place();
    } else if (vibrate) {                               // Samsung
      if (now - lastTime < GAP_ANDROID) return;
      vibrate(TICK_MS);
    }
    lastTime = now;
  }

  // Inercia (Samsung): sigue vigilando la rueda después de soltar
  function coast() {
    const now = performance.now();
    if (now > coastUntil) return;
    if (crossed()) { tick(); coastUntil = now + COAST_GAP; }
    requestAnimationFrame(coast);
  }

  page.addEventListener('pointerdown', () => { coastUntil = 0; dragged = false; lastK = passed(); });
  page.addEventListener('pointermove', () => {
    if (!page.classList.contains('dragging')) return;
    dragged = true;
    if (crossed()) tick();
  });
  function release() {
    if (!dragged) return;
    dragged = false;
    if (sw) return;   // iPhone: sin el dedo en la pantalla no puede vibrar
    coastUntil = performance.now() + COAST_GAP;
    coast();
  }
  page.addEventListener('pointerup', release);
  page.addEventListener('pointercancel', release);
})();
