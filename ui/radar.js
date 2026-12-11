// Tutkan mittakaava, pyyhkäisy ja paikkamerkkien piirto.
(() => {
  'use strict';

  const { TAU } = window.FlightGeometry;

  // Tutka näyttää vaakasuoran etäisyyden pelaajaan ja kääntyy katsesuunnan mukana.
  function drawRadar(radar, camera, time, drawMarkers) {
    const size = 256;
    const center = 128;
    const radius = 111;
    const range = 146;
    radar.clearRect(0, 0, size, size);
    radar.save();
    radar.beginPath();
    radar.arc(center, center, radius, 0, TAU);
    radar.clip();
    radar.fillStyle = '#17221acd';
    radar.fillRect(0, 0, size, size);
    radar.strokeStyle = '#bcd0a459';
    radar.lineWidth = 2;
    radar.beginPath();
    radar.moveTo(center, center - radius);
    radar.lineTo(center, center + radius);
    radar.moveTo(center - radius, center);
    radar.lineTo(center + radius, center);
    radar.stroke();
    for (const ring of [37, 74, radius - 1]) {
      radar.beginPath();
      radar.arc(center, center, ring, 0, TAU);
      radar.stroke();
    }
    const sweep = -Math.PI / 2 + time * .95;
    radar.fillStyle = '#c9f09825';
    radar.beginPath();
    radar.moveTo(center, center);
    radar.arc(center, center, radius, sweep - .49, sweep);
    radar.closePath();
    radar.fill();
    radar.strokeStyle = '#c9f0988c';
    radar.beginPath();
    radar.moveTo(center, center);
    radar.lineTo(center + Math.cos(sweep) * radius, center + Math.sin(sweep) * radius);
    radar.stroke();
    const sine = Math.sin(camera.yaw);
    const cosine = Math.cos(camera.yaw);
    const mark = (object, color, shape) => {
      const x = object.x - camera.x;
      const z = object.z - camera.z;
      const distance = Math.hypot(x, z);
      if (shape !== 'arrow' && distance > range) return;
      const u = x * cosine + z * sine;
      const v = -x * sine + z * cosine;
      radar.fillStyle = color;
      // Kaukaisen tankin suunta näkyy reunalla. Vain lähialueen kohteet saavat paikkamerkin.
      if (shape === 'arrow') {
        const dx = u / distance;
        const dy = v / distance;
        const edge = radius - 7;
        radar.beginPath();
        radar.moveTo(center + dx * edge, center + dy * edge);
        radar.lineTo(center + dx * (edge - 10) - dy * 6, center + dy * (edge - 10) + dx * 6);
        radar.lineTo(center + dx * (edge - 10) + dy * 6, center + dy * (edge - 10) - dx * 6);
        radar.closePath();
        radar.fill();
        return;
      }
      const px = center + u * radius / range;
      const py = center + v * radius / range;
      if (shape === 'square') {
        radar.fillRect(px - 4, py - 4, 8, 8);
      } else if (shape === 'diamond') {
        radar.beginPath();
        radar.moveTo(px, py - 6);
        radar.lineTo(px + 5, py);
        radar.lineTo(px, py + 6);
        radar.lineTo(px - 5, py);
        radar.closePath();
        radar.fill();
      } else {
        radar.beginPath();
        radar.arc(px, py, shape === 'dot' ? 3 : 5, 0, TAU);
        radar.fill();
      }
    };
    drawMarkers(mark, range);
    radar.fillStyle = '#eef2c8';
    radar.beginPath();
    radar.moveTo(center, center - 10);
    radar.lineTo(center + 7, center + 7);
    radar.lineTo(center, center + 3);
    radar.lineTo(center - 7, center + 7);
    radar.closePath();
    radar.fill();
    radar.restore();
  }

  window.drawFlightRadar = drawRadar;
})();
