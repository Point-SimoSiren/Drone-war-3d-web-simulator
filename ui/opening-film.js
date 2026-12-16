// Avausepisodi käyttää samaa canvasia ja WebGL-yhteyttä kuin seuraava lento.
(() => {
  'use strict';
  window.showOpeningFilm = ({ canvas, createRenderer, audio, onDone }) => {
    const film = document.getElementById('opening-film');
    const screen = document.getElementById('film-screen');
    const skip = document.getElementById('skip-film');
    const sound = document.getElementById('film-sound');
    const caption = document.getElementById('film-caption');
    const parent = canvas.parentNode, next = canvas.nextSibling;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const montage = window.OpeningMontage;
    let renderer, frame, last, elapsed = 0, finished = false, audible = false;

    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      audio.setFlying(false);
      skip.removeEventListener('click', finish);
      sound.removeEventListener('click', toggleSound);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', motionChanged);
      canvas.removeEventListener('webglcontextlost', lost);
      parent.insertBefore(canvas, next);
      film.hidden = true;
      onDone(renderer, audible);
    }

    function lost(event) {
      event.preventDefault();
      renderer = null;
      finish();
    }
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); finish(); }
    }
    function motionChanged() { if (motion.matches) finish(); }
    function toggleSound() {
      audible = audio.toggleSound() === true;
      audio.setFlying(audible);
      sound.textContent = audible ? 'Sound on' : 'Sound off';
      sound.setAttribute('aria-pressed', String(audible));
    }
    function visibility() {
      cancelAnimationFrame(frame);
      last = undefined;
      audio.setFlying(audible && !document.hidden);
      if (!document.hidden) frame = requestAnimationFrame(play);
    }

    // Äänileikkaukset ovat esittelyn aikajanalla. Tauolta jatkaminen ei toista aiempia ääniä.
    const cues = [[3.5, 'blast'], [6.8, 'shot'], [7.6, 'shot'], [8.75, 'shot'], [8.95, 'blast'],
      [14.15, 'blast'], [14.61, 'blast'], [15.30, 'blast'], [18.1, 'shot'], [19.3, 'shot'], [20.4, 'shot']];
    const titles = [
      { start: .45, end: 3.05, text: 'Welcome to' },
      { start: 5.65, end: 8.15, text: 'a browser game' },
      { start: montage.duration - 3.15, end: montage.duration, text: 'Dronewar 3D' }
    ];
    let cue = 0, titleIndex = 0;
    function updateCaption() {
      while (titles[titleIndex] && elapsed >= titles[titleIndex].end) titleIndex++;
      const title = titles[titleIndex];
      if (!title || elapsed < title.start) {
        caption.style.opacity = '0';
        return;
      }
      if (caption.textContent !== title.text) {
        caption.textContent = title.text;
        caption.classList.toggle('film-title', titleIndex === titles.length - 1);
      }
      caption.style.opacity = String(Math.min(1, (elapsed - title.start) / .3, (title.end - elapsed) / .3));
    }
    function play(now) {
      if (finished || document.hidden) return;
      if (last !== undefined) elapsed += (now - last) / 1000;
      last = now;
      if (elapsed >= montage.duration) { finish(); return; }
      try {
        renderer ??= createRenderer();
        const fpv = montage.draw(renderer, elapsed);
        film.classList.toggle('film-fpv', fpv);
        updateCaption();
        while (cue < cues.length && cues[cue][0] <= elapsed) {
          const [at, kind] = cues[cue++];
          if (!audible || elapsed - at > .25) continue;
          if (kind === 'blast') audio.playBlast(20);
          else audio.playShot(14, window.FlightWeapons.drone);
        }
        audio.setSpeed(fpv ? 18 : 8);
      } catch (error) {
        console.warn('Esittely keskeytyi', error);
        renderer = null;
        finish();
        return;
      }
      frame = requestAnimationFrame(play);
    }

    if (motion.matches) { finish(); return; }
    screen.prepend(canvas);
    skip.addEventListener('click', finish);
    sound.addEventListener('click', toggleSound);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', motionChanged);
    canvas.addEventListener('webglcontextlost', lost);
    skip.focus({ preventScroll: true });
    frame = requestAnimationFrame(play);
  };
})();
