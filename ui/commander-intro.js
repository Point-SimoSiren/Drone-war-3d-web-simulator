// Komentajan viesti näkyy ennen tehtävänantoa. Ruudunlukija saa koko tekstin heti.
(() => {
  'use strict';

  window.showCommanderIntro = onContinue => {
    const intro = document.getElementById('commander-intro');
    const continueButton = document.getElementById('commander-continue');
    const revealButton = document.getElementById('commander-reveal');
    const lines = Array.from(intro.querySelectorAll('.commander-transcript p'), line => ({
      text: line.querySelector('.intro-transcript').textContent,
      display: line.querySelector('.intro-typed')
    }));
    let frame = 0;

    function finishTyping() {
      cancelAnimationFrame(frame);
      intro.classList.remove('is-typing');
      if (document.activeElement === revealButton) continueButton.focus();
      revealButton.hidden = true;
    }

    continueButton.addEventListener('click', () => {
      finishTyping();
      intro.hidden = true;
      document.getElementById('flight-screen').hidden = false;
      document.getElementById('flight-actions').hidden = false;
      window.scrollTo(0, 0);
      onContinue();
    }, { once: true });

    continueButton.hidden = false;
    intro.hidden = false;
    continueButton.focus({ preventScroll: true });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const interval = 19;
    const paragraphPause = 360;
    let index = 0;
    let lineStart = performance.now();

    function type(now) {
      const { text, display } = lines[index];
      const length = Math.min(text.length, Math.max(0, Math.floor((now - lineStart) / interval)));
      display.textContent = text.slice(0, length);
      if (length === text.length) {
        display.classList.remove('is-current');
        index++;
        if (index === lines.length) {
          finishTyping();
          return;
        }
        lineStart = now + paragraphPause;
        lines[index].display.classList.add('is-current');
      }
      frame = requestAnimationFrame(type);
    }

    revealButton.addEventListener('click', finishTyping);
    revealButton.hidden = false;
    intro.classList.add('is-typing');
    lines[0].display.classList.add('is-current');
    frame = requestAnimationFrame(type);
  };
})();
