import * as THREE from 'three';
import {
  createArchitecturalWoodPbr,
  createAtmosphericSkyMaterial,
  createBotanicalLeafCardTexture,
  createBrushedMetalPbr,
  createCalacattaMarblePbr,
  createCognacLeatherPbr,
  createHerringboneOakPbr,
  createInteriorParallaxMaterial,
  createItalianTravertinePbr,
  createSectionCutawayMaterial,
  createTerracottaMasonryPbr,
  createVolumetricSteamMaterial,
  type DisposableRegistry,
  type DiurnalAtmosphereState,
  type SectionPlaneController,
} from '../graphics';
import {
  ESPRESSO_BAR_PASS_POS,
  ESPRESSO_MACHINE_POS,
  MAX_ROASTERY_BARISTAS,
  type RoasteryTableNode,
} from './roastery3dEngine';
import type { KdsTicket } from '../types/pos';

export interface RoasterySceneRig {
  readonly skyMat: THREE.ShaderMaterial;
  readonly facadeParallaxMat: THREE.ShaderMaterial;
  readonly steamMat: THREE.ShaderMaterial;
  readonly cutawayWallMat: THREE.ShaderMaterial;
  readonly sunLight: THREE.DirectionalLight;
  readonly fillLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly fog: THREE.FogExp2;
  readonly ceilingGroup: THREE.Group;
  readonly pendantBulbMat: THREE.MeshStandardMaterial;
  readonly roasterDrumGroup: THREE.Group;
  readonly roasterAgitatorGroup: THREE.Group;
  readonly roasterFlameMat: THREE.MeshStandardMaterial;
  readonly updateBaristas: (activeCount: number, elapsedSec: number, rushFactor: number) => void;
  readonly croissantMesh: THREE.InstancedMesh;
  readonly kdsCanvas: HTMLCanvasElement;
  readonly kdsTexture: THREE.CanvasTexture;
  readonly kdsMat: THREE.MeshStandardMaterial;
  readonly tableHitMesh: THREE.InstancedMesh;
  readonly getTableIdByHitInstance: (instanceId: number) => string | null;
  readonly syncTables: (nodes: readonly RoasteryTableNode[], selectedTableId: string) => void;
  readonly updateLightingVisuals: (
    atmosphere: DiurnalAtmosphereState,
    utilizationPct: number,
    cutawayActive: boolean,
  ) => void;
}

// Shared rounded-rectangle shape helper for beveled tabletops & counters
function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const cr = Math.min(r, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  s.lineTo(hw, hd - cr);
  s.quadraticCurveTo(hw, hd, hw - cr, hd);
  s.lineTo(-hw + cr, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  s.lineTo(-hw, -hd + cr);
  s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return s;
}

function createBeveledSlabGeo(
  w: number,
  h: number,
  d: number,
  cornerR: number,
  bevel = 0.014,
): THREE.BufferGeometry {
  const shape = createRoundedRectShape(w, d, cornerR);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();

  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  if (pos && norm && uv) {
    const scale = 0.65;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const nz = Math.abs(norm.getZ(i));
      if (ny >= nx && ny >= nz) {
        uv.setXY(i, px * scale, pz * scale);
      } else if (nx >= nz) {
        uv.setXY(i, pz * scale, py * scale);
      } else {
        uv.setXY(i, px * scale, py * scale);
      }
    }
    uv.needsUpdate = true;
  }
  return geo;
}

function createWallSignCanvasTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b130f';
  ctx.fillRect(0, 0, 1024, 192);

  // Double brushed-brass hairline architectural border
  ctx.strokeStyle = '#d4a66a';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 1000, 168);
  ctx.strokeStyle = 'rgba(212, 166, 106, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(22, 22, 980, 148);

  ctx.fillStyle = '#f8efe3';
  ctx.font = '700 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PULSE ROASTERY  ·  SAIGON', 512, 80);

  ctx.fillStyle = '#d8a66c';
  ctx.font = '600 22px monospace';
  ctx.fillText('ITALIAN-SAIGON SPECIALTY ESPRESSO BAR  ·  LIVE KDS & DRUM ROASTER', 512, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  registry.track(tex);
  return tex;
}

export function drawLiveKdsScreen(
  canvas: HTMLCanvasElement,
  tickets: readonly KdsTicket[],
  utilPct: number,
  waitSec: number,
  pressureBar: number,
  rushActive: boolean,
  flashAmount: number,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#16110e';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = rushActive ? '#b91c1c' : '#2d6a4f';
  ctx.fillRect(0, 0, w, 46);

  ctx.fillStyle = '#faf6f0';
  ctx.font = '700 19px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(rushActive ? 'KDS PASS · RUSH +3X' : 'PULSE KDS PASS · LIVE', 14, 23);

  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(utilPct)}% · ${waitSec}s · ${pressureBar.toFixed(1)}b`, w - 14, 23);

  const active = tickets.filter((t) => t.status !== 'served').slice(0, 3);
  if (active.length === 0) {
    ctx.fillStyle = '#8fe0b6';
    ctx.font = '700 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAR PASS CLEAR', w * 0.5, h * 0.56);
  } else {
    active.forEach((tk, idx) => {
      const y = 56 + idx * 62;
      const tone =
        tk.status === 'ready'
          ? '#2d6a4f'
          : tk.priority === 'rush'
            ? '#d97706'
            : '#c85a32';
      ctx.fillStyle = '#251c17';
      ctx.beginPath();
      ctx.roundRect(12, y, w - 24, 54, 8);
      ctx.fill();
      ctx.fillStyle = tone;
      ctx.fillRect(12, y, 7, 54);

      ctx.fillStyle = '#faf6f0';
      ctx.font = '700 18px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${tk.orderCode}  ${tk.tableId}`, 28, y + 19);

      ctx.fillStyle = '#d3c2b2';
      ctx.font = '600 14px sans-serif';
      const first = tk.items[0]?.name.en ?? 'Espresso Order';
      ctx.fillText(
        `${first.slice(0, 26)} (${tk.items.reduce((s, i) => s + i.quantity, 0)}x)`,
        28,
        y + 39,
      );

      ctx.fillStyle = tk.status === 'ready' ? '#8fe0b6' : '#f7c59f';
      ctx.font = '700 15px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(tk.status.toUpperCase(), w - 22, y + 28);
    });
  }

  if (flashAmount > 0.02) {
    ctx.strokeStyle = `rgba(143, 224, 182, ${Math.min(1, flashAmount)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
}

// Shared helper to orient a unit Y-cylinder between two 3D points with radius scale
const _branchUp = new THREE.Vector3(0, 1, 0);
const _branchDir = new THREE.Vector3();
const _branchMid = new THREE.Vector3();
const _branchQuat = new THREE.Quaternion();
const _branchScale = new THREE.Vector3();

function composeBranchSegmentMatrix(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  target: THREE.Matrix4,
): void {
  _branchDir.subVectors(b, a);
  const len = Math.max(0.01, _branchDir.length());
  _branchMid.addVectors(a, b).multiplyScalar(0.5);
  _branchDir.multiplyScalar(1 / len);
  _branchQuat.setFromUnitVectors(_branchUp, _branchDir);
  _branchScale.set(radius, len, radius);
  target.compose(_branchMid, _branchQuat, _branchScale);
}

/**
 * Builds the complete Enclosed Italian-Saigon Specialty Coffee Roastery Flagship 3D Scene:
 * - Zero blank white void: sunlit Saigon sidewalk + opposite InteriorParallaxGLSL heritage shophouse + AtmosphericSkyGLSL
 * - Herringbone smoked-oak parquet floor, honed travertine & Saigon terracotta brick walls, slatted walnut ceiling baffles
 * - Sculpted 3-group brass/obsidian La Marzocco espresso bar w/ VolumetricSteamGLSL & live KDS pass
 * - Glass-walled rotating copper drum coffee roaster alcove
 * - 12 sculpted tables (T01-T12) w/ curved cognac leather banquettes, bentwood chairs & coaster-flush status rings (ZERO floating white pill soup!)
 * - Instanced fiddle-leaf & sidewalk olive botanicals (ZERO lollipop spheres!)
 * - Budget: ~38k-45k tris, <= 95 draw calls, 4 custom GLSL shaders, >= 14 PBR maps, ZERO clearcoat, ZERO PointLights
 */
export function buildRoasteryFlagshipScene(params: {
  scene: THREE.Scene;
  registry: DisposableRegistry;
  sectionController: SectionPlaneController;
  shadowMapSize: number;
}): RoasterySceneRig {
  const { scene, registry, sectionController, shadowMapSize } = params;

  const fog = new THREE.FogExp2('#f0d8bd', 0.011);
  scene.fog = fog;

  // =========================================================================
  // 1. PROCEDURAL PBR FOUNDRY STACKS (16+ Live PBR Maps -> zero flat plastic)
  // =========================================================================
  const herringboneOak = createHerringboneOakPbr({ size: 512, repeatX: 5.5, repeatY: 4.0, registry });
  const travertine = createItalianTravertinePbr({ size: 512, repeatX: 3.0, repeatY: 2.0, registry });
  const terracotta = createTerracottaMasonryPbr({ size: 512, repeatX: 3.5, repeatY: 2.0, registry });
  const walnutSlat = createArchitecturalWoodPbr({
    preset: 'walnut-slat',
    size: 512,
    repeatX: 2.0,
    repeatY: 2.0,
    registry,
  });
  const smokedOak = createArchitecturalWoodPbr({
    preset: 'smoked-oak',
    size: 512,
    repeatX: 1.5,
    repeatY: 1.5,
    registry,
  });
  const brushedBrass = createBrushedMetalPbr({
    preset: 'champagne-gold',
    size: 512,
    flutedRibs: 0,
    registry,
  });
  const flutedBronze = createBrushedMetalPbr({
    preset: 'fluted-bronze',
    size: 512,
    flutedRibs: 28,
    repeatX: 3.5,
    repeatY: 1.0,
    registry,
  });
  const obsidianSteel = createBrushedMetalPbr({
    preset: 'anodized-obsidian',
    size: 256,
    flutedRibs: 0,
    registry,
  });
  const cognacLeather = createCognacLeatherPbr({ size: 256, repeatX: 2.0, repeatY: 1.0, registry });
  const calacattaMarble = createCalacattaMarblePbr({ size: 512, repeatX: 2.4, repeatY: 1.0, registry });
  const fiddleLeafTex = createBotanicalLeafCardTexture('fiddle-leaf', registry);
  const oliveLeafTex = createBotanicalLeafCardTexture('olive', registry);
  const wallSignTex = createWallSignCanvasTexture(registry);

  // Shared Standard PBR Materials (ZERO clearcoat MeshPhysicalMaterial for SwiftShader #245 parity!)
  const matFloor = registry.track(
    new THREE.MeshStandardMaterial({
      map: herringboneOak.map,
      normalMap: herringboneOak.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: herringboneOak.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const matTravertine = registry.track(
    new THREE.MeshStandardMaterial({
      map: travertine.map,
      normalMap: travertine.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: travertine.roughnessMap,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const matTerracotta = registry.track(
    new THREE.MeshStandardMaterial({
      map: terracotta.map,
      normalMap: terracotta.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: terracotta.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const matWalnut = registry.track(
    new THREE.MeshStandardMaterial({
      map: walnutSlat.map,
      normalMap: walnutSlat.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: walnutSlat.roughnessMap,
      roughness: 0.56,
      metalness: 0.05,
    }),
  );
  const matOak = registry.track(
    new THREE.MeshStandardMaterial({
      map: smokedOak.map,
      normalMap: smokedOak.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: smokedOak.roughnessMap,
      roughness: 0.54,
      metalness: 0.04,
      color: new THREE.Color('#d2b08a'),
    }),
  );
  const matBrass = registry.track(
    new THREE.MeshStandardMaterial({
      map: brushedBrass.map,
      normalMap: brushedBrass.normalMap,
      roughnessMap: brushedBrass.roughnessMap,
      metalnessMap: brushedBrass.metalnessMap,
      roughness: 0.34,
      metalness: 0.9,
      color: new THREE.Color('#e8c88c'),
    }),
  );
  const matCopper = registry.track(
    new THREE.MeshStandardMaterial({
      map: brushedBrass.map,
      normalMap: brushedBrass.normalMap,
      roughnessMap: brushedBrass.roughnessMap,
      metalnessMap: brushedBrass.metalnessMap,
      roughness: 0.28,
      metalness: 0.92,
      color: new THREE.Color('#d27d4d'),
    }),
  );
  const matFlutedBronze = registry.track(
    new THREE.MeshStandardMaterial({
      map: flutedBronze.map,
      normalMap: flutedBronze.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: flutedBronze.roughnessMap,
      metalnessMap: flutedBronze.metalnessMap,
      roughness: 0.42,
      metalness: 0.82,
    }),
  );
  const matObsidian = registry.track(
    new THREE.MeshStandardMaterial({
      map: obsidianSteel.map,
      normalMap: obsidianSteel.normalMap,
      roughnessMap: obsidianSteel.roughnessMap,
      metalnessMap: obsidianSteel.metalnessMap,
      roughness: 0.38,
      metalness: 0.78,
      color: new THREE.Color('#27292e'),
    }),
  );
  const matLeather = registry.track(
    new THREE.MeshStandardMaterial({
      map: cognacLeather.map,
      normalMap: cognacLeather.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: cognacLeather.roughnessMap,
      roughness: 0.52,
      metalness: 0.05,
    }),
  );
  const matMarble = registry.track(
    new THREE.MeshStandardMaterial({
      map: calacattaMarble.map,
      normalMap: calacattaMarble.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: calacattaMarble.roughnessMap,
      roughness: 0.26,
      metalness: 0.04,
    }),
  );
  const matGlass = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d4e6f2'),
      roughness: 0.09,
      metalness: 0.15,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  const matCeramic = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f7f2ea'),
      roughness: 0.24,
      metalness: 0.04,
    }),
  );
  const matMatcha = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b7a57'),
      roughness: 0.28,
      metalness: 0.05,
    }),
  );
  const matCroissant = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cc8436'),
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const matPlanter = registry.track(
    new THREE.MeshStandardMaterial({
      map: terracotta.map,
      roughness: 0.78,
      metalness: 0.02,
      color: new THREE.Color('#c27a56'),
    }),
  );
  const matBark = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4a3728'),
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const matSoil = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2d2018'),
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const matCoffeeBeans = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3a2315'),
      roughness: 0.42,
      metalness: 0.08,
    }),
  );
  const matSidewalk = registry.track(
    new THREE.MeshStandardMaterial({
      map: travertine.map,
      normalMap: travertine.normalMap,
      roughness: 0.82,
      metalness: 0.02,
      color: new THREE.Color('#d9cbb8'),
    }),
  );
  const matAsphalt = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3c3b3d'),
      roughness: 0.85,
      metalness: 0.05,
    }),
  );
  const pendantBulbMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff3d4'),
      emissive: new THREE.Color('#ffb55a'),
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  const roasterFlameMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ff8c32'),
      emissive: new THREE.Color('#ff6a18'),
      emissiveIntensity: 2.1,
      roughness: 0.2,
    }),
  );

  // =========================================================================
  // 2. FOUR ACTIVE CUSTOM GLSL SHADERS (All tvtCustomShader tagged)
  // =========================================================================
  const skyMat = registry.track(createAtmosphericSkyMaterial(0.55));
  const facadeParallaxMat = registry.track(
    createInteriorParallaxMaterial({
      gridCols: 6,
      gridRows: 3,
      roomDepth: 0.72,
      seed: 108,
      occupancyRatio: 0.74,
      mullionWidth: 0.055,
      transomWidth: 0.055,
      mullionColorHex: '#3c2a1e',
    }),
  );
  const steamMat = registry.track(
    createVolumetricSteamMaterial({
      steamColorHex: '#fbf4ea',
      sunTintHex: '#ffd9a8',
      intensity: 0.58,
    }),
  );
  const cutawayWallMat = registry.track(
    createSectionCutawayMaterial({
      baseColorHex: '#dfd3c0',
      pocheColorHex: '#251e1a',
      rimColorHex: '#d4a66a',
      rimWidth: 0.14,
      cutHeight: 6.0,
      cutEnabled: false,
    }),
  );
  sectionController.registerCutawayMaterial(cutawayWallMat);

  // =========================================================================
  // 3. LIGHTING RIG (Zero PointLights for SwiftShader #245! Directional + Hemi + PMREM IBL)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#fff2df', '#5a4332', 0.92);
  scene.add(hemiLight);

  // Primary directional sun casting crisp diagonal shafts through the Crittall windows
  const sunLight = new THREE.DirectionalLight('#ffe4bc', 2.95);
  sunLight.position.set(-16, 11.5, 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 42;
  sunLight.shadow.camera.left = -11.5;
  sunLight.shadow.camera.right = 11.5;
  sunLight.shadow.camera.top = 9.5;
  sunLight.shadow.camera.bottom = -9.5;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  // Warm interior brass-pendant & espresso-bar bounce directional fill (no shadow cost!)
  const fillLight = new THREE.DirectionalLight('#ffbe78', 0.85);
  fillLight.position.set(5.5, 5.2, -3.5);
  scene.add(fillLight);

  // =========================================================================
  // 4. EXTERIOR SAIGON SUNLIT SIDEWALK, HERITAGE FACADE & ATMOSPHERIC SKY
  //    (Completely eradicates the old blank white Crittall window void!)
  // =========================================================================
  const skyDome = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(62, 28, 18)),
    skyMat,
  );
  scene.add(skyDome);

  const exteriorGroup = new THREE.Group();
  // Sunlit travertine sidewalk terrace outside left Crittall windows (-7.6..-13.0)
  const sidewalk = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(5.6, 0.16, 22.0)),
    matSidewalk,
  );
  sidewalk.position.set(-10.5, -0.08, 0.5);
  sidewalk.receiveShadow = true;
  exteriorGroup.add(sidewalk);

  // Granite street curb & warm Saigon tree-lined street asphalt
  const curb = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.28, 0.22, 22.0)),
    matTravertine,
  );
  curb.position.set(-13.3, -0.06, 0.5);
  exteriorGroup.add(curb);

  const street = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(10.0, 0.1, 26.0)),
    matAsphalt,
  );
  street.position.set(-18.4, -0.14, 0.5);
  exteriorGroup.add(street);

  // Warm opposite Saigon Indochine-Italian architectural shophouse facade (visible right through Crittall panes!)
  const facadeBody = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(2.4, 11.2, 24.0)),
    matTerracotta,
  );
  facadeBody.position.set(-17.4, 5.4, 0.5);
  exteriorGroup.add(facadeBody);

  // InteriorParallaxGLSL glazed heritage shophouse bays facing +X straight into our Crittall windows!
  const facadeWindows = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(21.0, 7.8)),
    facadeParallaxMat,
  );
  facadeWindows.position.set(-16.16, 5.2, 0.5);
  facadeWindows.rotation.y = Math.PI / 2;
  exteriorGroup.add(facadeWindows);

  // Outdoor sidewalk terracotta cafe awning overhanging the Crittall window facade
  const awningGeo = registry.track(new THREE.BoxGeometry(1.75, 0.08, 10.8));
  const awning = new THREE.Mesh(awningGeo, matTerracotta);
  awning.position.set(-8.55, 3.45, -0.2);
  awning.rotation.z = 0.24;
  exteriorGroup.add(awning);

  scene.add(exteriorGroup);

  // =========================================================================
  // 5. ENCLOSED ROASTERY ARCHITECTURAL SHELL (Floor, Walls, Crittall Windows, Slatted Ceiling)
  // =========================================================================
  const floorMesh = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(15.6, 0.16, 11.4)),
    matFloor,
  );
  floorMesh.position.set(0.1, -0.08, 0.15);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // Honed marble service strip behind the espresso bar
  const barFloorInlay = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(7.2, 0.014, 2.2)),
    matMarble,
  );
  barFloorInlay.position.set(-0.15, 0.006, -4.15);
  barFloorInlay.receiveShadow = true;
  scene.add(barFloorInlay);

  // Feature terracotta brick center accent recessed panel behind espresso bar
  const backBrickPanel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(6.8, 3.85, 0.1)),
    matTerracotta,
  );
  backBrickPanel.position.set(-0.15, 2.15, -5.32);
  backBrickPanel.receiveShadow = true;
  scene.add(backBrickPanel);

  // Batched Honed Travertine Architectural Masses (Back Wall + Knee Wall + Pilasters + Exterior Cornices -> 1 draw call!)
  const dummy = new THREE.Object3D();
  const travertineSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [
    { pos: [0.1, 2.275, -5.52], scale: [15.8, 4.55, 0.34] }, // Back feature wall
    { pos: [-7.62, 0.23, 0.15], scale: [0.36, 0.46, 11.4] }, // Left Crittall knee-plinth
    { pos: [-7.55, 2.275, -5.35], scale: [0.46, 4.55, 0.42] },
    { pos: [-3.8, 2.275, -5.35], scale: [0.46, 4.55, 0.42] },
    { pos: [3.55, 2.275, -5.35], scale: [0.46, 4.55, 0.42] },
    { pos: [7.75, 2.275, -5.35], scale: [0.46, 4.55, 0.42] },
    { pos: [7.75, 2.275, 0.15], scale: [0.46, 4.55, 0.42] },
    { pos: [7.75, 2.275, 5.55], scale: [0.46, 4.55, 0.42] },
    { pos: [-16.05, 1.55, 0.5], scale: [0.55, 0.28, 24.4] },
    { pos: [-16.05, 5.2, 0.5], scale: [0.55, 0.28, 24.4] },
    { pos: [-16.05, 9.3, 0.5], scale: [0.55, 0.28, 24.4] },
    { pos: [-16.05, 10.95, 0.5], scale: [0.55, 0.28, 24.4] },
  ];
  const travertineInst = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(1, 1, 1)),
    matTravertine,
    travertineSpecs.length,
  );
  travertineInst.receiveShadow = true;
  travertineSpecs.forEach((b, idx) => {
    dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
    dummy.updateMatrix();
    travertineInst.setMatrixAt(idx, dummy.matrix);
  });
  travertineInst.instanceMatrix.needsUpdate = true;
  scene.add(travertineInst);

  // Upper Cutaway Architectural Envelope (Right wall + left lintel use SectionCutawayGLSL!)
  const rightWall = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.34, 4.55, 11.4)),
    cutawayWallMat,
  );
  rightWall.position.set(7.85, 2.275, 0.15);
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  const leftUpperLintel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.38, 0.62, 11.4)),
    cutawayWallMat,
  );
  leftUpperLintel.position.set(-7.62, 4.24, 0.15);
  scene.add(leftUpperLintel);

  // Black-Steel Crittall Window Mullions + Roaster Partition + Terrace Rail (InstancedMesh -> 1 draw call!)
  const mullionGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const mullionSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [
    { pos: [-10.15, 0.92, -0.2], scale: [0.05, 0.05, 11.0] }, // Exterior terrace rail
    { pos: [-0.2, 0.045, -3.15], scale: [6.18, 0.09, 0.94] }, // Espresso bar toe-kick
  ];
  for (let i = 0; i <= 7; i++) {
    const z = -5.2 + i * 1.5;
    mullionSpecs.push({ pos: [-7.62, 2.2, z], scale: [0.09, 3.55, 0.065] });
  }
  for (const y of [0.48, 1.48, 2.48, 3.45, 3.92]) {
    mullionSpecs.push({ pos: [-7.62, y, 0.05], scale: [0.085, 0.055, 10.6] });
  }
  for (const rz of [-4.9, -3.4, -1.9, -0.38]) {
    mullionSpecs.push({ pos: [4.68, 2.15, rz], scale: [0.06, 4.3, 0.06] });
  }
  mullionSpecs.push({ pos: [4.68, 4.24, -2.65], scale: [0.07, 0.08, 4.65] });
  mullionSpecs.push({ pos: [4.68, 0.05, -2.65], scale: [0.07, 0.1, 4.65] });
  mullionSpecs.push({ pos: [4.68, 1.35, -2.65], scale: [0.05, 0.045, 4.65] });
  mullionSpecs.push({ pos: [4.68, 2.85, -2.65], scale: [0.05, 0.045, 4.65] });
  for (const rx of [6.15, 7.62]) {
    mullionSpecs.push({ pos: [rx, 2.15, -0.38], scale: [0.06, 4.3, 0.06] });
  }
  mullionSpecs.push({ pos: [6.18, 4.24, -0.38], scale: [3.02, 0.08, 0.07] });
  mullionSpecs.push({ pos: [6.18, 0.05, -0.38], scale: [3.02, 0.1, 0.07] });
  mullionSpecs.push({ pos: [6.18, 1.35, -0.38], scale: [3.02, 0.045, 0.05] });
  mullionSpecs.push({ pos: [6.18, 2.85, -0.38], scale: [3.02, 0.045, 0.05] });

  const crittallInst = new THREE.InstancedMesh(mullionGeo, matObsidian, mullionSpecs.length);
  crittallInst.castShadow = true;
  mullionSpecs.forEach((m, i) => {
    dummy.position.set(m.pos[0], m.pos[1], m.pos[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(m.scale[0], m.scale[1], m.scale[2]);
    dummy.updateMatrix();
    crittallInst.setMatrixAt(i, dummy.matrix);
  });
  crittallInst.instanceMatrix.needsUpdate = true;
  scene.add(crittallInst);

  // Architectural glass sheets batched into 1 InstancedMesh (Crittall + Roaster Side + Roaster Front!)
  const glassInst = new THREE.InstancedMesh(
    registry.track(new THREE.PlaneGeometry(1, 1)),
    matGlass,
    3,
  );
  const glassSpecs: Array<{ pos: [number, number, number]; rotY: number; scale: [number, number, number] }> = [
    { pos: [-7.62, 2.2, 0.05], rotY: Math.PI / 2, scale: [10.5, 3.45, 1] },
    { pos: [4.68, 2.14, -2.65], rotY: -Math.PI / 2, scale: [4.55, 4.18, 1] },
    { pos: [6.18, 2.14, -0.38], rotY: 0, scale: [2.96, 4.18, 1] },
  ];
  glassSpecs.forEach((g, idx) => {
    dummy.position.set(g.pos[0], g.pos[1], g.pos[2]);
    dummy.rotation.set(0, g.rotY, 0);
    dummy.scale.set(g.scale[0], g.scale[1], g.scale[2]);
    dummy.updateMatrix();
    glassInst.setMatrixAt(idx, dummy.matrix);
  });
  glassInst.instanceMatrix.needsUpdate = true;
  scene.add(glassInst);

  // Back Wall Signboard & Floating Walnut Display Shelves + Instanced Specialty Canisters
  const signFrame = new THREE.Mesh(registry.track(new THREE.BoxGeometry(4.35, 0.84, 0.09)), matBrass);
  signFrame.position.set(-0.15, 3.48, -5.24);
  scene.add(signFrame);
  const signFace = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(4.2, 0.74)),
    registry.track(new THREE.MeshBasicMaterial({ map: wallSignTex })),
  );
  signFace.position.set(-0.15, 3.48, -5.19);
  scene.add(signFace);

  const shelfYs = [1.68, 2.22, 2.74];
  const shelfInst = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(5.6, 0.06, 0.34)),
    matWalnut,
    shelfYs.length,
  );
  shelfInst.receiveShadow = true;
  shelfYs.forEach((sy, idx) => {
    dummy.position.set(-0.15, sy, -5.14);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    shelfInst.setMatrixAt(idx, dummy.matrix);
  });
  shelfInst.instanceMatrix.needsUpdate = true;
  scene.add(shelfInst);

  // Instanced Copper Roast Canisters on Back Shelves (10 segments -> silky silhouette, tight tri budget!)
  const canisterGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.075, 0.0),
        new THREE.Vector2(0.078, 0.2),
        new THREE.Vector2(0.068, 0.22),
        new THREE.Vector2(0.072, 0.24),
        new THREE.Vector2(0.0, 0.24),
      ],
      9,
    ),
  );
  const canisterPositions: Array<[number, number, number]> = [];
  for (const sy of [1.71, 2.25, 2.77]) {
    for (let cx = -2.6; cx <= 2.3; cx += 0.44) {
      if (Math.abs(cx + 0.15) < 0.25 && sy > 2.6) continue;
      canisterPositions.push([cx, sy, -5.14]);
    }
  }
  const canisterInst = new THREE.InstancedMesh(canisterGeo, matCopper, canisterPositions.length);
  canisterPositions.forEach(([x, y, z], i) => {
    const sc = 0.88 + ((i * 19) % 5) * 0.07;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(sc, sc * (0.9 + ((i * 7) % 4) * 0.08), sc);
    dummy.updateMatrix();
    canisterInst.setMatrixAt(i, dummy.matrix);
  });
  canisterInst.instanceMatrix.needsUpdate = true;
  scene.add(canisterInst);

  // Slatted Walnut Acoustic Ceiling Baffles + 7 Brushed-Brass Cone Pendant Lamps (lifted cleanly on Floorplan Cutaway!)
  const ceilingGroup = new THREE.Group();
  const slatGeo = registry.track(new THREE.BoxGeometry(15.2, 0.16, 0.07));
  const slatCount = 22;
  const slatInst = new THREE.InstancedMesh(slatGeo, matWalnut, slatCount);
  for (let i = 0; i < slatCount; i++) {
    const z = -5.1 + i * 0.48;
    dummy.position.set(0.1, 4.42, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatInst.setMatrixAt(i, dummy.matrix);
  }
  slatInst.instanceMatrix.needsUpdate = true;
  ceilingGroup.add(slatInst);

  // Dark acoustic ceiling plenum slab behind walnut baffles
  const plenum = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(15.6, 0.12, 11.4)),
    matObsidian,
  );
  plenum.position.set(0.1, 4.56, 0.15);
  ceilingGroup.add(plenum);

  // 7 Sculpted Brushed-Brass Cone Pendants (LatheGeometry domes + cords + glowing warm filament bulbs)
  const pendantPositions: Array<[number, number, number]> = [
    [-2.1, 2.95, -3.1],
    [-0.15, 2.95, -3.1],
    [1.8, 2.95, -3.1],
    [-2.4, 3.05, 1.55],
    [0.45, 3.05, 1.55],
    [-2.4, 3.05, 3.7],
    [3.55, 3.05, 1.75],
  ];
  const shadeGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.03, 0.24),
        new THREE.Vector2(0.06, 0.18),
        new THREE.Vector2(0.16, 0.06),
        new THREE.Vector2(0.24, 0.0),
        new THREE.Vector2(0.22, 0.0),
        new THREE.Vector2(0.14, 0.06),
      ],
      14,
    ),
  );
  const cordGeo = registry.track(new THREE.CylinderGeometry(0.008, 0.008, 1.45, 5));
  const bulbGeo = registry.track(new THREE.SphereGeometry(0.058, 8, 6));

  const shadeInst = new THREE.InstancedMesh(shadeGeo, matBrass, pendantPositions.length);
  const cordInst = new THREE.InstancedMesh(cordGeo, matObsidian, pendantPositions.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, pendantBulbMat, pendantPositions.length);
  pendantPositions.forEach(([px, py, pz], idx) => {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    shadeInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, py + 0.85, pz);
    dummy.updateMatrix();
    cordInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, py + 0.03, pz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  shadeInst.instanceMatrix.needsUpdate = true;
  cordInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  ceilingGroup.add(shadeInst, cordInst, bulbInst);
  scene.add(ceilingGroup);

  // =========================================================================
  // 6. HERO CENTERPIECE #1: SCULPTED 3-GROUP BRASS/OBSIDIAN ESPRESSO BAR
  // =========================================================================
  const barGroup = new THREE.Group();

  // Fluted bronze architectural front bar body + dark walnut toe-kick
  const barBody = new THREE.Mesh(
    registry.track(createBeveledSlabGeo(6.4, 0.96, 1.08, 0.22, 0.02)),
    matFlutedBronze,
  );
  barBody.position.set(-0.2, 0.08, -3.15);
  barBody.castShadow = true;
  barBody.receiveShadow = true;
  barGroup.add(barBody);

  const barKick = new THREE.Mesh(registry.track(new THREE.BoxGeometry(6.18, 0.09, 0.94)), matObsidian);
  barKick.position.set(-0.2, 0.045, -3.15);
  barGroup.add(barKick);

  // Honed Calacatta Gold marble overhang counter slab
  const barCounter = new THREE.Mesh(
    registry.track(createBeveledSlabGeo(6.62, 0.085, 1.24, 0.24, 0.016)),
    matMarble,
  );
  barCounter.position.set(-0.2, 1.04, -3.15);
  barCounter.castShadow = true;
  barCounter.receiveShadow = true;
  barGroup.add(barCounter);

  // Continuous brushed-brass guest footrail along front bar apron
  const footrail = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.024, 0.024, 6.0, 12)), matBrass);
  footrail.rotation.z = Math.PI / 2;
  footrail.position.set(-0.2, 0.16, -2.52);
  barGroup.add(footrail);

  // Sculpted 3-Group La Marzocco Brass & Obsidian Espresso Machine
  const machineGroup = new THREE.Group();
  machineGroup.position.set(ESPRESSO_MACHINE_POS.x, 1.125, ESPRESSO_MACHINE_POS.z);

  const chassis = new THREE.Mesh(
    registry.track(createBeveledSlabGeo(1.66, 0.48, 0.66, 0.06, 0.015)),
    matObsidian,
  );
  chassis.castShadow = true;
  machineGroup.add(chassis);

  // Brushed champagne-brass side cheeks (InstancedMesh) & top cup-warmer rail
  const cheekInst = new THREE.InstancedMesh(
    registry.track(createBeveledSlabGeo(0.055, 0.5, 0.68, 0.04, 0.01)),
    matBrass,
    2,
  );
  cheekInst.castShadow = true;
  [-0.84, 0.84].forEach((sx, idx) => {
    dummy.position.set(sx, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cheekInst.setMatrixAt(idx, dummy.matrix);
  });
  cheekInst.instanceMatrix.needsUpdate = true;
  machineGroup.add(cheekInst);

  const warmerRail = new THREE.Mesh(registry.track(new THREE.BoxGeometry(1.56, 0.03, 0.54)), matBrass);
  warmerRail.position.set(0, 0.51, -0.02);
  machineGroup.add(warmerRail);

  // 3 Machined Brass Group Heads + Angled Walnut Portafilters + Pressure Gauges (InstancedMesh!)
  const groupBellGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.068, 0.0),
        new THREE.Vector2(0.072, 0.06),
        new THREE.Vector2(0.088, 0.12),
        new THREE.Vector2(0.075, 0.18),
      ],
      16,
    ),
  );
  const handleGeo = registry.track(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 10));
  const gaugeGeo = registry.track(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 16));
  const wandGeo = registry.track(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8));

  const groupXs = [-0.48, 0, 0.48];
  const bellInst = new THREE.InstancedMesh(groupBellGeo, matBrass, 3);
  const pfInst = new THREE.InstancedMesh(handleGeo, matWalnut, 3);
  const gaugeInst = new THREE.InstancedMesh(gaugeGeo, matCeramic, 3);
  groupXs.forEach((gx, idx) => {
    dummy.position.set(gx, 0.19, 0.34);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bellInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(gx, 0.17, 0.48);
    dummy.rotation.set(Math.PI / 2.25, 0, 0);
    dummy.updateMatrix();
    pfInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(gx, 0.4, 0.335);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    gaugeInst.setMatrixAt(idx, dummy.matrix);
  });
  bellInst.instanceMatrix.needsUpdate = true;
  pfInst.instanceMatrix.needsUpdate = true;
  gaugeInst.instanceMatrix.needsUpdate = true;
  machineGroup.add(bellInst, pfInst, gaugeInst);

  const wandInst = new THREE.InstancedMesh(wandGeo, matBrass, 2);
  [-0.72, 0.72].forEach((wx, idx) => {
    dummy.position.set(wx, 0.22, 0.38);
    dummy.rotation.set(0.22, 0, wx < 0 ? 0.18 : -0.18);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wandInst.setMatrixAt(idx, dummy.matrix);
  });
  wandInst.instanceMatrix.needsUpdate = true;
  machineGroup.add(wandInst);

  // Perforated stainless drip tray
  const dripTray = new THREE.Mesh(registry.track(new THREE.BoxGeometry(1.54, 0.045, 0.24)), matObsidian);
  dripTray.position.set(0, 0.025, 0.44);
  machineGroup.add(dripTray);

  // Stacked Ceramic Espresso Cups warming on machine crown (InstancedMesh -> 1 draw call!)
  const miniCupGeo = registry.track(new THREE.CylinderGeometry(0.042, 0.032, 0.068, 12));
  const cupCrownInst = new THREE.InstancedMesh(miniCupGeo, matCeramic, 12);
  for (let i = 0; i < 12; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    dummy.position.set(-0.52 + col * 0.2, 0.54 + row * 0.068, -0.06 + (row % 2) * 0.08);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cupCrownInst.setMatrixAt(i, dummy.matrix);
  }
  cupCrownInst.instanceMatrix.needsUpdate = true;
  machineGroup.add(cupCrownInst);
  barGroup.add(machineGroup);

  // VolumetricSteamGLSL Plumes rising from the 3 Espresso Group Heads + Roaster Exhaust (InstancedMesh -> 1 draw call!)
  const steamPlaneGeo = registry.track(new THREE.PlaneGeometry(0.44, 1.38, 4, 8));
  const steamAnchors: Array<[number, number, number, number]> = [
    [ESPRESSO_MACHINE_POS.x - 0.5, 2.15, ESPRESSO_MACHINE_POS.z + 0.25, 0.92],
    [ESPRESSO_MACHINE_POS.x, 2.22, ESPRESSO_MACHINE_POS.z + 0.25, 1.08],
    [ESPRESSO_MACHINE_POS.x + 0.5, 2.15, ESPRESSO_MACHINE_POS.z + 0.25, 0.92],
    [6.1, 2.52, -1.3, 1.18], // Copper drum roaster cooling tray aroma plume!
  ];
  const steamInst = new THREE.InstancedMesh(steamPlaneGeo, steamMat, steamAnchors.length * 2);
  let steamIdx = 0;
  for (const [sx, sy, sz, sc] of steamAnchors) {
    for (const rotY of [0.25, 1.82]) {
      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      steamInst.setMatrixAt(steamIdx++, dummy.matrix);
    }
  }
  steamInst.instanceMatrix.needsUpdate = true;
  barGroup.add(steamInst);

  // Dual Mythos Espresso Grinders on right of machine (InstancedMesh -> 2 draw calls!)
  const hopperGeo = registry.track(new THREE.CylinderGeometry(0.11, 0.045, 0.26, 14));
  const grinderBodyInst = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(0.18, 0.34, 0.24)),
    matObsidian,
    2,
  );
  grinderBodyInst.castShadow = true;
  const grinderHopperInst = new THREE.InstancedMesh(hopperGeo, matCoffeeBeans, 2);
  [1.02, 1.32].forEach((gx, idx) => {
    dummy.position.set(gx, 1.29, -3.22);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grinderBodyInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(gx, 1.56, -3.22);
    dummy.updateMatrix();
    grinderHopperInst.setMatrixAt(idx, dummy.matrix);
  });
  grinderBodyInst.instanceMatrix.needsUpdate = true;
  grinderHopperInst.instanceMatrix.needsUpdate = true;
  barGroup.add(grinderBodyInst, grinderHopperInst);

  // Glass Viennoiserie Pastry Case (left flank of espresso bar) + Instanced Croissants!
  const pastryPlinth = new THREE.Mesh(registry.track(new THREE.BoxGeometry(1.52, 0.08, 0.72)), matWalnut);
  pastryPlinth.position.set(-2.28, 1.16, -3.14);
  barGroup.add(pastryPlinth);

  const pastryHood = new THREE.Mesh(registry.track(new THREE.BoxGeometry(1.48, 0.42, 0.68)), matGlass);
  pastryHood.position.set(-2.28, 1.4, -3.14);
  barGroup.add(pastryHood);

  const pastryTrim = new THREE.Mesh(registry.track(new THREE.BoxGeometry(1.52, 0.025, 0.72)), matBrass);
  pastryTrim.position.set(-2.28, 1.62, -3.14);
  barGroup.add(pastryTrim);

  const croissantGeo = registry.track(new THREE.TorusGeometry(0.068, 0.028, 5, 10, Math.PI * 1.35));
  const croissantMesh = new THREE.InstancedMesh(croissantGeo, matCroissant, 12);
  for (let i = 0; i < 12; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    dummy.position.set(-2.82 + col * 0.21, 1.23, -3.32 + row * 0.32);
    dummy.rotation.set(Math.PI / 2, 0, (i % 3) * 0.45);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    croissantMesh.setMatrixAt(i, dummy.matrix);
  }
  croissantMesh.instanceMatrix.needsUpdate = true;
  barGroup.add(croissantMesh);

  // Live Glowing Angled KDS Pass Monitor on Espresso Bar Right Flank
  const kdsCanvas = document.createElement('canvas');
  kdsCanvas.width = 512;
  kdsCanvas.height = 256;
  const kdsTexture = registry.track(new THREE.CanvasTexture(kdsCanvas));
  kdsTexture.colorSpace = THREE.SRGBColorSpace;
  const kdsMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: kdsTexture,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: kdsTexture,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.1,
    }),
  );

  const kdsStand = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.032, 0.055, 0.34, 12)), matBrass);
  kdsStand.position.set(ESPRESSO_BAR_PASS_POS.x + 0.32, 1.28, -3.02);
  barGroup.add(kdsStand);

  const kdsBezel = new THREE.Mesh(registry.track(new THREE.BoxGeometry(0.84, 0.46, 0.045)), matObsidian);
  kdsBezel.position.set(ESPRESSO_BAR_PASS_POS.x + 0.32, 1.56, -3.0);
  kdsBezel.rotation.set(-0.22, -0.34, 0);
  barGroup.add(kdsBezel);

  const kdsScreen = new THREE.Mesh(registry.track(new THREE.PlaneGeometry(0.78, 0.39)), kdsMat);
  kdsScreen.position.set(ESPRESSO_BAR_PASS_POS.x + 0.32, 1.56, -2.974);
  kdsScreen.rotation.set(-0.22, -0.34, 0);
  barGroup.add(kdsScreen);

  scene.add(barGroup);

  // Barista Figures behind Espresso Bar (InstancedMesh -> 4 draw calls total for 1..5 baristas, zero rAF allocs!)
  const apronMat = registry.track(new THREE.MeshStandardMaterial({ color: '#6b4730', roughness: 0.85 }));
  const shirtMat = registry.track(new THREE.MeshStandardMaterial({ color: '#24201d', roughness: 0.8 }));
  const skinMat = registry.track(new THREE.MeshStandardMaterial({ color: '#d8b698', roughness: 0.62 }));
  const baristaAnchors = [-1.45, -0.25, 0.95, -2.35, 1.85];

  const bBodyGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.16, 0.0),
        new THREE.Vector2(0.15, 0.45),
        new THREE.Vector2(0.14, 0.82),
        new THREE.Vector2(0.18, 1.18),
        new THREE.Vector2(0.16, 1.32),
        new THREE.Vector2(0.06, 1.38),
      ],
      14,
    ),
  );
  const bApronGeo = registry.track(
    new THREE.CylinderGeometry(0.175, 0.165, 0.78, 12, 1, true, -0.95, 1.9),
  );
  const bArmGeo = registry.track(new THREE.CapsuleGeometry(0.042, 0.34, 4, 8));
  const bHeadGeo = registry.track(new THREE.SphereGeometry(0.115, 14, 12));

  const baristaBodyInst = new THREE.InstancedMesh(bBodyGeo, shirtMat, MAX_ROASTERY_BARISTAS);
  const baristaApronInst = new THREE.InstancedMesh(bApronGeo, apronMat, MAX_ROASTERY_BARISTAS);
  const baristaArmInst = new THREE.InstancedMesh(bArmGeo, shirtMat, MAX_ROASTERY_BARISTAS * 2);
  const baristaHeadInst = new THREE.InstancedMesh(bHeadGeo, skinMat, MAX_ROASTERY_BARISTAS);
  baristaBodyInst.castShadow = true;
  baristaHeadInst.castShadow = true;
  scene.add(baristaBodyInst, baristaApronInst, baristaArmInst, baristaHeadInst);

  const bDummy = new THREE.Object3D();
  const updateBaristas = (activeCount: number, elapsedSec: number, rushFactor: number): void => {
    const count = Math.max(1, Math.min(MAX_ROASTERY_BARISTAS, Math.round(activeCount)));
    baristaBodyInst.count = count;
    baristaApronInst.count = count;
    baristaArmInst.count = count * 2;
    baristaHeadInst.count = count;

    const pace = 1.65 + rushFactor * 1.45;
    for (let i = 0; i < count; i++) {
      const bx = baristaAnchors[i] + Math.sin(elapsedSec * pace * 0.7 + i * 2.1) * 0.18;
      const bz = -4.12 + Math.cos(elapsedSec * pace * 0.55 + i * 1.4) * 0.05;
      const yaw = Math.sin(elapsedSec * pace * 0.65 + i * 1.7) * 0.16;

      bDummy.position.set(bx, 0, bz);
      bDummy.rotation.set(0, yaw, 0);
      bDummy.scale.set(1, 1, 1);
      bDummy.updateMatrix();
      baristaBodyInst.setMatrixAt(i, bDummy.matrix);

      bDummy.position.set(bx, 0.84, bz + 0.01);
      bDummy.updateMatrix();
      baristaApronInst.setMatrixAt(i, bDummy.matrix);

      bDummy.position.set(bx, 1.52, bz + 0.01);
      bDummy.updateMatrix();
      baristaHeadInst.setMatrixAt(i, bDummy.matrix);

      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const side = sideIdx === 0 ? -1 : 1;
        const armLift = Math.sin(elapsedSec * pace * 1.3 + i * 2.3 + sideIdx * 1.5) * 0.14;
        bDummy.position.set(bx + side * 0.2, 1.12 + armLift * 0.15, bz + 0.14);
        bDummy.rotation.set(0.88 + armLift, yaw, side * 0.16);
        bDummy.scale.set(1, 1, 1);
        bDummy.updateMatrix();
        baristaArmInst.setMatrixAt(i * 2 + sideIdx, bDummy.matrix);
      }
    }
    baristaBodyInst.instanceMatrix.needsUpdate = true;
    baristaApronInst.instanceMatrix.needsUpdate = true;
    baristaArmInst.instanceMatrix.needsUpdate = true;
    baristaHeadInst.instanceMatrix.needsUpdate = true;
  };
  updateBaristas(2, 0, 0.35);

  // =========================================================================
  // 7. HERO CENTERPIECE #2: GLASS-WALLED ROTATING COPPER DRUM COFFEE ROASTER
  // =========================================================================
  const roasterGroup = new THREE.Group();
  roasterGroup.position.set(6.18, 0, -2.25);

  // Dark basalt/travertine elevated roaster plinth
  const rPlinth = new THREE.Mesh(
    registry.track(createBeveledSlabGeo(2.55, 0.14, 3.6, 0.16, 0.02)),
    matObsidian,
  );
  rPlinth.position.set(0, 0, 0);
  rPlinth.receiveShadow = true;
  roasterGroup.add(rPlinth);

  // Roaster iron base chassis
  const rBase = new THREE.Mesh(
    registry.track(createBeveledSlabGeo(1.15, 0.82, 1.58, 0.08, 0.02)),
    matObsidian,
  );
  rBase.position.set(0, 0.14, -0.45);
  rBase.castShadow = true;
  roasterGroup.add(rBase);

  // Rotating Horizontal Ribbed Brushed-Copper Roaster Drum!
  const roasterDrumGroup = new THREE.Group();
  roasterDrumGroup.position.set(0, 1.32, -0.45);

  const drumBarrelGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.68),
        new THREE.Vector2(0.46, -0.68),
        new THREE.Vector2(0.51, -0.62),
        new THREE.Vector2(0.51, 0.62),
        new THREE.Vector2(0.46, 0.68),
        new THREE.Vector2(0.0, 0.68),
      ],
      24,
    ),
  );
  drumBarrelGeo.rotateX(Math.PI / 2);
  const drumMesh = new THREE.Mesh(drumBarrelGeo, matCopper);
  drumMesh.castShadow = true;
  roasterDrumGroup.add(drumMesh);

  // Radial brushed-brass cooling bands (InstancedMesh -> 1 draw call!)
  const bandGeo = registry.track(new THREE.TorusGeometry(0.515, 0.024, 8, 22));
  const bandInst = new THREE.InstancedMesh(bandGeo, matBrass, 3);
  [-0.42, 0, 0.42].forEach((bz, idx) => {
    dummy.position.set(0, 0, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bandInst.setMatrixAt(idx, dummy.matrix);
  });
  bandInst.instanceMatrix.needsUpdate = true;
  roasterDrumGroup.add(bandInst);

  // Longitudinal brass drum paddles (InstancedMesh -> 1 draw call!)
  const ribGeo = registry.track(new THREE.BoxGeometry(0.03, 0.03, 1.18));
  const ribInst = new THREE.InstancedMesh(ribGeo, matBrass, 6);
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 0.515, Math.sin(ang) * 0.515, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(a, dummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  roasterDrumGroup.add(ribInst);
  roasterGroup.add(roasterDrumGroup);

  // Glowing ember roast-burner sight glass on front faceplate
  const flameEye = new THREE.Mesh(registry.track(new THREE.CircleGeometry(0.14, 16)), roasterFlameMat);
  flameEye.position.set(0, 1.32, 0.25);
  roasterGroup.add(flameEye);

  // Flared Brushed-Brass Green-Bean Hopper atop drum
  const hopperLathe = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.06, 0.0),
        new THREE.Vector2(0.09, 0.14),
        new THREE.Vector2(0.32, 0.52),
        new THREE.Vector2(0.35, 0.58),
      ],
      20,
    ),
  );
  const roasterHopper = new THREE.Mesh(hopperLathe, matBrass);
  roasterHopper.position.set(0, 1.82, -0.15);
  roasterHopper.castShadow = true;
  roasterGroup.add(roasterHopper);

  // Circular Copper Cooling Tray + Rotating 4-Arm Agitator Sweep + Roasted Bean Bed
  const coolingTray = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.62, 0.58, 0.34, 24)),
    matCopper,
  );
  coolingTray.position.set(0, 0.72, 0.88);
  coolingTray.castShadow = true;
  roasterGroup.add(coolingTray);

  const beanBed = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 24)),
    matCoffeeBeans,
  );
  beanBed.position.set(0, 0.87, 0.88);
  roasterGroup.add(beanBed);

  const roasterAgitatorGroup = new THREE.Group();
  roasterAgitatorGroup.position.set(0, 0.94, 0.88);
  const hub = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12)), matBrass);
  roasterAgitatorGroup.add(hub);
  const rakeInst = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(1.04, 0.032, 0.04)),
    matBrass,
    2,
  );
  [0, Math.PI / 2].forEach((ry, idx) => {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rakeInst.setMatrixAt(idx, dummy.matrix);
  });
  rakeInst.instanceMatrix.needsUpdate = true;
  roasterAgitatorGroup.add(rakeInst);
  roasterGroup.add(roasterAgitatorGroup);

  // Vertical Copper & Obsidian Flue Exhaust Stack rising to ceiling + Chaff Cyclone
  const fluePipe = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.11, 0.12, 2.75, 16)), matObsidian);
  fluePipe.position.set(0, 3.02, -0.95);
  roasterGroup.add(fluePipe);

  const cyclone = new THREE.Mesh(
    registry.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.08, 0.0),
          new THREE.Vector2(0.24, 0.65),
          new THREE.Vector2(0.24, 1.35),
          new THREE.Vector2(0.11, 1.55),
        ],
        16,
      ),
    ),
    matCopper,
  );
  cyclone.position.set(0.75, 0.55, -1.22);
  cyclone.castShadow = true;
  roasterGroup.add(cyclone);

  scene.add(roasterGroup);

  // =========================================================================
  // 8. INSTANCED BOTANICAL FIDDLE-LEAF FIGS & SUNLIT SIDEWALK OLIVE TREES
  //    (ZERO sphere-clump lollipop trees!)
  // =========================================================================
  const planterGeo = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.22, 0.0),
        new THREE.Vector2(0.32, 0.42),
        new THREE.Vector2(0.34, 0.52),
        new THREE.Vector2(0.3, 0.54),
      ],
      18,
    ),
  );
  const soilDiskGeo = registry.track(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 16));

  const indoorPlanterCoords: Array<[number, number]> = [
    [-6.95, -4.55],
    [-6.95, 4.75],
    [3.95, -4.55],
    [6.85, 4.75],
  ];
  const sidewalkTreeCoords: Array<[number, number]> = [
    [-11.35, -5.2],
    [-11.35, -1.5],
    [-11.35, 2.2],
    [-11.35, 5.8],
  ];

  // Build curved leaf card geometry (arched 1x2 blade -> crisp botanical curve, lean tri budget)
  const leafCardGeo = registry.track(new THREE.PlaneGeometry(0.36, 0.44, 1, 2));
  const lPos = leafCardGeo.getAttribute('position');
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i);
    const ly = lPos.getY(i);
    const archZ = -0.055 * (ly * ly * 6.0) - Math.abs(lx) * 0.08;
    lPos.setZ(i, archZ);
  }
  leafCardGeo.computeVertexNormals();

  const matFiddleLeaf = registry.track(
    new THREE.MeshStandardMaterial({
      map: fiddleLeafTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.02,
    }),
  );
  const matOliveLeaf = registry.track(
    new THREE.MeshStandardMaterial({
      map: oliveLeafTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );

  // Indoor potted fiddle-leaf figs + exterior sunlit sidewalk olive trees
  // (All trunks, boughs & stems batched into 1 InstancedMesh -> zero draw-call bloat!)
  const planterInst = new THREE.InstancedMesh(planterGeo, matPlanter, indoorPlanterCoords.length);
  const soilInst = new THREE.InstancedMesh(soilDiskGeo, matSoil, indoorPlanterCoords.length);
  planterInst.castShadow = true;
  const branchMatrices: THREE.Matrix4[] = [];
  const indoorLeafMatrices: THREE.Matrix4[] = [];
  const oliveLeafMatrices: THREE.Matrix4[] = [];

  const pushCurveBranches = (curve: THREE.CatmullRomCurve3, segments: number, baseR: number, tipR: number) => {
    for (let seg = 0; seg < segments; seg++) {
      const p0 = curve.getPoint(seg / segments);
      const p1 = curve.getPoint((seg + 1) / segments);
      const r = baseR + (tipR - baseR) * ((seg + 0.5) / segments);
      const mat = new THREE.Matrix4();
      composeBranchSegmentMatrix(p0, p1, r, mat);
      branchMatrices.push(mat);
    }
  };

  indoorPlanterCoords.forEach(([px, pz], pIdx) => {
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(pIdx, dummy.matrix);

    dummy.position.set(px, 0.49, pz);
    dummy.updateMatrix();
    soilInst.setMatrixAt(pIdx, dummy.matrix);

    // 3 curved woody stems per planter
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + pIdx * 0.9;
      const height = 1.45 + (s % 2) * 0.42;
      const tipX = px + Math.cos(ang) * 0.24;
      const tipZ = pz + Math.sin(ang) * 0.24;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, 0.45, pz),
        new THREE.Vector3(px + Math.cos(ang) * 0.08, 0.45 + height * 0.45, pz + Math.sin(ang) * 0.08),
        new THREE.Vector3(tipX, 0.45 + height, tipZ),
      ]);
      pushCurveBranches(curve, 3, 0.025, 0.013);

      // 16 fiddle-leaf cards radiating naturally in phyllotaxis whorls along upper stem
      for (let lf = 0; lf < 16; lf++) {
        const t = 0.42 + (lf / 16) * 0.58;
        const pt = curve.getPoint(t);
        const yaw = lf * 2.39996 + pIdx * 1.3 + s;
        const pitch = 0.45 + (1 - t) * 0.45;
        const sc = 0.68 + ((lf * 13) % 5) * 0.1;
        dummy.position.set(
          pt.x + Math.cos(yaw) * 0.14 * sc,
          pt.y,
          pt.z + Math.sin(yaw) * 0.14 * sc,
        );
        dummy.rotation.set(pitch, yaw, ((lf % 3) - 1) * 0.18);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        indoorLeafMatrices.push(dummy.matrix.clone());
      }
    }
  });
  planterInst.instanceMatrix.needsUpdate = true;
  soilInst.instanceMatrix.needsUpdate = true;
  scene.add(planterInst, soilInst);

  sidewalkTreeCoords.forEach(([tx, tz], tIdx) => {
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, 0, tz),
      new THREE.Vector3(tx + 0.12, 1.35, tz - 0.08),
      new THREE.Vector3(tx - 0.06, 2.75, tz + 0.06),
    ]);
    pushCurveBranches(trunkCurve, 4, 0.12, 0.085);

    for (let b = 0; b < 4; b++) {
      const bAng = (b / 4) * Math.PI * 2 + tIdx * 0.7;
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx, 2.25, tz),
        new THREE.Vector3(tx + Math.cos(bAng) * 0.75, 3.05, tz + Math.sin(bAng) * 0.75),
        new THREE.Vector3(tx + Math.cos(bAng) * 1.45, 3.55 + (b % 2) * 0.45, tz + Math.sin(bAng) * 1.45),
      ]);
      pushCurveBranches(bCurve, 3, 0.055, 0.025);

      for (let lf = 0; lf < 14; lf++) {
        const u = 0.25 + (lf / 14) * 0.75;
        const p = bCurve.getPoint(u);
        const yaw = lf * 2.39996 + b * 1.1 + tIdx;
        const sc = 1.35 + ((lf * 17) % 5) * 0.22;
        dummy.position.set(
          p.x + Math.cos(yaw) * 0.42,
          p.y + ((lf % 3) - 1) * 0.24,
          p.z + Math.sin(yaw) * 0.42,
        );
        dummy.rotation.set(0.35 + (lf % 4) * 0.22, yaw, ((lf % 5) - 2) * 0.2);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        oliveLeafMatrices.push(dummy.matrix.clone());
      }
    }
  });

  const branchUnitGeo = registry.track(new THREE.CylinderGeometry(0.75, 1.0, 1.0, 7));
  const branchInst = new THREE.InstancedMesh(branchUnitGeo, matBark, branchMatrices.length);
  branchInst.castShadow = true;
  branchMatrices.forEach((m, i) => branchInst.setMatrixAt(i, m));
  branchInst.instanceMatrix.needsUpdate = true;
  scene.add(branchInst);

  const fiddleLeafInst = new THREE.InstancedMesh(leafCardGeo, matFiddleLeaf, indoorLeafMatrices.length);
  indoorLeafMatrices.forEach((m, i) => fiddleLeafInst.setMatrixAt(i, m));
  fiddleLeafInst.instanceMatrix.needsUpdate = true;
  scene.add(fiddleLeafInst);

  const oliveLeafInst = new THREE.InstancedMesh(leafCardGeo, matOliveLeaf, oliveLeafMatrices.length);
  oliveLeafInst.castShadow = true;
  oliveLeafMatrices.forEach((m, i) => oliveLeafInst.setMatrixAt(i, m));
  oliveLeafInst.instanceMatrix.needsUpdate = true;
  scene.add(oliveLeafInst);

  // =========================================================================
  // 9. INSTANCED DYNAMIC 12-24 TABLE ROASTERY FURNITURE & COASTER STATUS RINGS
  //    (Batched via InstancedMesh -> <= 20 draw calls for ALL 12+ tables!)
  // =========================================================================
  const MAX_TABLES = 24;
  const sharedGeo = {
    boothTop: registry.track(createBeveledSlabGeo(1.18, 0.055, 0.82, 0.12, 0.012)),
    oakTop: registry.track(createBeveledSlabGeo(1.36, 0.06, 0.96, 0.14, 0.012)),
    tastingTop: registry.track(new THREE.CylinderGeometry(0.56, 0.54, 0.06, 24)),
    pedestal: registry.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.28, 0.0),
          new THREE.Vector2(0.26, 0.035),
          new THREE.Vector2(0.06, 0.08),
          new THREE.Vector2(0.048, 0.72),
        ],
        14,
      ),
    ),
    tallPedestal: registry.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.3, 0.0),
          new THREE.Vector2(0.27, 0.035),
          new THREE.Vector2(0.055, 0.09),
          new THREE.Vector2(0.044, 0.96),
        ],
        14,
      ),
    ),
    banquetteSeat: registry.track(createBeveledSlabGeo(1.28, 0.16, 0.48, 0.08, 0.024)),
    banquetteBack: registry.track(createBeveledSlabGeo(1.28, 0.46, 0.14, 0.06, 0.024)),
    banquettePlinth: registry.track(new THREE.BoxGeometry(1.22, 0.34, 0.44)),
    chairSeat: registry.track(new THREE.CylinderGeometry(0.21, 0.2, 0.045, 14)),
    chairBackArc: registry.track(new THREE.TorusGeometry(0.2, 0.022, 7, 14, Math.PI * 1.15)),
    chairLeg: registry.track(new THREE.CylinderGeometry(0.015, 0.012, 0.44, 5)),
    stoolSeat: registry.track(new THREE.CylinderGeometry(0.185, 0.18, 0.06, 10)),
    stoolLeg: registry.track(new THREE.CylinderGeometry(0.024, 0.03, 0.66, 6)),
    stoolRing: registry.track(new THREE.TorusGeometry(0.145, 0.014, 5, 12)),
    oakLeg: registry.track(new THREE.CylinderGeometry(0.028, 0.02, 0.72, 6)),
    coasterRing: registry.track(new THREE.RingGeometry(0.145, 0.215, 18)),
    selectFloorHalo: registry.track(new THREE.RingGeometry(0.84, 0.93, 28)),
    hitCylinder: registry.track(new THREE.CylinderGeometry(0.92, 0.92, 1.32, 6)),
    cup: registry.track(new THREE.CylinderGeometry(0.052, 0.042, 0.082, 8)),
    matcha: registry.track(new THREE.CylinderGeometry(0.046, 0.04, 0.13, 8)),
    plate: registry.track(new THREE.CylinderGeometry(0.12, 0.1, 0.018, 10)),
  };
  sharedGeo.coasterRing.rotateX(-Math.PI / 2);
  sharedGeo.selectFloorHalo.rotateX(-Math.PI / 2);

  const coasterInstMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    }),
  );
  const hitInvisibleMat = registry.track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    }),
  );
  const selectHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e6a955'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );

  const boothTopInst = new THREE.InstancedMesh(sharedGeo.boothTop, matMarble, MAX_TABLES);
  const boothPedInst = new THREE.InstancedMesh(sharedGeo.pedestal, matBrass, MAX_TABLES);
  const banqPlinthInst = new THREE.InstancedMesh(sharedGeo.banquettePlinth, matWalnut, MAX_TABLES);
  const banqSeatInst = new THREE.InstancedMesh(sharedGeo.banquetteSeat, matLeather, MAX_TABLES);
  const banqBackInst = new THREE.InstancedMesh(sharedGeo.banquetteBack, matLeather, MAX_TABLES);

  const tastingTopInst = new THREE.InstancedMesh(sharedGeo.tastingTop, matWalnut, MAX_TABLES);
  const tastingPedInst = new THREE.InstancedMesh(sharedGeo.tallPedestal, matBrass, MAX_TABLES);
  const stoolSeatInst = new THREE.InstancedMesh(sharedGeo.stoolSeat, matLeather, MAX_TABLES * 2);
  const stoolLegInst = new THREE.InstancedMesh(sharedGeo.stoolLeg, matObsidian, MAX_TABLES * 2);
  const stoolRingInst = new THREE.InstancedMesh(sharedGeo.stoolRing, matBrass, MAX_TABLES * 2);

  const oakTopInst = new THREE.InstancedMesh(sharedGeo.oakTop, matOak, MAX_TABLES);
  const oakLegInst = new THREE.InstancedMesh(sharedGeo.oakLeg, matWalnut, MAX_TABLES * 4);

  const chairSeatInst = new THREE.InstancedMesh(sharedGeo.chairSeat, matLeather, MAX_TABLES * 4);
  const chairBackInst = new THREE.InstancedMesh(sharedGeo.chairBackArc, matWalnut, MAX_TABLES * 4);
  const chairLegInst = new THREE.InstancedMesh(sharedGeo.chairLeg, matObsidian, MAX_TABLES * 16);

  const coasterInst = new THREE.InstancedMesh(sharedGeo.coasterRing, coasterInstMat, MAX_TABLES);
  const cupInst = new THREE.InstancedMesh(sharedGeo.cup, matCeramic, MAX_TABLES);
  const matchaInst = new THREE.InstancedMesh(sharedGeo.matcha, matMatcha, MAX_TABLES);
  const plateInst = new THREE.InstancedMesh(sharedGeo.plate, matCeramic, MAX_TABLES);
  const tablePastryInst = new THREE.InstancedMesh(croissantGeo, matCroissant, MAX_TABLES);
  const tableHitMesh = new THREE.InstancedMesh(sharedGeo.hitCylinder, hitInvisibleMat, MAX_TABLES);

  const shadowCasters = [
    boothTopInst,
    banqSeatInst,
    banqBackInst,
    tastingTopInst,
    oakTopInst,
  ];
  for (const m of shadowCasters) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  const allTableInsts = [
    boothTopInst,
    boothPedInst,
    banqPlinthInst,
    banqSeatInst,
    banqBackInst,
    tastingTopInst,
    tastingPedInst,
    stoolSeatInst,
    stoolLegInst,
    stoolRingInst,
    oakTopInst,
    oakLegInst,
    chairSeatInst,
    chairBackInst,
    chairLegInst,
    coasterInst,
    cupInst,
    matchaInst,
    plateInst,
    tablePastryInst,
    tableHitMesh,
  ];
  for (const m of allTableInsts) {
    m.count = 0;
    m.frustumCulled = false;
    scene.add(m);
  }

  // Single warm brushed-brass selection halo on floor beneath active table
  const selectHalo = new THREE.Mesh(sharedGeo.selectFloorHalo, selectHaloMat);
  selectHalo.position.set(0, 0.014, 0);
  selectHalo.visible = false;
  scene.add(selectHalo);

  // Reusable scratch objects for zero-allocation syncTables updates
  const tParentMat = new THREE.Matrix4();
  const tLocalMat = new THREE.Matrix4();
  const tFinalMat = new THREE.Matrix4();
  const tChairParentMat = new THREE.Matrix4();
  const tDummy = new THREE.Object3D();
  const tChairDummy = new THREE.Object3D();
  const tColor = new THREE.Color();
  const hitInstanceToTableId: string[] = [];

  const putLocal = (
    inst: THREE.InstancedMesh,
    idx: number,
    parentMat: THREE.Matrix4,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sc = 1,
  ): void => {
    tDummy.position.set(lx, ly, lz);
    tDummy.rotation.set(rx, ry, rz);
    tDummy.scale.set(sc, sc, sc);
    tDummy.updateMatrix();
    tLocalMat.copy(tDummy.matrix);
    tFinalMat.multiplyMatrices(parentMat, tLocalMat);
    inst.setMatrixAt(idx, tFinalMat);
  };

  const syncTables = (nodes: readonly RoasteryTableNode[], selectedTableId: string): void => {
    const capped = nodes.slice(0, MAX_TABLES);
    let boothN = 0;
    let tastingN = 0;
    let stoolN = 0;
    let oakN = 0;
    let oakLegN = 0;
    let chairN = 0;
    let chairLegN = 0;
    let propN = 0;
    let coasterN = 0;
    hitInstanceToTableId.length = 0;
    let selectedFound = false;

    for (let i = 0; i < capped.length; i++) {
      const node = capped[i];
      tDummy.position.set(node.position.x, 0, node.position.z);
      tDummy.rotation.set(0, node.rotationY, 0);
      tDummy.scale.set(1, 1, 1);
      tDummy.updateMatrix();
      tParentMat.copy(tDummy.matrix);

      // Invisible hit cylinder for crisp 3D direct raycast picking
      putLocal(tableHitMesh, coasterN, tParentMat, 0, 0.66, 0);
      hitInstanceToTableId.push(node.id);

      let topY = 0.782;
      if (node.archetype === 'window-booth') {
        putLocal(boothTopInst, boothN, tParentMat, 0, 0.72, 0);
        putLocal(boothPedInst, boothN, tParentMat, 0, 0, 0);
        putLocal(banqPlinthInst, boothN, tParentMat, 0, 0.17, -0.66);
        putLocal(banqSeatInst, boothN, tParentMat, 0, 0.34, -0.66);
        putLocal(banqBackInst, boothN, tParentMat, 0, 0.52, -0.84);
        boothN++;

        // Opposite sculpted bentwood chair
        putLocal(chairSeatInst, chairN, tParentMat, 0, 0.45, 0.64);
        putLocal(chairBackInst, chairN, tParentMat, 0, 0.67, 0.64, Math.PI / 2, 0, -Math.PI * 0.08);
        chairN++;
        for (const [lx, lz] of [
          [-0.13, 0.52],
          [0.13, 0.52],
          [-0.13, 0.76],
          [0.13, 0.76],
        ]) {
          putLocal(chairLegInst, chairLegN++, tParentMat, lx, 0.22, lz);
        }
        topY = 0.778;
      } else if (node.archetype === 'tasting-bar') {
        putLocal(tastingTopInst, tastingN, tParentMat, 0, 0.96, 0);
        putLocal(tastingPedInst, tastingN, tParentMat, 0, 0, 0);
        tastingN++;
        for (const sx of [-0.68, 0.68]) {
          putLocal(stoolSeatInst, stoolN, tParentMat, sx, 0.68, 0.08);
          putLocal(stoolLegInst, stoolN, tParentMat, sx, 0.33, 0.08);
          putLocal(stoolRingInst, stoolN, tParentMat, sx, 0.24, 0.08, Math.PI / 2, 0, 0);
          stoolN++;
        }
        topY = 0.992;
      } else {
        putLocal(oakTopInst, oakN, tParentMat, 0, 0.72, 0);
        oakN++;
        for (const [lx, lz] of [
          [-0.54, -0.36],
          [0.54, -0.36],
          [-0.54, 0.36],
          [0.54, 0.36],
        ]) {
          putLocal(oakLegInst, oakLegN++, tParentMat, lx, 0.36, lz);
        }
        const chairSpecs: Array<[number, number, number]> = [
          [-0.36, -0.68, 0],
          [0.36, -0.68, 0],
          [-0.36, 0.68, Math.PI],
          [0.36, 0.68, Math.PI],
        ];
        for (const [cx, cz, crot] of chairSpecs) {
          tChairDummy.position.set(cx, 0, cz);
          tChairDummy.rotation.set(0, crot, 0);
          tChairDummy.scale.set(1, 1, 1);
          tChairDummy.updateMatrix();
          tChairParentMat.multiplyMatrices(tParentMat, tChairDummy.matrix);

          putLocal(chairSeatInst, chairN, tChairParentMat, 0, 0.45, 0);
          putLocal(chairBackInst, chairN, tChairParentMat, 0, 0.66, 0, Math.PI / 2, 0, Math.PI * 0.92);
          chairN++;
          for (const [clx, clz] of [
            [-0.13, -0.13],
            [0.13, -0.13],
            [-0.13, 0.13],
            [0.13, 0.13],
          ]) {
            putLocal(chairLegInst, chairLegN++, tChairParentMat, clx, 0.22, clz);
          }
        }
        topY = 0.782;
      }

      // Precision Coaster-Flush Tabletop Status Ring (per-instance semantic color — ZERO floating white pill soup!)
      putLocal(coasterInst, coasterN, tParentMat, 0, topY + 0.005, 0);
      tColor.set(node.glowColorHex);
      coasterInst.setColorAt(coasterN, tColor);
      coasterN++;

      if (node.id === selectedTableId) {
        selectHalo.position.set(node.position.x, 0.014, node.position.z);
        selectHalo.visible = true;
        selectedFound = true;
      }

      if (node.state !== 'OPEN' || node.activeItemCount > 0) {
        putLocal(cupInst, propN, tParentMat, -0.24, topY + 0.041, 0.08);
        putLocal(matchaInst, propN, tParentMat, 0.22, topY + 0.065, -0.1);
        putLocal(plateInst, propN, tParentMat, 0.18, topY + 0.01, 0.16);
        putLocal(tablePastryInst, propN, tParentMat, 0.18, topY + 0.036, 0.16, Math.PI / 2, 0, 0, 0.75);
        propN++;
      }
    }

    if (!selectedFound) {
      selectHalo.visible = false;
    }

    boothTopInst.count = boothN;
    boothPedInst.count = boothN;
    banqPlinthInst.count = boothN;
    banqSeatInst.count = boothN;
    banqBackInst.count = boothN;
    tastingTopInst.count = tastingN;
    tastingPedInst.count = tastingN;
    stoolSeatInst.count = stoolN;
    stoolLegInst.count = stoolN;
    stoolRingInst.count = stoolN;
    oakTopInst.count = oakN;
    oakLegInst.count = oakLegN;
    chairSeatInst.count = chairN;
    chairBackInst.count = chairN;
    chairLegInst.count = chairLegN;
    coasterInst.count = coasterN;
    tableHitMesh.count = coasterN;
    cupInst.count = propN;
    matchaInst.count = propN;
    plateInst.count = propN;
    tablePastryInst.count = propN;

    for (const m of allTableInsts) {
      m.instanceMatrix.needsUpdate = true;
    }
    if (coasterInst.instanceColor) {
      coasterInst.instanceColor.needsUpdate = true;
    }
  };

  const getTableIdByHitInstance = (instanceId: number): string | null =>
    hitInstanceToTableId[instanceId] ?? null;

  const updateLightingVisuals = (
    atmosphere: DiurnalAtmosphereState,
    utilizationPct: number,
    cutawayActive: boolean,
  ): void => {
    const warmth = Math.max(atmosphere.goldenFactor, atmosphere.nightFactor * 0.95);
    const loadWarmth = Math.min(1, utilizationPct / 100);

    // Ceiling lifts cleanly in Architectural Floorplan Cutaway mode
    ceilingGroup.visible = !cutawayActive;

    // Brass pendants glow warm amber during Golden Hour & Evening Roastery Bar
    pendantBulbMat.emissiveIntensity = 0.85 + warmth * 1.45 + loadWarmth * 0.35;

    // Warm interior espresso-bar fill strengthens as dusk falls or barista load rises
    fillLight.intensity = 0.58 + warmth * 0.78 + loadWarmth * 0.25;
    fillLight.color.set(warmth > 0.45 ? '#ffa95c' : '#ffcf96');

    // Sync sun direction into SectionCutawayGLSL walls
    (cutawayWallMat.uniforms.uSunDirection.value as THREE.Vector3).set(
      atmosphere.sunDirection[0],
      atmosphere.sunDirection[1],
      atmosphere.sunDirection[2],
    );
    (cutawayWallMat.uniforms.uSunColor.value as THREE.Color).set(atmosphere.sunColorHex);
    (cutawayWallMat.uniforms.uAmbientColor.value as THREE.Color).set(atmosphere.ambientSkyHex);

    // Direct sun enters through the Crittall left windows (-X) during morning/golden hour
    const sunElev = Math.max(4.5, Math.abs(atmosphere.sunDirection[1]) * 18);
    sunLight.position.set(-15.5, sunElev, 3.8 + (atmosphere.hours - 12) * 0.45);
    sunLight.color.set(atmosphere.nightFactor > 0.5 ? '#8caee6' : atmosphere.sunColorHex);
    sunLight.intensity =
      atmosphere.nightFactor > 0.5
        ? 0.85
        : Math.max(1.85, atmosphere.sunIntensity * 0.92);

    // Keep interior warm ambient readable even at 20:30 Evening Roastery Bar
    hemiLight.color.set(atmosphere.nightFactor > 0.5 ? '#5b6d96' : '#fff2df');
    hemiLight.groundColor.set(atmosphere.nightFactor > 0.5 ? '#3c291b' : '#634c3b');
    hemiLight.intensity = atmosphere.nightFactor > 0.5 ? 0.72 : 0.96;

    fog.color.set(atmosphere.horizonColorHex);
    fog.density = atmosphere.nightFactor > 0.5 ? 0.0085 : 0.006;
  };

  return {
    skyMat,
    facadeParallaxMat,
    steamMat,
    cutawayWallMat,
    sunLight,
    fillLight,
    hemiLight,
    fog,
    ceilingGroup,
    pendantBulbMat,
    roasterDrumGroup,
    roasterAgitatorGroup,
    roasterFlameMat,
    updateBaristas,
    croissantMesh,
    kdsCanvas,
    kdsTexture,
    kdsMat,
    tableHitMesh,
    getTableIdByHitInstance,
    syncTables,
    updateLightingVisuals,
  };
}
