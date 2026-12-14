// Golpecito al pasar cada juego por la tangente izquierda: al arrastrar y, en Samsung,
// también con la inercia. Nunca con el movimiento automático.
// Se carga al final del menú, justo antes de </body>.
(() => {
  const TICK_MS = 25;   // Samsung: duración de la vibración
  const MIN_GAP = 40;   // separación mínima entre golpecitos (ms)
  const COAST_GAP = 700; // la inercia se da por acabada si no pasa ningún juego en este tiempo

  const page = document.querySelector('.page');
  const items = Array.from(document.querySelectorAll('#wheel .item'));

  // Se anula la vibración antigua del menú (también sonaba con la inercia)
  const vibrate = navigator.vibrate ? navigator.vibrate.bind(navigator) : null;
  if (vibrate) navigator.vibrate = () => false;

  // Cuántos juegos han pasado por encima del centro (cambia justo en la tangente)
  const passed = () => items.filter(el => parseFloat(el.style.transform.split(',')[1]) < 0).length;

  // iPhone: interruptor nativo invisible encima del menú. Al moverlo de lado bajo
  // el dedo, el iPhone cree que lo estamos deslizando y da el golpecito.
  let sw = null, width = 0, x = 0, on = false, pending = false, timer = 0;
  const place = () => { sw.style.transform = `translateX(${x - width * (on ? 0.9 : 0.1)}px)`; };
  const rest = () => { sw.style.transform = `translateX(${(page.clientWidth - width) / 2}px)`; };
  const size = () => {
    width = Math.max(page.clientWidth * 1.2, page.clientHeight * 1.7);
    sw.style.width = width + 'px';
    sw.style.height = page.clientHeight + 'px';
    rest();
  };

  if (!vibrate && navigator.maxTouchPoints > 0) {
    sw = document.createElement('input');
    sw.type = 'checkbox';
    sw.setAttribute('switch', '');
    sw.setAttribute('aria-hidden', 'true');
    sw.tabIndex = -1;
    // Añadiendo #ver a la dirección se ve el interruptor (para hacer pruebas)
    sw.style.cssText = 'position:absolute;left:0;top:0;margin:0;z-index:5;touch-action:none;' +
      '-webkit-tap-highlight-color:transparent;opacity:' + (location.hash === '#ver' ? 0.3 : 0);
    page.style.overflow = 'hidden';
    page.appendChild(sw);

    const follow = e => { x = e.touches[0].clientX; pending = false; place(); };
    sw.addEventListener('touchstart', e => { clearTimeout(timer); on = sw.checked; follow(e); }, { passive: true });
    sw.addEventListener('touchmove', follow, { passive: true });
    const end = () => { timer = setTimeout(rest, 50); };
    sw.addEventListener('touchend', end);
    sw.addEventListener('touchcancel', end);

    // Un toque sin arrastrar abre el juego que hay debajo
    sw.addEventListener('click', e => {
      e.stopPropagation();
      const link = document.elementsFromPoint(e.clientX, e.clientY)
        .map(el => el.closest('.item')).find(Boolean);
      if (link) link.click();
    });

    size();
    addEventListener('resize', size);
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
    if (now - lastTime < MIN_GAP) return;
    if (sw) {
      if (pending) return;
      on = !on; pending = true; place();               // iPhone
    } else if (vibrate) {
      vibrate(TICK_MS);                                 // Samsung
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
