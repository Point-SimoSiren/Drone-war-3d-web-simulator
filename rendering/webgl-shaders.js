// Taivaan, maailman ja hiukkasten WebGL-ohjelmat.
(() => {
  'use strict';

  const { bridge, roadOffset, roadHalfWidth, northRoad } = window.FlightLevel;

  // Shaderit jakavat proseduraalisen kohinan. NOISE-merkintä korvataan sitä tarvitsevissa ohjelmissa.
  const noise = `
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
  `;

  // Taivas piirretään koko ruudun suorakulmioon ja sen väri lasketaan kameran katselusäteestä.
  const skyVertex = `
    attribute vec2 aPoint;
    varying vec2 vPoint;
    void main() {
      vPoint = aPoint;
      gl_Position = vec4(aPoint, 0.0, 1.0);
    }
  `;
  const skyFragment = `
    precision highp float;
    varying vec2 vPoint;
    uniform vec3 uForward, uRight, uUp;
    uniform vec2 uLens;
    uniform float uSea;
    /* NOISE */
    void main() {
      vec3 ray = normalize(uForward + vPoint.x * uLens.x * uRight + vPoint.y * uLens.y * uUp);
      float height = max(ray.y, 0.0);
      vec3 sky = mix(vec3(.82, .79, .66), vec3(.33, .54, .58), smoothstep(-.05, .43, height));
      float light = max(dot(ray, normalize(vec3(.60, .17, -.78))), 0.0);
      sky += vec3(.24, .16, .08) * pow(light, 10.0);
      sky += vec3(.28, .22, .15) * pow(light, 40.0);
      sky = mix(sky, vec3(1.0, .94, .72), smoothstep(.99945, .99972, light));
      vec2 cloudUV = vec2(ray.x * 4.6, ray.y * 12.5) / max(.48, -ray.z + .23);
      float billow = noise(cloudUV) * .65 + noise(cloudUV * 2.5 + 6.0) * .25 + noise(cloudUV * 6.4) * .10;
      float clouds = smoothstep(.55, .74, billow) * smoothstep(.04, .23, height) * (1.0 - smoothstep(.54, .9, height));
      sky = mix(sky, vec3(.88, .82, .66), clouds * .42);
      vec3 coastal = mix(vec3(.69, .80, .83), vec3(.24, .47, .62), smoothstep(0.0, .66, height));
      coastal += vec3(.21, .19, .14) * pow(light, 20.0) + vec3(.16) * clouds;
      sky = mix(sky, coastal, uSea);
      gl_FragColor = vec4(sky, 1.0);
    }
  `.replace('/* NOISE */', noise);

  const worldVertex = `
    attribute vec3 aPosition, aNormal, aColor;
    uniform mat4 uModel, uView, uProjection;
    varying vec3 vWorld, vNormal, vColor, vLocal;
    void main() {
      vec4 world = uModel * vec4(aPosition, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vColor = aColor;
      vLocal = aPosition;
      gl_Position = uProjection * uView * world;
    }
  `;
  // draw() välittää materiaalin uType-arvona. 0 on valaistu malli, 1 maasto, 2 varjo,
  // 3 valaiseva luotiviiva, 4 jokivesi, 5 sillan asfaltti, 6 meri,
  // 7 rantamaasto, 8 meri vedenalaisen sukellusveneen kohdalla ja 9 mustamulta.
  const worldFragment = `
    precision highp float;
    varying vec3 vWorld, vNormal, vColor, vLocal;
    uniform vec3 uEye;
    uniform float uType, uAlpha, uTime, uSea;
    /* NOISE */
    float riverCenter(float x) {
      return ${bridge.z.toFixed(1)} + 31.0 * sin(x * .009) + 10.0 * sin(x * .022);
    }
    float riverWidth(float x) {
      return 22.0 + 4.0 * sin(x * .014);
    }
    vec3 asphalt(float across, float along, float width, float markings, float grain) {
      float dash = smoothstep(.34, .40, fract(along / 8.0));
      float line = 1.0 - smoothstep(.10, .22, across);
      float edge = 1.0 - smoothstep(.06, .20, abs(across - (width - .56)));
      vec3 road = vec3(.32, .34, .33) * (.90 + .19 * grain);
      return mix(road, vec3(.79, .75, .53), max(line * dash * .85, edge * .66) * markings);
    }
    void main() {
      if (uType == 2.0) {
        float shade = 1.0 - smoothstep(.24, 1.0, length(vLocal.xz));
        gl_FragColor = vec4(.12, .105, .07, shade * uAlpha);
        return;
      }
      vec3 normal = normalize(vNormal);
      vec3 base = vColor;
      if (uType == 1.0) {
        float broad = noise(vWorld.xz * .039) * .57 + noise(vWorld.xz * .12) * .28 + noise(vWorld.xz * .43) * .15;
        float grain = noise(vWorld.xz * 1.38);
        base = mix(base * vec3(.84, .91, .89), base * vec3(1.29, 1.21, 1.1), broad);
        base *= .93 + grain * .14;
        float slope = smoothstep(.08, .35, 1.0 - normal.y);
        base = mix(base, vec3(.49, .43, .37) * (.83 + broad * .40), slope * .72);

        float center = -9.0 + sin(vWorld.z * .036) * 10.0 + vWorld.z * .14;
        float track1 = abs(vWorld.x - center);
        float track2 = abs(vWorld.z + 27.0 + sin(vWorld.x * .045) * 11.0);
        float track = min(track1, track2);
        float rut = 1.0 - smoothstep(.23, .72, abs(track - 1.5));
        float path = 1.0 - smoothstep(1.2, 3.5 + grain * 1.4, track);
        base = mix(base, vec3(.63, .53, .37) * (.89 + .2 * broad), path * .58 * (1.0 - slope));
        base *= 1.0 - rut * .16 * (1.0 - slope);

        vec2 yard = abs(vWorld.xz - vec2(0.0, 64.0));
        float paved = (1.0 - smoothstep(22.0, 22.4, yard.x)) * (1.0 - smoothstep(20.0, 20.4, yard.y));
        vec3 pavement = vec3(.45, .46, .40) * (.88 + grain * .18);
        float lane = (1.0 - smoothstep(.10, .23, abs(vWorld.x))) * smoothstep(.25, .31, fract(vWorld.z * .19));
        float edge = 1.0 - smoothstep(.06, .18, abs(abs(vWorld.x) - 5.30));
        float threshold = (1.0 - smoothstep(.12, .28, abs(vWorld.z - 46.0))) * (1.0 - smoothstep(5.2, 5.4, abs(vWorld.x)));
        float padRing = 1.0 - smoothstep(.09, .19, abs(length(vWorld.xz - vec2(0.0, 73.0)) - 3.22));
        pavement = mix(pavement, vec3(.76, .77, .53), max(max(lane * .65, edge * .75), max(threshold, padRing)));
        base = mix(base, pavement, paved);

        float riverOffset = vWorld.z - riverCenter(vWorld.x);
        float shore = abs(riverOffset) - riverWidth(vWorld.x);
        float riverbank = 1.0 - smoothstep(4.0, 16.0, shore + broad * 9.0);
        vec3 silt = mix(vec3(.44, .48, .29), vec3(.53, .45, .32), grain * .62);
        base = mix(base, silt * (.85 + broad * .24), riverbank * .87);
        float rock = smoothstep(12.0, 76.0, vWorld.y) * (.50 + slope * .5);
        base = mix(base, mix(vec3(.32, .34, .34), vec3(.55, .50, .43), broad), rock);

        float alongBank = abs(riverOffset - ${roadOffset.toFixed(1)});
        float approachX = mix(${northRoad.passX.toFixed(1)}, ${bridge.x.toFixed(1)},
          smoothstep(${northRoad.bendEnd.toFixed(1)}, ${northRoad.bendStart.toFixed(1)}, vWorld.z));
        float acrossBridge = abs(vWorld.x - approachX);
        float approach = smoothstep(${northRoad.end.toFixed(1)} - 2.0, ${northRoad.end.toFixed(1)} + 1.0, vWorld.z) *
          (1.0 - smoothstep(${roadOffset.toFixed(1)} - .8, ${roadOffset.toFixed(1)} + .8, riverOffset));
        float highway = 1.0 - smoothstep(${roadHalfWidth}, ${roadHalfWidth} + .38, alongBank);
        float sideRoad = (1.0 - smoothstep(${bridge.halfWidth}, ${bridge.halfWidth} + .38, acrossBridge)) * approach;
        float junction = 1.0 - approach * (1.0 - smoothstep(${bridge.halfWidth}, ${bridge.halfWidth} + 1.4, acrossBridge));
        vec3 shoulder = vec3(.48, .44, .34) * (.88 + grain * .20);
        base = mix(base, shoulder, max(1.0 - smoothstep(${roadHalfWidth} + .8, ${roadHalfWidth} + 2.1, alongBank),
          (1.0 - smoothstep(${bridge.halfWidth} + .7, ${bridge.halfWidth} + 1.9, acrossBridge)) * approach));
        base = mix(base, asphalt(alongBank, vWorld.x, ${roadHalfWidth}, junction, grain), highway);
        base = mix(base, asphalt(acrossBridge, vWorld.z, ${bridge.halfWidth}, 1.0 - highway, grain), sideRoad);
      }
      if (uType == 4.0 || uType == 6.0 || uType == 8.0) {
        vec2 point = vWorld.xz;
        float flow = point.x - uTime * 2.8;
        float wave = sin(flow * .42 + point.y * .53) + .56 * sin(flow * .16 - point.y * .88);
        float ripples = noise(vec2(flow * .22, point.y * .66) + vec2(0.0, uTime * .10));
        float shore = riverWidth(point.x) - abs(point.y - riverCenter(point.x));
        if (uType == 4.0) base = mix(vec3(.30, .49, .43), base, smoothstep(-1.0, 9.0, shore));
        vec3 view = normalize(uEye - vWorld);
        if (uType == 8.0) {
          float outline = 1.0 - smoothstep(.72, 1.0, length(vLocal.xz / vec2(4.4, 22.0)));
          float contrast = mix(.10, .34, smoothstep(.10, .72, abs(view.y)));
          base *= 1.0 - outline * contrast;
        }
        float reflection = pow(1.0 - abs(view.y), 3.0);
        base = mix(base, vec3(.45, .63, .66), .56 * reflection);
        base += vec3(.17, .24, .24) * (smoothstep(.42, .94, ripples) * .34 + wave * .048);
        normal = normalize(vec3(.06 * wave, 1.0, .13 * (ripples - .5)));
      }
      if (uType == 5.0) {
        base = asphalt(abs(vWorld.x - ${bridge.x.toFixed(1)}), vWorld.z, ${bridge.halfWidth}, 1.0, noise(vWorld.xz * 1.38));
      }
      if (uType == 7.0) {
        float rock = smoothstep(.10, .52, 1.0 - normal.y);
        float grain = noise(vWorld.xz * .18) * .72 + noise(vWorld.xz * .83) * .28;
        base = mix(base, vec3(.46, .49, .47), rock * .65) * (.79 + grain * .38);
      }
      if (uType == 9.0) {
        float clods = noise(vWorld.xz * .65) + noise(vWorld.xz * 2.8) * .32;
        base *= .75 + .39 * clods + .25 * noise(vWorld.xz * .06);
      }
      float lambert = max(0.0, dot(normal, normalize(vec3(.66, .34, -.66))));
      vec3 light = vec3(.65, .68, .69) + vec3(.58, .49, .37) * lambert + max(normal.y, 0.0) * .11;
      vec3 color = base * light;
      float distance = length(vWorld - uEye);
      float fog = 1.0 - exp(-distance * .0028);
      vec3 haze = mix(vec3(.66, .63, .52), vec3(.80, .72, .56), smoothstep(12.0, 100.0, vWorld.y));
      haze = mix(haze, vec3(.62, .73, .76), uSea);
      color = mix(color, haze, fog * .92);
      if (uType == 3.0) color = mix(base, haze, fog * .24);
      gl_FragColor = vec4(color, uAlpha);
    }
  `.replace('/* NOISE */', noise);

  // Hiukkasella on maailmankoko, joka pienenee kuvassa etäisyyden kasvaessa.
  // Fragmenttiohjelma pehmentää WebGL:n neliönmuotoisen pisteen reunat.
  const effectVertex = `
    attribute vec3 aPosition, aColor;
    attribute vec2 aEffect;
    attribute float aAlpha;
    uniform mat4 uView, uProjection;
    uniform vec2 uPointScale;
    varying vec3 vColor;
    varying float vAlpha, vKind;
    void main() {
      vec4 view = uView * vec4(aPosition, 1.0);
      gl_Position = uProjection * view;
      gl_PointSize = clamp(aEffect.x * uPointScale.x / max(1.0, -view.z), 1.0, uPointScale.y);
      vColor = aColor;
      vAlpha = aAlpha;
      vKind = aEffect.y;
    }
  `;
  const effectFragment = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha, vKind;
    void main() {
      vec2 uv = gl_PointCoord * 2.0 - 1.0;
      float radius = length(uv);
      float fade = 1.0 - smoothstep(.10, 1.0, radius);
      if (vKind < .5) {
        float turbulence = sin(uv.x * 18.0 + uv.y * 12.0) * cos(uv.y * 16.0 - uv.x * 8.0);
        fade *= .84 + turbulence * .16;
      }
      vec3 color = mix(vColor, vec3(1.0, .98, .73), max(0.0, 1.0 - radius * 2.0) * vKind * .64);
      gl_FragColor = vec4(color, vAlpha * fade);
    }
  `;

  // Käännä ja linkitä shaderit heti, jotta virhe näkyy käynnistyksessä. Välimuistita
  // attribuutit ja uniformien sijainnit, ettei niitä tarvitse hakea piirron aikana.
  function program(gl, vertexSource, fragmentSource, attributes, uniforms) {
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const result = gl.createProgram();
    gl.attachShader(result, vertex);
    gl.attachShader(result, fragment);
    gl.linkProgram(result);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    for (const name of attributes) result[name] = gl.getAttribLocation(result, name);
    for (const name of uniforms) result[name] = gl.getUniformLocation(result, name);
    return result;
  }

  window.FlightShaders = { skyVertex, skyFragment, worldVertex, worldFragment, effectVertex, effectFragment, program };
})();
