import * as THREE from 'three';
import type { DiurnalAtmosphereState } from './proceduralPmrem';
import type { DisposableRegistry, PbrGeneratorOptions, PbrTextureStack } from './proceduralPbrFoundry';

// ---------------------------------------------------------------------------
// Deterministic Periodic Noise & Sobel Normal Utilities
// ---------------------------------------------------------------------------

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

function vnoisePeriodic(u: number, v: number, freq: number, seed: number): number {
  const period = Math.max(1, Math.round(freq));
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smoothstep(fx - x0);
  const ty = smoothstep(fy - y0);

  const v00 = hash2D(x0, y0, period, seed);
  const v10 = hash2D(x0 + 1, y0, period, seed);
  const v01 = hash2D(x0, y0 + 1, period, seed);
  const v11 = hash2D(x0 + 1, y0 + 1, period, seed);

  const nx0 = v00 + (v10 - v00) * tx;
  const nx1 = v01 + (v11 - v01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

function fbmPeriodic(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoisePeriodic(u, v, freq, seed + i * 71);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function allocRgba(size: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(size * size * 4));
}

function computeSobelNormals(
  height: Float32Array,
  size: number,
  strength: number,
): Uint8Array<ArrayBuffer> {
  const out = allocRgba(size);
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  const at = (x: number, y: number): number => {
    const wx = isPow2 ? x & mask : ((x % size) + size) % size;
    const wy = isPow2 ? y & mask : ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      out[idx] = clampByte(nx * invLen * 0.5 + 0.5);
      out[idx + 1] = clampByte(ny * invLen * 0.5 + 0.5);
      out[idx + 2] = clampByte(nz * invLen * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function makeDataTexture(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildStack(
  id: string,
  size: number,
  albedo: Uint8Array<ArrayBuffer>,
  height: Float32Array,
  rough: Uint8Array<ArrayBuffer>,
  options: PbrGeneratorOptions,
  normalStrengthDefault: number,
): PbrTextureStack {
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  const normalStrength = options.normalStrength ?? normalStrengthDefault;
  const normalRgba = computeSobelNormals(height, size, normalStrength);

  const map = makeDataTexture(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY);
  const normalMap = makeDataTexture(normalRgba, size, THREE.NoColorSpace, repeatX, repeatY);
  const roughnessMap = makeDataTexture(rough, size, THREE.NoColorSpace, repeatX, repeatY);

  if (options.registry) {
    options.registry.trackMany([map, normalMap, roughnessMap]);
  }

  const stack: PbrTextureStack = {
    id,
    size,
    map,
    normalMap,
    roughnessMap,
    setRepeat(rx: number, ry: number): PbrTextureStack {
      map.repeat.set(rx, ry);
      normalMap.repeat.set(rx, ry);
      roughnessMap.repeat.set(rx, ry);
      return stack;
    },
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
  return stack;
}

// ---------------------------------------------------------------------------
// 1. Herringbone Smoked-Oak Parquet Floor (Italian-Saigon Roastery Hall)
// ---------------------------------------------------------------------------

export function createHerringboneOakPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 911;
  const albedo = allocRgba(size);
  const rough = allocRgba(size);
  const height = new Float32Array(size * size);

  const cols = 8; // chevron columns across tile
  const rows = 8; // herringbone steps per column

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Chevron herringbone coordinate fold
      const colF = u * cols;
      const colIdx = Math.floor(colF);
      const localX = colF - colIdx;
      const dir = colIdx % 2 === 0 ? 1 : -1;

      const shiftedV = v * rows + (dir > 0 ? localX : 1 - localX) * 0.85;
      const plankIdx = Math.floor(shiftedV);
      const localV = shiftedV - plankIdx;

      // Beveled wood plank edge groove
      const seamX = localX < 0.032 || localX > 0.968 ? 1 : 0;
      const seamY = localV < 0.045 || localV > 0.955 ? 1 : 0;
      const groove = Math.max(seamX, seamY);

      const plankTone = hash2D(colIdx, plankIdx, 64, seed) * 0.24 - 0.12;
      const plankPhase = hash2D(colIdx + 13, plankIdx + 29, 64, seed + 17) * 6.28;

      // Directional oak fiber along plank diagonal
      const along = dir > 0 ? u * 4 + v * 4 : u * 4 - v * 4;
      const across = dir > 0 ? u * 18 - v * 18 : u * 18 + v * 18;
      const warp = fbmPeriodic(u * 2, v * 2, 4, 3, seed + 37) * 1.4;
      const ring = 0.5 + 0.5 * Math.sin(across * 3.1 + warp * 2.5 + plankPhase);
      const microFiber = vnoisePeriodic(along * 0.5 + 2, across * 0.25 + 2, 8, seed + 83);
      const grain = clamp01(Math.pow(ring, 0.72) * 0.72 + microFiber * 0.28);

      // Rich smoked-oak warm espresso-amber wood palette
      const baseR = lerp(0.24, 0.45, grain) + plankTone * 0.45;
      const baseG = lerp(0.16, 0.31, grain) + plankTone * 0.34;
      const baseB = lerp(0.11, 0.21, grain) + plankTone * 0.22;

      const shade = 1 - groove * 0.52;
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(clamp01(baseR * shade));
      albedo[idx + 1] = clampByte(clamp01(baseG * shade));
      albedo[idx + 2] = clampByte(clamp01(baseB * shade));
      albedo[idx + 3] = 255;

      // Satin hand-oiled parquet sheen (0.28..0.48) catching warm window reflections
      const rg = clamp01(0.30 + (1 - grain) * 0.14 + Math.abs(plankTone) * 0.18 + groove * 0.32);
      const rb = clampByte(rg);
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.58 + (grain - 0.5) * 0.16 - groove * 0.52);
    }
  }

  return buildStack('herringbone-smoked-oak', size, albedo, height, rough, options, 2.5);
}

// ---------------------------------------------------------------------------
// 2. Warm Saigon Terracotta Masonry Brick (Feature Accent & Heritage Facade)
// ---------------------------------------------------------------------------

export function createTerracottaMasonryPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 922;
  const albedo = allocRgba(size);
  const rough = allocRgba(size);
  const height = new Float32Array(size * size);

  const courses = 12;
  const bricksPerRow = 6;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * courses);
    const localV = (v * courses) % 1;
    const rowOffset = (row % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const shiftedU = (u * bricksPerRow + rowOffset) % bricksPerRow;
      const col = Math.floor(shiftedU);
      const localU = shiftedU - col;

      const isMortarH = localV < 0.085 || localV > 0.945;
      const isMortarV = localU < 0.038 || localU > 0.962;
      const isMortar = isMortarH || isMortarV;

      const clayGrain = fbmPeriodic(u, v, 10, 4, seed + 13);
      const kilnShift = hash2D(col, row, 32, seed + 5) * 0.18 - 0.09;
      const idx = (y * size + x) * 4;

      if (isMortar) {
        const mTone = 0.72 + (clayGrain - 0.5) * 0.12;
        albedo[idx] = clampByte(mTone * 0.94);
        albedo[idx + 1] = clampByte(mTone * 0.88);
        albedo[idx + 2] = clampByte(mTone * 0.78);
        albedo[idx + 3] = 255;

        const rb = clampByte(0.86);
        rough[idx] = rb;
        rough[idx + 1] = rb;
        rough[idx + 2] = rb;
        rough[idx + 3] = 255;
        height[y * size + x] = 0.22 + clayGrain * 0.08;
      } else {
        const edgeWear =
          Math.min(localU, 1 - localU) < 0.09 || Math.min(localV, 1 - localV) < 0.14 ? 0.05 : 0;
        const r = clamp01(0.64 + kilnShift + (clayGrain - 0.5) * 0.12 - edgeWear);
        const g = clamp01(0.36 + kilnShift * 0.72 + (clayGrain - 0.5) * 0.09 - edgeWear);
        const b = clamp01(0.24 + kilnShift * 0.5 + (clayGrain - 0.5) * 0.07 - edgeWear);

        albedo[idx] = clampByte(r);
        albedo[idx + 1] = clampByte(g);
        albedo[idx + 2] = clampByte(b);
        albedo[idx + 3] = 255;

        const rb = clampByte(clamp01(0.68 + (1 - clayGrain) * 0.22));
        rough[idx] = rb;
        rough[idx + 1] = rb;
        rough[idx + 2] = rb;
        rough[idx + 3] = 255;
        height[y * size + x] = clamp01(0.64 + (clayGrain - 0.5) * 0.22 - edgeWear * 2.2);
      }
    }
  }

  return buildStack('saigon-terracotta-masonry', size, albedo, height, rough, options, 2.8);
}

// ---------------------------------------------------------------------------
// 3. Cognac Saddle Leather (Curved Banquettes & Bar Stools)
// ---------------------------------------------------------------------------

export function createCognacLeatherPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 933;
  const albedo = allocRgba(size);
  const rough = allocRgba(size);
  const height = new Float32Array(size * size);

  const channels = 6;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const localU = (u * channels) % 1;
      const tuftProfile = Math.sin(localU * Math.PI);
      const stitchSeam = localU < 0.035 || localU > 0.965 ? 1 : 0;

      const pebble = fbmPeriodic(u * 4, v * 4, 8, 3, seed);
      const sheen = 0.8 + tuftProfile * 0.24 + (pebble - 0.5) * 0.14 - stitchSeam * 0.35;

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(clamp01(0.54 * sheen));
      albedo[idx + 1] = clampByte(clamp01(0.28 * sheen));
      albedo[idx + 2] = clampByte(clamp01(0.15 * sheen));
      albedo[idx + 3] = 255;

      const rb = clampByte(clamp01(0.36 + (1 - tuftProfile) * 0.16 + (1 - pebble) * 0.12 + stitchSeam * 0.25));
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.3 + tuftProfile * 0.52 + (pebble - 0.5) * 0.08 - stitchSeam * 0.32);
    }
  }

  return buildStack('cognac-saddle-leather', size, albedo, height, rough, options, 2.1);
}

// ---------------------------------------------------------------------------
// 4. Honed Calacatta Gold Marble (Espresso Bar Counter & Bistro Tops)
// ---------------------------------------------------------------------------

export function createCalacattaMarblePbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 944;
  const albedo = allocRgba(size);
  const rough = allocRgba(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp1 = fbmPeriodic(u, v, 4, 4, seed);
      const warp2 = fbmPeriodic(u + 0.31, v + 0.17, 7, 3, seed + 29);

      // Diagonal golden-taupe Calacatta mineral veins
      const wave = Math.abs(Math.sin((u * 2.4 + v * 1.6 + warp1 * 1.9) * Math.PI));
      const primaryVein = Math.pow(1 - clamp01(wave), 10);
      const secondaryWave = Math.abs(Math.sin((u * 4.5 - v * 3.1 + warp2 * 2.4) * Math.PI));
      const fineVein = Math.pow(1 - clamp01(secondaryWave), 14) * 0.65;

      const r = lerp(0.95, 0.72, primaryVein) - fineVein * 0.12;
      const g = lerp(0.93, 0.63, primaryVein) - fineVein * 0.14;
      const b = lerp(0.89, 0.50, primaryVein) - fineVein * 0.15;

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(clamp01(r));
      albedo[idx + 1] = clampByte(clamp01(g));
      albedo[idx + 2] = clampByte(clamp01(b));
      albedo[idx + 3] = 255;

      const rg = clamp01(0.16 + primaryVein * 0.16 + fineVein * 0.1 + warp2 * 0.05);
      const rb = clampByte(rg);
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.62 - primaryVein * 0.18 - fineVein * 0.1 + (warp2 - 0.5) * 0.06);
    }
  }

  return buildStack('calacatta-gold-marble', size, albedo, height, rough, options, 1.4);
}

// ---------------------------------------------------------------------------
// 5. Sculpted Botanical Fiddle-Leaf / Olive Leaf Alpha Card (ZERO Lollipops!)
// ---------------------------------------------------------------------------

export function createBotanicalLeafCardTexture(
  variant: 'fiddle-leaf' | 'olive',
  registry?: DisposableRegistry,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (variant === 'fiddle-leaf') {
    // Rich violin-shaped Ficus lyrata leaf with natural midrib and lateral veins
    const grad = ctx.createLinearGradient(128, 22, 128, 240);
    grad.addColorStop(0, '#3f6e44');
    grad.addColorStop(0.55, '#2b5232');
    grad.addColorStop(1, '#1d3b23');

    ctx.beginPath();
    ctx.moveTo(128, 238);
    ctx.bezierCurveTo(90, 215, 62, 178, 76, 138);
    ctx.bezierCurveTo(60, 100, 48, 56, 86, 28);
    ctx.bezierCurveTo(110, 14, 146, 14, 170, 28);
    ctx.bezierCurveTo(208, 56, 196, 100, 180, 138);
    ctx.bezierCurveTo(194, 178, 166, 215, 128, 238);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Central woody-emerald midrib + branching veins
    ctx.strokeStyle = 'rgba(154, 198, 128, 0.55)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(128, 244);
    ctx.lineTo(128, 30);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    const veins = [205, 172, 138, 104, 72, 48];
    for (const vy of veins) {
      const span = vy > 130 ? 44 : 58;
      ctx.beginPath();
      ctx.moveTo(128, vy);
      ctx.quadraticCurveTo(128 - span * 0.5, vy - 10, 128 - span, vy - 24);
      ctx.moveTo(128, vy);
      ctx.quadraticCurveTo(128 + span * 0.5, vy - 10, 128 + span, vy - 24);
      ctx.stroke();
    }
  } else {
    // Sunlit Mediterranean / Saigon sidewalk olive twig spray (5 slender silvery-sage leaves)
    ctx.strokeStyle = '#5a5042';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 244);
    ctx.quadraticCurveTo(124, 150, 128, 32);
    ctx.stroke();

    const leaves: Array<[number, number, number, number, number]> = [
      [128, 54, 0, 22, 54],
      [96, 104, -0.58, 19, 48],
      [160, 104, 0.58, 19, 48],
      [90, 162, -0.74, 20, 50],
      [166, 162, 0.74, 20, 50],
      [104, 208, -0.82, 16, 40],
      [152, 208, 0.82, 16, 40],
    ];
    for (const [lx, ly, rot, rx, ry] of leaves) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      const lGrad = ctx.createLinearGradient(0, -ry, 0, ry);
      lGrad.addColorStop(0, '#78986c');
      lGrad.addColorStop(0.5, '#4c6d48');
      lGrad.addColorStop(1, '#365234');
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(205, 224, 186, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, ry * 0.85);
      ctx.lineTo(0, -ry * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  if (registry) {
    registry.track(tex);
  }
  return tex;
}

// ---------------------------------------------------------------------------
// 6. VolumetricSteamGLSL (Espresso Steam Wands + Copper Drum Roaster Exhaust)
// 2-octave upward-advected curl-FBM volumetric plumes coupled live to Erlang-C
// barista utilization & diurnal sunlight scattering (SwiftShader 60 FPS safe).
// ---------------------------------------------------------------------------

export const VOLUMETRIC_STEAM_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float rise = clamp(uv.y, 0.0, 1.0);
    float sway = sin(uTime * (1.8 + uIntensity * 1.4) + rise * 4.5 + position.x * 3.0) * 0.09 * rise;
    float drift = cos(uTime * 1.35 + rise * 3.2) * 0.06 * rise;
    pos.x += sway * (0.6 + uIntensity * 0.65);
    pos.z += drift * (0.6 + uIntensity * 0.65);

    #ifdef USE_INSTANCING
      mat4 worldMat = modelMatrix * instanceMatrix;
    #else
      mat4 worldMat = modelMatrix;
    #endif

    vec4 wp = worldMat * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(worldMat) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const VOLUMETRIC_STEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uSteamColor;
  uniform vec3 uSunTint;
  uniform float uWarmth;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Strictly capped at 2 octaves for SwiftShader 60 FPS parity
  float fbm2(vec2 p) {
    float n = 0.62 * vnoise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.15;
    n += 0.38 * vnoise(p);
    return n;
  }

  void main() {
    float speed = 0.72 + uIntensity * 0.85;
    vec2 uvFlow = vec2(vUv.x * 2.4, vUv.y * 2.2 - uTime * speed);
    float n1 = fbm2(uvFlow);
    float n2 = fbm2(vec2(vUv.x * 4.2 + n1 * 0.75, vUv.y * 3.1 - uTime * speed * 1.25));

    // Soft cylindrical column feathering
    float horizMask = 1.0 - smoothstep(0.08, 0.50, abs(vUv.x - 0.5));
    float vertMask = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    float wisp = smoothstep(0.30, 0.78, n1 * 0.55 + n2 * 0.45);

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vWorldNormal);
    float edgeSoft = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 0.55);

    float alpha = horizMask * vertMask * wisp * edgeSoft * (0.28 + uIntensity * 0.52);
    if (alpha < 0.01) {
      discard;
    }

    vec3 col = mix(uSteamColor, uSunTint, 0.32 + uWarmth * 0.38) * (0.95 + n2 * 0.35);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface VolumetricSteamOptions {
  readonly steamColorHex?: string;
  readonly sunTintHex?: string;
  readonly intensity?: number;
}

export function createVolumetricSteamMaterial(
  options: VolumetricSteamOptions = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: VOLUMETRIC_STEAM_VERTEX_SHADER,
    fragmentShader: VOLUMETRIC_STEAM_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: options.intensity ?? 0.55 },
      uSteamColor: { value: new THREE.Color(options.steamColorHex ?? '#faf3e8') },
      uSunTint: { value: new THREE.Color(options.sunTintHex ?? '#ffd59c') },
      uWarmth: { value: 0.45 },
    },
  });
  mat.userData.tvtCustomShader = 'VolumetricSteamGLSL';
  return mat;
}

export function updateVolumetricSteamUniforms(
  mat: THREE.ShaderMaterial,
  timeSec: number,
  intensity: number,
  atmosphere: DiurnalAtmosphereState,
): void {
  const u = mat.uniforms;
  u.uTime.value = timeSec;
  u.uIntensity.value = clamp01(intensity);
  (u.uSunTint.value as THREE.Color).set(atmosphere.sunColorHex);
  u.uWarmth.value = Math.max(atmosphere.goldenFactor, atmosphere.interiorWarmthFactor * 0.65);
}
