// Roottorin, laukausten ja räjähdysten Web Audio -äänet.
(() => {
  'use strict';

  window.createFlightAudio = () => {
    let audio;
    let rotorTone;
    let rotorVolume;
    let shipShotNoise;
    let soundEnabled = false;

    function setFlying(flying) {
      if (!rotorVolume) return;
      rotorVolume.gain.setTargetAtTime(soundEnabled && flying ? .031 : 0, audio.currentTime, .1);
    }

    function setSpeed(speed) {
      if (soundEnabled && rotorTone) rotorTone.frequency.setTargetAtTime(84 + speed * 2.2, audio.currentTime, .1);
    }

    function resume() {
      if (soundEnabled) audio?.resume().catch(() => {});
    }

    // Luo Web Audio -yhteys ensimmäisestä käyttäjän klikkauksesta.
    // Sama oskillaattori jatkaa roottoriääntä myöhemmin, vaikka voimakkuus käy nollassa.
    function toggleSound() {
      if (!audio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audio = new AudioContext();
        rotorTone = audio.createOscillator();
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 230;
        rotorVolume = audio.createGain();
        rotorVolume.gain.value = 0;
        rotorTone.type = 'triangle';
        rotorTone.frequency.value = 84;
        rotorTone.connect(filter).connect(rotorVolume).connect(audio.destination);
        rotorTone.start();
      }
      soundEnabled = !soundEnabled;
      resume();
      return soundEnabled;
    }

    function playShot(distance, weapon, heavy) {
      if (!audio || !soundEnabled) return;
      const duration = heavy ? .25 : .13;
      const level = heavy ? .14 / (1 + distance / 39) : .046 / (1 + distance / 23);
      const now = audio.currentTime;
      const sound = audio.createOscillator();
      const volume = audio.createGain();
      sound.type = 'triangle';
      sound.frequency.setValueAtTime(heavy ? 112 : 290 / weapon.size, now);
      sound.frequency.exponentialRampToValueAtTime(heavy ? 42 : 85 / weapon.size, now + duration);
      volume.gain.setValueAtTime(level, now);
      volume.gain.exponentialRampToValueAtTime(.001, now + duration);
      sound.connect(volume).connect(audio.destination);
      sound.onended = () => {
        sound.disconnect();
        volume.disconnect();
      };
      sound.start(now);
      sound.stop(now + duration + .01);
      if (heavy) playShipShotNoise(now, level);
    }

    function playShipShotNoise(now, level) {
      if (!shipShotNoise) {
        const rate = audio.sampleRate;
        shipShotNoise = audio.createBuffer(1, Math.ceil(rate * .21), rate);
        const samples = shipShotNoise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const noise = audio.createBufferSource();
      noise.buffer = shipShotNoise;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(730, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + .20);
      const volume = audio.createGain();
      volume.gain.setValueAtTime(level * 1.3, now);
      volume.gain.exponentialRampToValueAtTime(.001, now + .20);
      noise.connect(filter).connect(volume).connect(audio.destination);
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        volume.disconnect();
      };
      noise.start(now);
    }

    // Räjähdys syntyy suodatetusta kohinasta. Äänen vaimennus riippuu etäisyydestä kameraan.
    function playBlast(distance) {
      if (!audio || !soundEnabled) return;
      const now = audio.currentTime;
      const gain = audio.createGain();
      gain.connect(audio.destination);
      const rate = audio.sampleRate;
      const length = Math.floor(rate * .85);
      const buffer = audio.createBuffer(1, length, rate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
      const noise = audio.createBufferSource();
      noise.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(64, now + .71);
      gain.gain.setValueAtTime(.36 / (1 + distance / 49), now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .84);
      noise.connect(filter).connect(gain);
      noise.start(now);
      noise.onended = () => gain.disconnect();
    }

    return { setFlying, setSpeed, resume, toggleSound, playShot, playBlast };
  };
})();
