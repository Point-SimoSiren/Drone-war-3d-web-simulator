// Näppäimistön, hiiren ja kosketusohjainten syöte.
(() => {
  'use strict';

  window.createFlightControls = ({ byId, canvas, isPlaying, canFire, look, fire, pause, resize, pointerFallback }) => {
    // Syötetapahtumat päivittävät tilan. moveCamera lukee sen kerran simulaatioaskelta kohti.
    const drag = { id: null, x: 0, y: 0 };
    const touch = { x: 0, y: 0, up: false, down: false };
    const keys = new Set();
    const coarsePointer = window.matchMedia('(pointer: coarse)');
    let pointerWasLocked = false;

    // Keskeytys tai törmäys voi katkaista ohjauksen ennen näppäimen vapautustapahtumaa.
    function clear() {
      keys.clear();
      drag.id = null;
      Object.assign(touch, { x: 0, y: 0, up: false, down: false });
      byId('touch-stick').firstElementChild.style.transform = '';
    }

    // Hiiren lukitus pyydetään käyttäjän aloitus- tai jatkamisklikkauksesta.
    // Vetäminen ja nuolinäppäimet toimivat myös silloin, kun lukitusta ei saada.
    function requestMouse() {
      if (coarsePointer.matches || !canvas.requestPointerLock) return;
      try {
        canvas.requestPointerLock()?.catch(() => pointerFallback());
      } catch {
        pointerFallback();
      }
    }

    // Kukin kosketusohjain varaa yhden osoittimen. Sauva ja katselu voivat toimia
    // yhtä aikaa, ja lostpointercapture vapauttaa syötteen myös keskeytyksessä.
    function bindTouchDrag(element, onMove, onRelease = () => {}) {
      let active = null;
      element.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || active !== null) return;
        active = event.pointerId;
        element.setPointerCapture(active);
        onMove(event, true);
      });
      element.addEventListener('pointermove', event => {
        if (event.pointerId === active) onMove(event, false);
      });
      element.addEventListener('lostpointercapture', event => {
        if (event.pointerId !== active) return;
        active = null;
        onRelease();
      });
    }

    function attachControls() {
      const flightKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
      document.addEventListener('keydown', event => {
        if ((event.code === 'Escape' || event.code === 'KeyP') && !event.repeat && isPlaying()) {
          pause();
          return;
        }
        if (event.code === 'KeyF' && canFire() && isPlaying() && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          if (!event.repeat) fire();
          return;
        }
        if (!isPlaying() || !flightKeys.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.target instanceof HTMLButtonElement && event.code === 'Space') return;
        event.preventDefault();
        keys.add(event.code);
      });
      document.addEventListener('keyup', event => keys.delete(event.code));
      document.addEventListener('pointerlockchange', () => {
        const locked = document.pointerLockElement === canvas;
        if (pointerWasLocked && !locked) pause();
        pointerWasLocked = locked;
      });
      document.addEventListener('pointerlockerror', pointerFallback);
      document.addEventListener('mousemove', event => {
        if (isPlaying() && document.pointerLockElement === canvas) look(event.movementX * .0026, event.movementY * .0026);
      });
      // Pysäytä lento, kun käyttäjä vaihtaa välilehteä tai ikkunan kohdistus katoaa.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) pause();
      });
      window.addEventListener('blur', pause);
      window.addEventListener('resize', resize);
      canvas.addEventListener('pointerdown', event => {
        if (!isPlaying() || event.button !== 0 || event.pointerType !== 'mouse') return;
        if (document.pointerLockElement === canvas) {
          fire();
          return;
        }
        Object.assign(drag, { id: event.pointerId, x: event.clientX, y: event.clientY });
        canvas.setPointerCapture(event.pointerId);
      });
      canvas.addEventListener('pointermove', event => {
        if (!isPlaying() || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        Object.assign(drag, { x: event.clientX, y: event.clientY });
        look(dx * .0031, dy * .0031);
      });
      canvas.addEventListener('lostpointercapture', () => { drag.id = null; });

      const stick = byId('touch-stick');
      bindTouchDrag(stick, event => {
        const bounds = stick.getBoundingClientRect();
        const dx = event.clientX - bounds.left - bounds.width / 2;
        const dy = event.clientY - bounds.top - bounds.height / 2;
        const length = Math.max(29, Math.hypot(dx, dy));
        touch.x = dx / length;
        touch.y = dy / length;
        stick.firstElementChild.style.transform = 'translate(' + touch.x * 26 + 'px,' + touch.y * 26 + 'px)';
      }, () => {
        touch.x = 0;
        touch.y = 0;
        stick.firstElementChild.style.transform = '';
      });
      let lookX = 0;
      let lookY = 0;
      bindTouchDrag(byId('touch-look'), (event, first) => {
        if (!first) look((event.clientX - lookX) * .0049, (event.clientY - lookY) * .0049);
        lookX = event.clientX;
        lookY = event.clientY;
      });
      for (const name of ['up', 'down']) {
        bindTouchDrag(byId('touch-' + name), () => { touch[name] = true; }, () => { touch[name] = false; });
      }
    }

    return { clear, keys, touch, requestMouse, attach: attachControls };
  };
})();
