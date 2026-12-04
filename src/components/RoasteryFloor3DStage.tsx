import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Coffee,
  Croissant,
  Flame,
  Gauge,
  Leaf,
  Minus,
  PackagePlus,
  Plus,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type {
  Currency,
  InventoryItem,
  KdsTicket,
  Language,
  TableSlot,
} from '../types/pos';
import { MENU_MAP } from '../data/menu';
import { formatCompactMoney } from '../engines/pricingEngine';
import {
  createFpsTelemetryMeter,
  getReducedMotionScale,
  shouldRunAnimationLoop,
  WAVE9_STAGE_CONTROL_EVENT,
  type Wave9StageControlDetail,
} from '../engines/wave9Studio';
import {
  advanceTicketArcs,
  BAKERY_PASS_POS,
  buildArcTrailPoints,
  buildRushSurgeBurstPlan,
  type CameraMode,
  checkAtomicItemAvailability,
  computeRoasteryTelemetry,
  createOrderTicketArc,
  DEFAULT_ROASTERY_BARISTAS,
  deriveRoasteryTables,
  ESPRESSO_BAR_PASS_POS,
  ESPRESSO_MACHINE_POS,
  getCameraPreset,
  getLimitedPastryStock,
  getQuickFireMenuItemId,
  LIMITED_PASTRY_INGREDIENT_ID,
  MAX_ROASTERY_BARISTAS,
  MIN_ROASTERY_BARISTAS,
  type OrderTicketArc,
  type QuickFireSkuKey,
  ROASTERY_FLOOR_LAYOUTS,
  type RoasteryTableNode,
  type RoasteryTableState,
  sampleQuadraticBezier3D,
  sampleQuadraticBezierTangent3D,
  sampleSteamWispState,
  TABLE_STATE_COLORS,
  type TicketArcCategory,
} from '../engines/roastery3dEngine';

export interface RoasteryFloor3DStageProps {
  language: Language;
  currency: Currency;
  theme: 'light' | 'dark';
  tables: TableSlot[];
  kdsTickets: KdsTicket[];
  inventory: InventoryItem[];
  selectedTableId: string;
  nowMs: number;
  connectedTabs: number;
  onSelectTable: (tableId: string) => void;
  onFireQuickOrder: (
    tableId: string,
    menuItemId: string
  ) =>
    | { ok: true; httpStatus: 200; orderCode: string }
    | { ok: false; httpStatus: 409; blockingIngredientId: string };
  onTriggerRushBurst: (
    specs: Array<{ tableId: string; menuItemId: string; quantity: number }>
  ) => Array<{ tableId: string; orderCode: string; menuItemId: string }>;
  onBumpNextKds: () => {
    orderCode: string;
    tableId: string;
    nextStatus: 'ready' | 'served';
  } | null;
  onRestockPastry: () => void;
}

interface ArcVisualHandle {
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  tubeGeo: THREE.BufferGeometry;
  tubeMat: THREE.MeshBasicMaterial;
  cardGroup: THREE.Group;
  cardMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshBasicMaterial;
  glowSprite: THREE.Sprite;
  glowMat: THREE.SpriteMaterial;
}

interface TableMeshHandle {
  id: string;
  root: THREE.Group;
  statusRingMat: THREE.MeshBasicMaterial;
  outerPulseRing: THREE.Mesh;
  outerPulseMat: THREE.MeshBasicMaterial;
  selectRing: THREE.Mesh;
  tabletopProps: THREE.Group;
  badgeSprite: THREE.Sprite;
  badgeTexture: THREE.CanvasTexture;
  badgeCanvas: HTMLCanvasElement;
  lastBadgeSig: string;
}

interface ArrivalPulse {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
}

const STEAM_WISP_COUNT = 26;

function createOakFloorTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isDark ? '#3a2b22' : '#d8ba93';
  ctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const y = r * plankH;
    const toneShift = ((r * 37) % 18) - 9;
    const baseR = (isDark ? 64 : 216) + toneShift;
    const baseG = (isDark ? 47 : 184) + Math.round(toneShift * 0.85);
    const baseB = (isDark ? 36 : 144) + Math.round(toneShift * 0.7);
    ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    ctx.fillRect(0, y, 512, plankH - 1.5);

    // Subtle organic grain streaks
    for (let g = 0; g < 14; g++) {
      const gy = y + 3 + ((g * 19 + r * 7) % (plankH - 6));
      ctx.fillStyle = isDark
        ? 'rgba(20, 13, 9, 0.14)'
        : 'rgba(138, 96, 56, 0.09)';
      ctx.fillRect(0, gy, 512, 1.2);
    }

    // Horizontal plank seam
    ctx.fillStyle = isDark ? 'rgba(16, 11, 8, 0.45)' : 'rgba(120, 86, 52, 0.24)';
    ctx.fillRect(0, y + plankH - 1.5, 512, 1.5);

    // Staggered vertical joints
    const jointX = ((r * 173 + 92) % 420) + 46;
    ctx.fillRect(jointX, y, 1.5, plankH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 3.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf6f0';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle Calacatta warm gold-taupe veins
  ctx.lineCap = 'round';
  for (let v = 0; v < 9; v++) {
    ctx.beginPath();
    const startX = (v * 68) % 512;
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(
      startX + 45,
      85,
      startX - 35,
      165,
      (startX + 95) % 512,
      256
    );
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(196, 165, 132, 0.22)' : 'rgba(168, 152, 138, 0.16)';
    ctx.lineWidth = v % 2 === 0 ? 2.6 : 1.4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSteamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 252, 247, 0.92)');
  grad.addColorStop(0.45, 'rgba(252, 245, 236, 0.48)');
  grad.addColorStop(1, 'rgba(255, 252, 247, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowDotTexture(hexColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, hexColor);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#241a15';
  ctx.fillRect(0, 0, 768, 160);

  ctx.strokeStyle = '#c88b5a';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 748, 140);

  ctx.fillStyle = '#f5e7d6';
  ctx.font = '700 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PULSE ROASTERY', 384, 66);

  ctx.fillStyle = '#d49a6a';
  ctx.font = '600 20px monospace';
  ctx.fillText('SPECIALTY ESPRESSO BAR  ·  LIVE KDS TWIN v5.0', 384, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawTableBadgeCanvas(
  canvas: HTMLCanvasElement,
  node: RoasteryTableNode,
  isSelected: boolean
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const radius = 26;
  ctx.beginPath();
  ctx.roundRect(8, 10, w - 16, h - 20, radius);
  ctx.fillStyle = isSelected ? '#231915' : 'rgba(255, 253, 249, 0.98)';
  ctx.fill();

  ctx.lineWidth = isSelected ? 7 : 5;
  ctx.strokeStyle = isSelected
    ? '#C85A32'
    : node.state === 'OPEN'
      ? '#8A796C'
      : node.glowColorHex;
  ctx.stroke();

  // Status indicator dot
  ctx.beginPath();
  ctx.arc(44, h / 2, 13, 0, Math.PI * 2);
  ctx.fillStyle = node.glowColorHex;
  ctx.fill();

  // Table code
  ctx.fillStyle = isSelected ? '#FAF6F0' : '#1D1410';
  ctx.font = '800 36px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(node.code, 70, h / 2 - 12);

  // Live state sub-label
  ctx.fillStyle = isSelected ? '#F3C7A4' : '#3E3028';
  ctx.font = '800 20px sans-serif';
  const shortState =
    node.state === 'OVERLOADED'
      ? 'SURGE!'
      : node.state === 'BREWING'
        ? 'BREWING'
        : node.state === 'READY'
          ? 'READY'
          : node.state === 'SEATED'
            ? 'SEATED'
            : 'OPEN';
  ctx.fillText(shortState, 70, h / 2 + 19);
}

function drawKdsMonitorCanvas(
  canvas: HTMLCanvasElement,
  tickets: readonly KdsTicket[],
  utilPct: number,
  waitSec: number,
  rushActive: boolean,
  flashAmount: number
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#1b1411';
  ctx.fillRect(0, 0, w, h);

  // Header strip
  ctx.fillStyle = rushActive ? '#b91c1c' : '#2d6a4f';
  ctx.fillRect(0, 0, w, 46);

  ctx.fillStyle = '#fffaf3';
  ctx.font = '700 21px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    rushActive ? 'KDS PASS · RUSH +3x' : 'PULSE KDS PASS · LIVE',
    16,
    23
  );

  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(utilPct)}% · ${waitSec}s`, w - 16, 23);

  const active = tickets.filter((t) => t.status !== 'served').slice(0, 3);
  if (active.length === 0) {
    ctx.fillStyle = '#9ee2be';
    ctx.font = '700 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PASS CLEAR · READY', w / 2, h / 2 + 20);
  } else {
    active.forEach((tk, idx) => {
      const y = 58 + idx * 62;
      const tone =
        tk.status === 'ready'
          ? '#2d6a4f'
          : tk.priority === 'rush'
            ? '#c85a32'
            : '#b4690e';
      ctx.fillStyle = '#2a201c';
      ctx.beginPath();
      ctx.roundRect(14, y, w - 28, 52, 8);
      ctx.fill();

      ctx.fillStyle = tone;
      ctx.fillRect(14, y, 8, 52);

      ctx.fillStyle = '#faf6f0';
      ctx.font = '700 20px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${tk.orderCode}  ${tk.tableId}`, 32, y + 20);

      ctx.fillStyle = '#d4c5b8';
      ctx.font = '600 15px sans-serif';
      const firstItem = tk.items[0]?.name.en ?? 'Specialty Order';
      ctx.fillText(
        `${firstItem.slice(0, 26)} (${tk.items.reduce((s, i) => s + i.quantity, 0)}x)`,
        32,
        y + 40
      );

      ctx.fillStyle = tk.status === 'ready' ? '#8fe0b6' : '#f5b59b';
      ctx.font = '700 16px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(tk.status.toUpperCase(), w - 26, y + 28);
    });
  }

  // Arrival/Bump flash border
  if (flashAmount > 0.02) {
    ctx.strokeStyle = `rgba(143, 224, 182, ${Math.min(1, flashAmount)})`;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
  }
}

function tagTableId(obj: THREE.Object3D, tableId: string) {
  obj.userData.tableId = tableId;
  obj.traverse((child) => {
    child.userData.tableId = tableId;
  });
}

function buildTableFurniture(
  layout: (typeof ROASTERY_FLOOR_LAYOUTS)[number],
  materials: {
    oak: THREE.MeshStandardMaterial;
    walnut: THREE.MeshStandardMaterial;
    leather: THREE.MeshStandardMaterial;
    charcoal: THREE.MeshStandardMaterial;
    brass: THREE.MeshStandardMaterial;
    ceramic: THREE.MeshStandardMaterial;
    matcha: THREE.MeshStandardMaterial;
    croissant: THREE.MeshStandardMaterial;
  }
): { root: THREE.Group; tabletopProps: THREE.Group } {
  const root = new THREE.Group();
  root.position.set(layout.position.x, 0, layout.position.z);
  root.rotation.y = layout.rotationY;

  const tabletopProps = new THREE.Group();
  let tableTopY = 0.76;

  if (layout.archetype === 'window-booth') {
    // Sculpted 2-seat sunlit window table + tan leather banquette bench + opposite chair
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.065, 0.86),
      materials.oak
    );
    top.position.set(0, 0.74, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    root.add(top);

    // Brass pedestal column & base
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.72, 16),
      materials.charcoal
    );
    col.position.set(0, 0.36, 0);
    col.castShadow = true;
    root.add(col);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24),
      materials.brass
    );
    base.position.set(0, 0.02, 0);
    root.add(base);

    // Caramel leather window banquette
    const benchSeat = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.14, 0.46),
      materials.leather
    );
    benchSeat.position.set(0, 0.44, -0.68);
    benchSeat.castShadow = true;
    benchSeat.receiveShadow = true;
    root.add(benchSeat);

    const benchBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.46, 0.12),
      materials.leather
    );
    benchBack.position.set(0, 0.74, -0.87);
    benchBack.castShadow = true;
    root.add(benchBack);

    const benchPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.36, 0.42),
      materials.walnut
    );
    benchPlinth.position.set(0, 0.18, -0.68);
    root.add(benchPlinth);

    // Opposite bentwood cafe chair
    const chairSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.21, 0.05, 18),
      materials.oak
    );
    chairSeat.position.set(0, 0.45, 0.66);
    chairSeat.castShadow = true;
    root.add(chairSeat);

    const chairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.34, 0.05),
      materials.walnut
    );
    chairBack.position.set(0, 0.68, 0.84);
    chairBack.castShadow = true;
    root.add(chairBack);

    for (const [lx, lz] of [
      [-0.14, 0.54],
      [0.14, 0.54],
      [-0.14, 0.78],
      [0.14, 0.78],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.015, 0.44, 8),
        materials.charcoal
      );
      leg.position.set(lx, 0.22, lz);
      root.add(leg);
    }
    tableTopY = 0.78;
  } else if (layout.archetype === 'tasting-bar') {
    // Communal Walnut High-Top Tasting Bar Pod + 2 Swivel Stools
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.56, 0.07, 28),
      materials.walnut
    );
    top.position.set(0, 0.98, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    root.add(top);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.96, 16),
      materials.brass
    );
    post.position.set(0, 0.48, 0);
    post.castShadow = true;
    root.add(post);

    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.04, 24),
      materials.charcoal
    );
    foot.position.set(0, 0.02, 0);
    root.add(foot);

    for (const sx of [-0.72, 0.72]) {
      const stoolTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.06, 18),
        materials.leather
      );
      stoolTop.position.set(sx, 0.68, 0.1);
      stoolTop.castShadow = true;
      root.add(stoolTop);

      const stoolLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.032, 0.66, 10),
        materials.charcoal
      );
      stoolLeg.position.set(sx, 0.33, 0.1);
      root.add(stoolLeg);

      const stoolRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.014, 8, 20),
        materials.brass
      );
      stoolRing.rotation.x = Math.PI / 2;
      stoolRing.position.set(sx, 0.24, 0.1);
      root.add(stoolRing);
    }
    tableTopY = 1.02;
  } else {
    // 4-Seat Sculpted Oak Bistro Table + 4 Minimalist Chairs
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.07, 1.06),
      materials.oak
    );
    top.position.set(0, 0.74, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    root.add(top);

    for (const [lx, lz] of [
      [-0.58, -0.42],
      [0.58, -0.42],
      [-0.58, 0.42],
      [0.58, 0.42],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.024, 0.72, 10),
        materials.walnut
      );
      leg.position.set(lx, 0.36, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    const chairSpecs: Array<[number, number, number]> = [
      [-0.36, -0.74, 0],
      [0.36, -0.74, 0],
      [-0.36, 0.74, Math.PI],
      [0.36, 0.74, Math.PI],
    ];
    for (const [cx, cz, rot] of chairSpecs) {
      const cGroup = new THREE.Group();
      cGroup.position.set(cx, 0, cz);
      cGroup.rotation.y = rot;

      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.045, 0.38),
        materials.oak
      );
      seat.position.set(0, 0.45, 0);
      seat.castShadow = true;
      cGroup.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.32, 0.045),
        materials.walnut
      );
      back.position.set(0, 0.65, -0.17);
      back.castShadow = true;
      cGroup.add(back);

      for (const [clx, clz] of [
        [-0.15, -0.15],
        [0.15, -0.15],
        [-0.15, 0.15],
        [0.15, 0.15],
      ]) {
        const cLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.014, 0.44, 8),
          materials.charcoal
        );
        cLeg.position.set(clx, 0.22, clz);
        cGroup.add(cLeg);
      }

      root.add(cGroup);
    }
    tableTopY = 0.78;
  }

  // Tabletop Specialty Cups & Croissant Plate (shown when table has active items)
  tabletopProps.position.set(0, tableTopY, 0);

  const cup1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.048, 0.09, 14),
    materials.ceramic
  );
  cup1.position.set(-0.22, 0.045, 0.06);
  cup1.castShadow = true;
  tabletopProps.add(cup1);

  const matchaGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.045, 0.14, 14),
    materials.matcha
  );
  matchaGlass.position.set(0.16, 0.07, -0.08);
  matchaGlass.castShadow = true;
  tabletopProps.add(matchaGlass);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.11, 0.02, 18),
    materials.ceramic
  );
  plate.position.set(0.18, 0.012, 0.16);
  tabletopProps.add(plate);

  const pastry = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.024, 8, 14, Math.PI * 1.25),
    materials.croissant
  );
  pastry.rotation.x = Math.PI / 2;
  pastry.position.set(0.18, 0.04, 0.16);
  tabletopProps.add(pastry);

  root.add(tabletopProps);

  // Invisible generous raycast target cylinder for effortless table clicks
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96, 0.96, 1.35, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 0.68, 0);
  root.add(hitMesh);

  tagTableId(root, layout.id);
  return { root, tabletopProps };
}

function buildBaristaFigure(
  materials: {
    charcoal: THREE.MeshStandardMaterial;
    apron: THREE.MeshStandardMaterial;
    oak: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const group = new THREE.Group();

  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.17, 0.78, 12),
    materials.charcoal
  );
  legs.position.set(0, 0.39, 0);
  legs.castShadow = true;
  group.add(legs);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.15, 0.56, 14),
    materials.charcoal
  );
  torso.position.set(0, 1.06, 0);
  torso.castShadow = true;
  group.add(torso);

  // Linen specialty barista apron
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.68, 0.08),
    materials.apron
  );
  apron.position.set(0, 0.92, 0.14);
  group.add(apron);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 16, 14),
    materials.oak
  );
  head.position.set(0, 1.5, 0);
  head.castShadow = true;
  group.add(head);

  return group;
}

export function RoasteryFloor3DStage({
  language,
  currency,
  theme,
  tables,
  kdsTickets,
  inventory,
  selectedTableId,
  nowMs,
  connectedTabs,
  onSelectTable,
  onFireQuickOrder,
  onTriggerRushBurst,
  onBumpNextKds,
  onRestockPastry,
}: RoasteryFloor3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [baristaCount, setBaristaCount] = useState<number>(DEFAULT_ROASTERY_BARISTAS);
  const [rushActive, setRushActive] = useState<boolean>(false);
  const [hoveredTableId, setHoveredTableId] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
  const [lastArrivalLabel, setLastArrivalLabel] = useState<string | null>(null);
  const [stockLock409Banner, setStockLock409Banner] = useState<string | null>(null);
  const [isSimPaused, setIsSimPaused] = useState<boolean>(false);
  const languageRef = useRef<Language>(language);
  const isSimPausedRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const fpsDotRef = useRef<HTMLSpanElement | null>(null);
  const syncLoopStateRef = useRef<(() => void) | null>(null);
  const resetOrbitRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    isSimPausedRef.current = isSimPaused;
    syncLoopStateRef.current?.();
  }, [isSimPaused]);

  useEffect(() => {
    const onStudioControl = (event: Event) => {
      const detail = (event as CustomEvent<Wave9StageControlDetail>).detail;
      if (!detail) return;
      if (detail.action === 'toggle-pause') {
        setIsSimPaused((prev) => !prev);
      } else if (detail.action === 'reset-camera') {
        setCameraMode('overview');
        resetOrbitRef.current?.();
      }
    };
    window.addEventListener(WAVE9_STAGE_CONTROL_EVENT, onStudioControl);
    return () => window.removeEventListener(WAVE9_STAGE_CONTROL_EVENT, onStudioControl);
  }, []);

  const pastryStock = useMemo(() => getLimitedPastryStock(inventory), [inventory]);

  const telemetry = useMemo(
    () =>
      computeRoasteryTelemetry({
        baristaCount,
        rushActive,
        kdsTickets,
        tables,
        nowMs,
        phaseSec: Math.floor(nowMs / 1000) % 60,
      }),
    [baristaCount, rushActive, kdsTickets, tables, nowMs]
  );

  const roasteryTables = useMemo(
    () =>
      deriveRoasteryTables(
        tables,
        kdsTickets,
        nowMs,
        rushActive,
        telemetry.baristaUtilizationPercent
      ),
    [tables, kdsTickets, nowMs, rushActive, telemetry.baristaUtilizationPercent]
  );

  const selectedNode = useMemo(
    () => roasteryTables.find((t) => t.id === selectedTableId) ?? roasteryTables[0],
    [roasteryTables, selectedTableId]
  );

  // Refs synced into the 60fps Three.js loop without restarting the WebGL context
  const liveStateRef = useRef({
    cameraMode,
    baristaCount,
    rushActive,
    selectedTableId,
    roasteryTables,
    telemetry,
    kdsTickets,
    pastryRemaining: pastryStock.remaining,
    theme,
    onSelectTable,
  });
  liveStateRef.current = {
    cameraMode,
    baristaCount,
    rushActive,
    selectedTableId,
    roasteryTables,
    telemetry,
    kdsTickets,
    pastryRemaining: pastryStock.remaining,
    theme,
    onSelectTable,
  };

  // Mutable flight & flash queues accessed directly by the 60fps loop
  const pendingArcsRef = useRef<OrderTicketArc[]>([]);
  const kdsFlashRef = useRef<number>(0);
  const arcSeqRef = useRef<number>(1);
  const simTimeRef = useRef<number>(0);

  // Clear 409 lock banner once pastry is restocked
  useEffect(() => {
    if (!pastryStock.isLocked409 && stockLock409Banner) {
      setStockLock409Banner(null);
    }
  }, [pastryStock.isLocked409, stockLock409Banner]);

  const enqueueFlyingArc = useCallback(
    (params: {
      tableId: string;
      orderCode: string;
      sku: string;
      itemLabel: string;
      category: TicketArcCategory;
      durationSec?: number;
      arcLiftOffset?: number;
    }) => {
      arcSeqRef.current += 1;
      const arc = createOrderTicketArc({
        id: `arc-${arcSeqRef.current}`,
        orderCode: params.orderCode,
        tableId: params.tableId,
        sku: params.sku,
        itemLabel: params.itemLabel,
        category: params.category,
        createdAtSec: simTimeRef.current,
        durationSec: params.durationSec,
        arcLiftOffset: params.arcLiftOffset,
      });
      pendingArcsRef.current.push(arc);
    },
    []
  );

  const handleQuickFire = useCallback(
    (key: QuickFireSkuKey) => {
      const targetTable = selectedNode.id;
      const menuItemId = getQuickFireMenuItemId(key);
      const stockCheck = checkAtomicItemAvailability(inventory, menuItemId, 1, MENU_MAP);

      if (!stockCheck.allowed) {
        setStockLock409Banner(
          language === 'vi'
            ? `HTTP 409 OUT OF STOCK · ${stockCheck.blockingIngredientNameVi ?? 'Croissant'} đã hết (0 còn lại)`
            : `HTTP 409 OUT OF STOCK · ${stockCheck.blockingIngredientNameEn ?? 'Croissant'} depleted (0 left)`
        );
        onFireQuickOrder(targetTable, menuItemId);
        return;
      }

      const result = onFireQuickOrder(targetTable, menuItemId);
      if (!result.ok) {
        setStockLock409Banner(
          language === 'vi'
            ? 'HTTP 409 OUT OF STOCK · Khóa tồn kho nguyên tử đang kích hoạt'
            : 'HTTP 409 OUT OF STOCK · Atomic inventory lock triggered'
        );
        return;
      }

      const item = MENU_MAP[menuItemId];
      enqueueFlyingArc({
        tableId: targetTable,
        orderCode: result.orderCode,
        sku: item.sku,
        itemLabel: item.name[language],
        category: key,
        durationSec: 1.55,
      });
      setLastArrivalLabel(`${targetTable} -> ${result.orderCode} (${item.sku})`);
    },
    [selectedNode.id, inventory, language, onFireQuickOrder, enqueueFlyingArc]
  );

  const handleRushSurgeToggle = useCallback(() => {
    if (rushActive) {
      setRushActive(false);
      return;
    }

    setRushActive(true);
    const plan = buildRushSurgeBurstPlan(inventory, MENU_MAP);
    const created = onTriggerRushBurst(
      plan.map((p) => ({
        tableId: p.tableId,
        menuItemId: p.menuItemId,
        quantity: p.quantity,
      }))
    );

    created.forEach((entry, idx) => {
      const spec = plan[idx];
      const item = MENU_MAP[entry.menuItemId];
      enqueueFlyingArc({
        tableId: entry.tableId,
        orderCode: entry.orderCode,
        sku: item?.sku ?? 'CF-01',
        itemLabel: item?.name[language] ?? 'Rush Espresso',
        category: spec?.quickKey ?? 'coldbrew',
        durationSec: 2.15 + (idx % 4) * 0.28,
        arcLiftOffset: (idx % 3) * 0.32,
      });
    });

    setLastArrivalLabel(
      language === 'vi'
        ? `RUSH +3x · ${created.length} đường bay tới Bar KDS`
        : `RUSH +3x · ${created.length} arcs launched to KDS`
    );
  }, [rushActive, inventory, language, onTriggerRushBurst, enqueueFlyingArc]);

  const handleBumpKds = useCallback(() => {
    const res = onBumpNextKds();
    if (!res) return;
    kdsFlashRef.current = 1.0;
    setLastArrivalLabel(`BUMPED ${res.orderCode} -> ${res.nextStatus.toUpperCase()}`);
  }, [onBumpNextKds]);

  // Core 60fps Three.js Sunlit Roastery WebGL Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 480);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isDarkInit = liveStateRef.current.theme === 'dark';
    scene.background = new THREE.Color(isDarkInit ? '#1d1512' : '#f4ece2');
    scene.fog = new THREE.Fog(isDarkInit ? '#1d1512' : '#f4ece2', 20, 36);

    const initPreset = getCameraPreset(liveStateRef.current.cameraMode);
    const camera = new THREE.PerspectiveCamera(
      initPreset.fov,
      (container.clientWidth || 960) / (container.clientHeight || 480),
      0.1,
      60
    );
    camera.position.set(
      initPreset.position.x,
      initPreset.position.y,
      initPreset.position.z
    );
    const currentLookTarget = new THREE.Vector3(
      initPreset.target.x,
      initPreset.target.y,
      initPreset.target.z
    );
    camera.lookAt(currentLookTarget);

    // =====================================================================
    // SUNLIT DAYLIGHT ROASTERY LIGHTING RIG
    // =====================================================================
    const hemiLight = new THREE.HemisphereLight('#fff9f0', '#cbb193', 1.25);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2dc', 2.05);
    sunLight.position.set(-10.5, 11.5, 5.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 30;
    sunLight.shadow.camera.left = -9.5;
    sunLight.shadow.camera.right = 9.5;
    sunLight.shadow.camera.top = 9;
    sunLight.shadow.camera.bottom = -9;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const bounceLight = new THREE.DirectionalLight('#f8e4cb', 0.65);
    bounceLight.position.set(8, 6, 7);
    scene.add(bounceLight);

    // Warm copper pendant pool lights over the espresso bar
    const barLightLeft = new THREE.PointLight('#ffd8ad', 2.4, 7.5, 1.5);
    barLightLeft.position.set(-1.9, 2.7, -3.0);
    scene.add(barLightLeft);

    const barLightCenter = new THREE.PointLight('#ffdfb8', 2.8, 8.0, 1.4);
    barLightCenter.position.set(0.0, 2.75, -3.0);
    scene.add(barLightCenter);

    const barLightRight = new THREE.PointLight('#ffd8ad', 2.4, 7.5, 1.5);
    barLightRight.position.set(1.9, 2.7, -3.0);
    scene.add(barLightRight);

    // =====================================================================
    // SHARED PBR MATERIALS & PROCEDURAL TEXTURES
    // =====================================================================
    const oakFloorTex = createOakFloorTexture(isDarkInit);
    const marbleTex = createMarbleTexture();
    const steamTex = createSteamTexture();
    const wallSignTex = createWallSignTexture();

    const disposableTextures: THREE.Texture[] = [
      oakFloorTex,
      marbleTex,
      steamTex,
      wallSignTex,
    ];

    const floorMat = new THREE.MeshStandardMaterial({
      map: oakFloorTex,
      roughness: 0.58,
      metalness: 0.04,
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? '#2b221e' : '#f1e7db',
      roughness: 0.88,
      metalness: 0.02,
    });
    const oakMat = new THREE.MeshStandardMaterial({
      color: '#c69a6b',
      roughness: 0.52,
      metalness: 0.04,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: '#5c3b28',
      roughness: 0.44,
      metalness: 0.06,
    });
    const walnutDarkMat = new THREE.MeshStandardMaterial({
      color: '#432a1c',
      roughness: 0.48,
      metalness: 0.05,
    });
    const marbleMat = new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.22,
      metalness: 0.06,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#cd7844',
      roughness: 0.2,
      metalness: 0.88,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d4a65a',
      roughness: 0.26,
      metalness: 0.84,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      roughness: 0.16,
      metalness: 0.92,
    });
    const charcoalMat = new THREE.MeshStandardMaterial({
      color: '#251c18',
      roughness: 0.55,
      metalness: 0.22,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#b66b41',
      roughness: 0.56,
      metalness: 0.05,
    });
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: '#fbf7f1',
      roughness: 0.28,
      metalness: 0.04,
    });
    const matchaMat = new THREE.MeshStandardMaterial({
      color: '#3f845e',
      roughness: 0.22,
      metalness: 0.05,
    });
    const croissantMat = new THREE.MeshStandardMaterial({
      color: '#d88b3a',
      roughness: 0.48,
      metalness: 0.05,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#c85a32',
      roughness: 0.72,
      metalness: 0.04,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#2f6f4e',
      roughness: 0.76,
      metalness: 0.02,
    });
    const foliageLightMat = new THREE.MeshStandardMaterial({
      color: '#478b67',
      roughness: 0.74,
      metalness: 0.02,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.26,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      color: '#ebe0d2',
      roughness: 0.8,
      metalness: 0.02,
    });
    const sunWindowMat = new THREE.MeshBasicMaterial({
      color: isDarkInit ? '#3d3028' : '#fff9ee',
    });

    // =====================================================================
    // ARCHITECTURAL SUNLIT ROASTERY FLOOR, WALLS & FLOOR-TO-CEILING WINDOWS
    // =====================================================================
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 12.6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle oak perimeter rug under the central oak hall
    const hallRug = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 5.8),
      new THREE.MeshStandardMaterial({
        color: isDarkInit ? '#2b211c' : '#e8dccb',
        roughness: 0.92,
      })
    );
    hallRug.rotation.x = -Math.PI / 2;
    hallRug.position.set(0.05, 0.006, 1.2);
    hallRug.receiveShadow = true;
    scene.add(hallRug);

    // Rear Feature Plaster Wall
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(16.6, 5.2, 0.28),
      plasterMat
    );
    backWall.position.set(0, 2.6, -5.55);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Back wall fluted walnut feature niche & roastery brass sign
    const backNiche = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 3.2, 0.14),
      walnutDarkMat
    );
    backNiche.position.set(0, 2.1, -5.36);
    scene.add(backNiche);

    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.88),
      new THREE.MeshBasicMaterial({ map: wallSignTex })
    );
    signBoard.position.set(0, 3.1, -5.27);
    scene.add(signBoard);

    // Back bar oak display shelves with ceramic canisters & roast bags
    for (const sy of [1.55, 2.25]) {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.06, 0.34),
        oakMat
      );
      shelf.position.set(0, sy, -5.18);
      shelf.castShadow = true;
      scene.add(shelf);

      for (let c = -2.4; c <= 2.4; c += 0.72) {
        const isBag = Math.abs(Math.round(c * 10)) % 2 === 0;
        const prop = new THREE.Mesh(
          isBag
            ? new THREE.BoxGeometry(0.22, 0.32, 0.14)
            : new THREE.CylinderGeometry(0.08, 0.08, 0.24, 14),
          isBag ? terracottaMat : ceramicMat
        );
        prop.position.set(c, sy + (isBag ? 0.19 : 0.15), -5.16);
        scene.add(prop);
      }
    }

    // Left Sunlit Window Wall (Floor-to-ceiling black-steel industrial cafe glass!)
    const leftWallX = -7.6;
    const leftHeader = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.75, 11.4),
      plasterMat
    );
    leftHeader.position.set(leftWallX, 4.82, 0.0);
    scene.add(leftHeader);

    const leftSill = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.42, 11.4),
      plasterMat
    );
    leftSill.position.set(leftWallX, 0.21, 0.0);
    scene.add(leftSill);

    const windowPane = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 4.1),
      sunWindowMat
    );
    windowPane.rotation.y = Math.PI / 2;
    windowPane.position.set(leftWallX + 0.02, 2.46, 0.0);
    scene.add(windowPane);

    // Black steel architectural window mullions casting warm shadow bars
    for (const mz of [-4.6, -2.1, 0.4, 2.9, 5.2]) {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 4.2, 0.09),
        charcoalMat
      );
      mullion.position.set(leftWallX + 0.08, 2.46, mz);
      mullion.castShadow = true;
      scene.add(mullion);
    }
    for (const my of [1.8, 3.25]) {
      const transom = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.07, 10.6),
        charcoalMat
      );
      transom.position.set(leftWallX + 0.08, my, 0.0);
      transom.castShadow = true;
      scene.add(transom);
    }

    // Diagonal Volumetric Golden Morning Sunbeams streaming through the windows
    const sunBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffebd0',
      transparent: true,
      opacity: isDarkInit ? 0.02 : 0.095,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const bz of [-1.2, 1.4, 3.7]) {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 6.2),
        sunBeamMat
      );
      beam.position.set(-4.7, 2.25, bz);
      beam.rotation.set(0.08, Math.PI / 5.4, -0.52);
      scene.add(beam);
    }

    // Warm sunlit patches projected onto the oak hardwood floor
    const sunPatchMat = new THREE.MeshBasicMaterial({
      color: '#fff6e5',
      transparent: true,
      opacity: isDarkInit ? 0.02 : 0.24,
      depthWrite: false,
    });
    for (const pz of [-1.0, 1.6, 3.8]) {
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 1.9),
        sunPatchMat
      );
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(-4.3, 0.012, pz);
      scene.add(patch);
    }

    // Right Atrium Cutaway Half-Wall (keeps terrace & T07/T08 completely unobstructed in Overview!)
    const rightKneeWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.88, 11.4),
      plasterMat
    );
    rightKneeWall.position.set(7.6, 0.44, 0.0);
    rightKneeWall.receiveShadow = true;
    scene.add(rightKneeWall);

    const rightOakCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 11.45),
      oakMat
    );
    rightOakCap.position.set(7.6, 0.91, 0.0);
    scene.add(rightOakCap);

    // Slim rear corner column connecting back wall cleanly
    const rightBackPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 5.2, 0.34),
      plasterMat
    );
    rightBackPillar.position.set(7.55, 2.6, -5.42);
    scene.add(rightBackPillar);

    // Botanical Indoor Olive / Ficus Trees in Terracotta Planters
    const planterCoords: Array<[number, number]> = [
      [-6.3, -4.1],
      [6.35, -4.1],
      [6.4, 4.25],
    ];
    for (const [px, pz] of planterCoords) {
      const plant = new THREE.Group();
      plant.position.set(px, 0, pz);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.28, 0.62, 18),
        terracottaMat
      );
      pot.position.y = 0.31;
      pot.castShadow = true;
      pot.receiveShadow = true;
      plant.add(pot);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.065, 1.35, 10),
        walnutMat
      );
      trunk.position.y = 1.15;
      trunk.castShadow = true;
      plant.add(trunk);

      const canopySpecs: Array<[number, number, number, number, boolean]> = [
        [0, 1.98, 0, 0.56, false],
        [-0.32, 1.72, 0.22, 0.38, true],
        [0.34, 1.78, -0.18, 0.42, true],
        [0.12, 2.36, 0.14, 0.36, false],
      ];
      for (const [cx, cy, cz, cr, isLight] of canopySpecs) {
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(cr, 1),
          isLight ? foliageLightMat : foliageMat
        );
        leaf.position.set(cx, cy, cz);
        leaf.castShadow = true;
        plant.add(leaf);
      }
      scene.add(plant);
    }

    // =====================================================================
    // CENTRAL HERO: WALNUT & MARBLE ESPRESSO BAR + COPPER 3-GROUP MACHINE
    // =====================================================================
    const barGroup = new THREE.Group();
    scene.add(barGroup);

    const barBody = new THREE.Mesh(
      new THREE.BoxGeometry(6.9, 1.0, 1.48),
      walnutMat
    );
    barBody.position.set(0, 0.52, -3.15);
    barBody.castShadow = true;
    barBody.receiveShadow = true;
    barGroup.add(barBody);

    // Fluted American Walnut vertical fascia slats along front of bar
    for (let i = -13; i <= 13; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.94, 0.06),
        i % 2 === 0 ? walnutDarkMat : walnutMat
      );
      slat.position.set(i * 0.25, 0.52, -2.39);
      barGroup.add(slat);
    }

    // Recessed brushed brass toe-kick plinth
    const barPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.08, 1.44),
      brassMat
    );
    barPlinth.position.set(0, 0.04, -3.15);
    barGroup.add(barPlinth);

    // Veined Calacatta Marble Countertop Slab
    const marbleSlab = new THREE.Mesh(
      new THREE.BoxGeometry(7.16, 0.085, 1.66),
      marbleMat
    );
    marbleSlab.position.set(0, 1.06, -3.14);
    marbleSlab.castShadow = true;
    marbleSlab.receiveShadow = true;
    barGroup.add(marbleSlab);

    // Three Suspended Copper Pendant Cone Lamps above the Espresso Bar
    for (const lx of [-2.05, 0.0, 2.05]) {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8),
        charcoalMat
      );
      cord.position.set(lx, 4.35, -3.1);
      barGroup.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.32, 24, 1, true),
        copperMat
      );
      shade.position.set(lx, 3.55, -3.1);
      shade.castShadow = true;
      barGroup.add(shade);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#fff2cc' })
      );
      bulb.position.set(lx, 3.42, -3.1);
      barGroup.add(bulb);
    }

    // Gleaming Copper 3-Group Specialty Espresso Machine (Hero Centerpiece!)
    const machineGroup = new THREE.Group();
    machineGroup.position.set(ESPRESSO_MACHINE_POS.x, 1.1, ESPRESSO_MACHINE_POS.z);
    machineGroup.scale.setScalar(1.16);
    barGroup.add(machineGroup);

    const machineBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.09, 0.72),
      chromeMat
    );
    machineBase.position.set(0, 0.045, 0);
    machineBase.castShadow = true;
    machineGroup.add(machineBase);

    // Sculpted Copper Main Housing + Gleaming Copper Boiler Arch Dome
    const copperBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.44, 0.64),
      copperMat
    );
    copperBody.position.set(0, 0.31, 0.02);
    copperBody.castShadow = true;
    machineGroup.add(copperBody);

    const copperArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.62, 20, 1, false, 0, Math.PI),
      copperMat
    );
    copperArch.rotation.z = Math.PI / 2;
    copperArch.position.set(0, 0.52, 0.04);
    machineGroup.add(copperArch);

    // Espresso Charcoal Cheek Plates
    for (const sx of [-0.84, 0.84]) {
      const cheek = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.46, 0.68),
        charcoalMat
      );
      cheek.position.set(sx, 0.31, 0.02);
      machineGroup.add(cheek);
    }

    // Gleaming Brass Cup-Warmer Guard Rail & Porcelain Espresso Cups on top
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(1.64, 0.03, 0.03),
      brassMat
    );
    rail.position.set(0, 0.58, 0.3);
    machineGroup.add(rail);

    for (let cx = -0.62; cx <= 0.62; cx += 0.25) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.048, 0.09, 12),
        ceramicMat
      );
      cup.position.set(cx, 0.57, 0.04);
      machineGroup.add(cup);
    }

    // 3 Espresso Group Heads + Locked Portafilter Handles (visible on barista side -Z AND crowned on top)
    for (const gx of [-0.46, 0, 0.46]) {
      const groupHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.085, 0.16, 16),
        chromeMat
      );
      groupHead.position.set(gx, 0.36, -0.34);
      machineGroup.add(groupHead);

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.028, 0.24, 10),
        walnutDarkMat
      );
      handle.rotation.x = Math.PI / 2;
      handle.position.set(gx, 0.25, -0.46);
      machineGroup.add(handle);

      // Warm amber shot LED strip per group head
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.022, 0.02),
        new THREE.MeshBasicMaterial({ color: '#ffae5c' })
      );
      led.position.set(gx, 0.48, -0.32);
      machineGroup.add(led);
    }

    // Dual 9-Bar Rotary Pressure Gauges facing the Barista POV
    for (const dgx of [-0.66, 0.66]) {
      const gauge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.03, 16),
        ceramicMat
      );
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(dgx, 0.44, -0.31);
      machineGroup.add(gauge);
    }

    // Brass Accent Strip across the Guest-Facing Copper Rear Shell (+Z)
    const frontEmblem = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.12, 0.03),
      brassMat
    );
    frontEmblem.position.set(0, 0.32, 0.35);
    machineGroup.add(frontEmblem);

    // Commercial Burr Grinder beside the Espresso Machine
    const grinderBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.38, 16),
      charcoalMat
    );
    grinderBase.position.set(-1.18, 1.29, -3.22);
    grinderBase.castShadow = true;
    barGroup.add(grinderBase);

    const hopper = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.28, 16),
      glassMat
    );
    hopper.rotation.x = Math.PI;
    hopper.position.set(-1.18, 1.62, -3.22);
    barGroup.add(hopper);

    // Brass Pour-Over Rack (Right of Espresso Machine)
    const pourRack = new THREE.Group();
    pourRack.position.set(1.12, 1.1, -3.16);
    barGroup.add(pourRack);

    const rackTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.035, 0.18),
      brassMat
    );
    rackTop.position.set(0, 0.34, 0);
    pourRack.add(rackTop);

    for (const px of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.34, 10),
        brassMat
      );
      leg.position.set(px, 0.17, 0);
      pourRack.add(leg);
    }

    for (const dx of [-0.26, 0, 0.26]) {
      const dripper = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.11, 14),
        ceramicMat
      );
      dripper.rotation.x = Math.PI;
      dripper.position.set(dx, 0.39, 0);
      pourRack.add(dripper);

      const carafe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.075, 0.16, 14),
        new THREE.MeshStandardMaterial({
          color: '#8f4719',
          roughness: 0.18,
          metalness: 0.1,
          transparent: true,
          opacity: 0.85,
        })
      );
      carafe.position.set(dx, 0.08, 0);
      pourRack.add(carafe);
    }

    // Curved Glass Bakery Display Case (Left Counter) + Live Depleting Croissants!
    const bakeryGroup = new THREE.Group();
    bakeryGroup.position.set(BAKERY_PASS_POS.x, 1.1, BAKERY_PASS_POS.z);
    barGroup.add(bakeryGroup);

    const bakeryBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.08, 0.66),
      walnutMat
    );
    bakeryBase.position.set(0, 0.04, 0);
    bakeryGroup.add(bakeryBase);

    const bakeryTray = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.03, 0.56),
      oakMat
    );
    bakeryTray.position.set(0, 0.1, 0);
    bakeryGroup.add(bakeryTray);

    const bakeryHood = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.44, 0.62),
      glassMat
    );
    bakeryHood.position.set(0, 0.3, 0);
    bakeryGroup.add(bakeryHood);

    // 409 Out-of-Stock LED warning rail on the pastry case
    const pastryLockLedMat = new THREE.MeshBasicMaterial({
      color: '#2d6a4f',
    });
    const pastryLockLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.03, 0.04),
      pastryLockLedMat
    );
    pastryLockLed.position.set(0, 0.06, 0.34);
    bakeryGroup.add(pastryLockLed);

    // 9 individual golden croissants inside the case synced to live stock!
    const croissantMeshes: THREE.Mesh[] = [];
    for (let idx = 0; idx < 9; idx++) {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cr = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.028, 8, 14, Math.PI * 1.25),
        croissantMat
      );
      cr.rotation.x = Math.PI / 2;
      cr.rotation.z = (idx * 0.45) % Math.PI;
      cr.position.set((col - 1) * 0.34, 0.155, (row - 1) * 0.16);
      cr.castShadow = true;
      bakeryGroup.add(cr);
      croissantMeshes.push(cr);
    }

    // Live KDS Pass Monitor on Articulated Arm (Right side of Espresso Bar)
    const kdsMonitorGroup = new THREE.Group();
    kdsMonitorGroup.position.set(ESPRESSO_BAR_PASS_POS.x + 0.42, 1.1, -3.05);
    barGroup.add(kdsMonitorGroup);

    const kdsStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 0.42, 12),
      charcoalMat
    );
    kdsStand.position.set(0, 0.21, 0);
    kdsMonitorGroup.add(kdsStand);

    const kdsCanvas = document.createElement('canvas');
    kdsCanvas.width = 512;
    kdsCanvas.height = 256;
    const kdsTexture = new THREE.CanvasTexture(kdsCanvas);
    kdsTexture.colorSpace = THREE.SRGBColorSpace;
    disposableTextures.push(kdsTexture);

    const kdsBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.5, 0.05),
      charcoalMat
    );
    kdsBezel.position.set(0, 0.56, 0);
    kdsBezel.rotation.y = -0.32;
    kdsBezel.castShadow = true;
    kdsMonitorGroup.add(kdsBezel);

    // Front & Back crisp live KDS screens (readable in Overview AND Barista POV!)
    const kdsScreenMat = new THREE.MeshBasicMaterial({ map: kdsTexture });
    const kdsScreenFront = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.44),
      kdsScreenMat
    );
    kdsScreenFront.position.set(0, 0, 0.028);
    kdsBezel.add(kdsScreenFront);

    const kdsScreenBack = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.44),
      kdsScreenMat
    );
    kdsScreenBack.position.set(0, 0, -0.028);
    kdsScreenBack.rotation.y = Math.PI;
    kdsBezel.add(kdsScreenBack);

    // =====================================================================
    // DYNAMIC BARISTA AVATARS BEHIND THE ESPRESSO BAR (1..5 live scaling)
    // =====================================================================
    const baristaSlots: Array<{ x: number; z: number; phase: number }> = [
      { x: 0.2, z: -4.25, phase: 0.0 },
      { x: -1.15, z: -4.2, phase: 1.4 },
      { x: 1.55, z: -4.22, phase: 2.6 },
      { x: -2.25, z: -4.18, phase: 3.9 },
      { x: 2.55, z: -4.18, phase: 5.1 },
    ];
    const baristaFigures: THREE.Group[] = baristaSlots.map((slot) => {
      const fig = buildBaristaFigure({
        charcoal: charcoalMat,
        apron: apronMat,
        oak: oakMat,
      });
      fig.position.set(slot.x, 0, slot.z);
      scene.add(fig);
      return fig;
    });

    // =====================================================================
    // ANIMATED 3D ESPRESSO STEAM WISPS (26 rising sprites from 3 group heads)
    // =====================================================================
    const steamSprites: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial }> = [];
    for (let i = 0; i < STEAM_WISP_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      scene.add(sprite);
      steamSprites.push({ sprite, mat });
    }

    // =====================================================================
    // 8 CLICKABLE 3D TABLES (T01-T08) WITH GLOWING STATUS RINGS & BADGES
    // =====================================================================
    const tableHandles: TableMeshHandle[] = ROASTERY_FLOOR_LAYOUTS.map((layout) => {
      const { root, tabletopProps } = buildTableFurniture(layout, {
        oak: oakMat,
        walnut: walnutMat,
        leather: leatherMat,
        charcoal: charcoalMat,
        brass: brassMat,
        ceramic: ceramicMat,
        matcha: matchaMat,
        croissant: croissantMat,
      });

      const statusRingMat = new THREE.MeshBasicMaterial({
        color: TABLE_STATE_COLORS.OPEN,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const statusRing = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.06, 40),
        statusRingMat
      );
      statusRing.rotation.x = -Math.PI / 2;
      statusRing.position.y = 0.022;
      root.add(statusRing);

      // Pulsing outer alert halo (bright during BREWING / OVERLOADED rush!)
      const outerPulseMat = new THREE.MeshBasicMaterial({
        color: TABLE_STATE_COLORS.OVERLOADED,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerPulseRing = new THREE.Mesh(
        new THREE.RingGeometry(1.08, 1.24, 40),
        outerPulseMat
      );
      outerPulseRing.rotation.x = -Math.PI / 2;
      outerPulseRing.position.y = 0.018;
      root.add(outerPulseRing);

      // Crisp Terracotta Selection Reticle
      const selectRing = new THREE.Mesh(
        new THREE.RingGeometry(1.16, 1.28, 44),
        new THREE.MeshBasicMaterial({
          color: '#C85A32',
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
        })
      );
      selectRing.rotation.x = -Math.PI / 2;
      selectRing.position.y = 0.028;
      selectRing.visible = layout.id === liveStateRef.current.selectedTableId;
      root.add(selectRing);

      // Crisp Floating HiDPI Code Badge Sprite
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 256;
      badgeCanvas.height = 104;
      const badgeTexture = new THREE.CanvasTexture(badgeCanvas);
      badgeTexture.colorSpace = THREE.SRGBColorSpace;
      disposableTextures.push(badgeTexture);

      const badgeSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: badgeTexture,
          transparent: true,
          depthTest: false,
        })
      );
      badgeSprite.position.set(
        0,
        layout.archetype === 'tasting-bar' ? 1.66 : 1.5,
        0
      );
      badgeSprite.scale.set(0.96, 0.4, 1);
      badgeSprite.renderOrder = 10;
      root.add(badgeSprite);

      tagTableId(root, layout.id);
      scene.add(root);

      return {
        id: layout.id,
        root,
        statusRingMat,
        outerPulseRing,
        outerPulseMat,
        selectRing,
        tabletopProps,
        badgeSprite,
        badgeTexture,
        badgeCanvas,
        lastBadgeSig: '',
      };
    });

    // =====================================================================
    // FLYING ORDER TICKET ARCS & PASS ARRIVAL SHOCKWAVE RINGS
    // =====================================================================
    let activeArcs: OrderTicketArc[] = [];
    const arcVisuals = new Map<string, ArcVisualHandle>();
    const arrivalPulses: ArrivalPulse[] = [];
    const glowTexturesByColor = new Map<string, THREE.CanvasTexture>();

    const getGlowTexture = (hex: string) => {
      let tex = glowTexturesByColor.get(hex);
      if (!tex) {
        tex = createGlowDotTexture(hex);
        glowTexturesByColor.set(hex, tex);
        disposableTextures.push(tex);
      }
      return tex;
    };

    const spawnArcVisual = (arc: OrderTicketArc) => {
      const pts = buildArcTrailPoints(arc, 24).map(
        (p) => new THREE.Vector3(p.x, p.y, p.z)
      );
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.032, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: arc.colorHex,
        transparent: true,
        opacity: 0.72,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);

      // Flying 3D Cream Paper Order Ticket Card with Category Color Header
      const cardGroup = new THREE.Group();
      const cardMat = new THREE.MeshStandardMaterial({
        color: '#fffdf7',
        emissive: arc.colorHex,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      });
      const cardBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.032, 0.34),
        cardMat
      );
      cardGroup.add(cardBody);

      const stripeMat = new THREE.MeshBasicMaterial({ color: arc.colorHex });
      const cardStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.27, 0.038, 0.085),
        stripeMat
      );
      cardStripe.position.set(0, 0.003, -0.115);
      cardGroup.add(cardStripe);

      const glowMat = new THREE.SpriteMaterial({
        map: getGlowTexture(arc.colorHex),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.scale.set(0.52, 0.52, 1);
      cardGroup.add(glowSprite);

      const group = new THREE.Group();
      group.add(tubeMesh);
      group.add(cardGroup);
      scene.add(group);

      arcVisuals.set(arc.id, {
        group,
        tubeMesh,
        tubeGeo,
        tubeMat,
        cardGroup,
        cardMat,
        stripeMat,
        glowSprite,
        glowMat,
      });
    };

    const removeArcVisual = (arcId: string) => {
      const handle = arcVisuals.get(arcId);
      if (!handle) return;
      scene.remove(handle.group);
      handle.tubeGeo.dispose();
      handle.tubeMat.dispose();
      handle.cardMat.dispose();
      handle.stripeMat.dispose();
      handle.glowMat.dispose();
      arcVisuals.delete(arcId);
    };

    const spawnArrivalPulse = (pos: { x: number; y: number; z: number }, colorHex: string) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.28, 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pos.x, pos.y + 0.06, pos.z);
      scene.add(mesh);
      arrivalPulses.push({ mesh, mat, age: 0 });
    };

    // Launch two crisp welcoming starter arcs right after scene boot so the roastery feels instantly alive
    pendingArcsRef.current.push(
      createOrderTicketArc({
        id: 'boot-arc-1',
        orderCode: 'POS-1046',
        tableId: 'T02',
        sku: 'MC-01',
        itemLabel: 'Dirty Matcha',
        category: 'matcha',
        createdAtSec: 0,
        durationSec: 2.35,
      }),
      createOrderTicketArc({
        id: 'boot-arc-2',
        orderCode: 'POS-1045',
        tableId: 'T05',
        sku: 'CF-01',
        itemLabel: 'Flat White',
        category: 'coffee',
        createdAtSec: 0.25,
        durationSec: 2.6,
        arcLiftOffset: 0.35,
      })
    );

    // =====================================================================
    // DIRECT 3D RAYCAST TABLE PICKING & SMOOTH DRAG ORBIT
    // =====================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isPointerDown = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let didDrag = false;
    let orbitYawOffset = 0;
    let orbitPitchOffset = 0;
    let lastModeSeen: CameraMode = liveStateRef.current.cameraMode;

    const pickTableAtClientCoords = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = tableHandles.map((h) => h.root);
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        const tid = hit.object.userData.tableId as string | undefined;
        if (tid) return tid;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      didDrag = false;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDown) {
        const dx = e.clientX - pointerDownX;
        const dy = e.clientY - pointerDownY;
        if (Math.hypot(dx, dy) > 5) {
          didDrag = true;
          orbitYawOffset = Math.max(-0.55, Math.min(0.55, orbitYawOffset - dx * 0.0028));
          orbitPitchOffset = Math.max(-0.22, Math.min(0.28, orbitPitchOffset + dy * 0.002));
          pointerDownX = e.clientX;
          pointerDownY = e.clientY;
        }
        return;
      }

      const hitId = pickTableAtClientCoords(e.clientX, e.clientY);
      setHoveredTableId((prev) => (prev === hitId ? prev : hitId));
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      if (!didDrag) {
        const hitId = pickTableAtClientCoords(e.clientX, e.clientY);
        if (hitId) {
          liveStateRef.current.onSelectTable(hitId);
        }
      }
    };

    const onPointerLeave = () => {
      isPointerDown = false;
      setHoveredTableId(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // Responsive ResizeObserver (0px horizontal overflow at 390px and 1440px)
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        const h = Math.max(280, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // =====================================================================
    // 60FPS / 120HZ LIFECYCLE-GATED ANIMATION LOOP
    // =====================================================================
    let rafId = 0;
    let lastTimeMs = performance.now();
    let lastKdsRedrawMs = 0;
    let lastRushEmitSec = 0;
    let rushLoopCursor = 0;
    let isTabVisible = !document.hidden;
    let isInViewport = true;
    const fpsMeter = createFpsTelemetryMeter(500);
    fpsMeter.reset(lastTimeMs);

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    reducedMotionRef.current = Boolean(reducedMotionQuery?.matches);
    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange);

    resetOrbitRef.current = () => {
      orbitYawOffset = 0;
      orbitPitchOffset = 0;
    };

    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    const pauseLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (fpsTextRef.current) {
        fpsTextRef.current.textContent = fpsMeter.formatPaused(languageRef.current);
      }
      if (fpsDotRef.current) {
        fpsDotRef.current.style.backgroundColor = 'var(--accent-caramel)';
      }
    };

    const resumeLoop = () => {
      if (
        rafId !== 0 ||
        !shouldRunAnimationLoop({
          tabVisible: isTabVisible,
          inViewport: isInViewport,
          userPaused: isSimPausedRef.current,
        })
      ) {
        return;
      }
      lastTimeMs = performance.now();
      fpsMeter.reset(lastTimeMs);
      if (fpsDotRef.current) {
        fpsDotRef.current.style.backgroundColor = 'var(--accent-emerald)';
      }
      rafId = window.requestAnimationFrame(animate);
    };

    const syncLoopState = () => {
      if (
        shouldRunAnimationLoop({
          tabVisible: isTabVisible,
          inViewport: isInViewport,
          userPaused: isSimPausedRef.current,
        })
      ) {
        resumeLoop();
      } else {
        pauseLoop();
      }
    };
    syncLoopStateRef.current = syncLoopState;

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      syncLoopState();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              syncLoopState();
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    const animate = (now: number) => {
      if (
        !shouldRunAnimationLoop({
          tabVisible: isTabVisible,
          inViewport: isInViewport,
          userPaused: isSimPausedRef.current,
        })
      ) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTimeMs) / 1000, 0.05);
      const safeDt = Math.max(0.001, dt);
      lastTimeMs = now;
      const motionScale = getReducedMotionScale(reducedMotionRef.current);
      simTimeRef.current += safeDt * motionScale;
      const tSec = simTimeRef.current;
      const snap = liveStateRef.current;

      const fpsSample = fpsMeter.sample(now);
      if (fpsSample && fpsTextRef.current) {
        fpsTextRef.current.textContent = fpsSample.label;
      }

      // Reset drag offset cleanly whenever camera mode switches
      if (snap.cameraMode !== lastModeSeen) {
        lastModeSeen = snap.cameraMode;
        orbitYawOffset = 0;
        orbitPitchOffset = 0;
      }

      // Smoothly ease camera into ROASTERY OVERVIEW / BARISTA POV / TOP FLOORPLAN
      const preset = getCameraPreset(snap.cameraMode);
      desiredLookAt.set(preset.target.x, preset.target.y, preset.target.z);

      const relX = preset.position.x - preset.target.x;
      const relY = preset.position.y - preset.target.y;
      const relZ = preset.position.z - preset.target.z;
      const cosY = Math.cos(orbitYawOffset);
      const sinY = Math.sin(orbitYawOffset);
      const rotatedX = relX * cosY - relZ * sinY;
      const rotatedZ = relX * sinY + relZ * cosY;

      desiredCamPos.set(
        preset.target.x + rotatedX,
        Math.max(1.4, preset.target.y + relY + orbitPitchOffset * 4.2),
        preset.target.z + rotatedZ
      );

      const camLerp = 1 - Math.exp(-8.5 * safeDt);
      camera.position.lerp(desiredCamPos, camLerp);
      currentLookTarget.lerp(desiredLookAt, camLerp);
      if (Math.abs(camera.fov - preset.fov) > 0.05) {
        camera.fov += (preset.fov - camera.fov) * camLerp;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(currentLookTarget);

      // Keep continuous kinetic Rush Hour flying ticket arcs streaming during Rush Surge
      if (snap.rushActive && tSec - lastRushEmitSec >= 0.42 && activeArcs.length < 7) {
        lastRushEmitSec = tSec;
        const layout = ROASTERY_FLOOR_LAYOUTS[rushLoopCursor % ROASTERY_FLOOR_LAYOUTS.length];
        const cats: TicketArcCategory[] = ['coldbrew', 'matcha', 'coffee', 'croissant'];
        const cat = cats[rushLoopCursor % cats.length];
        rushLoopCursor += 1;
        arcSeqRef.current += 1;
        pendingArcsRef.current.push(
          createOrderTicketArc({
            id: `rush-live-${arcSeqRef.current}`,
            orderCode: `RUSH-${1050 + (rushLoopCursor % 40)}`,
            tableId: layout.id,
            sku: cat === 'matcha' ? 'MC-01' : cat === 'croissant' ? 'BK-01' : 'MC-03',
            itemLabel: 'Rush Surge Order',
            category: cat,
            createdAtSec: tSec,
            durationSec: 1.9 + (rushLoopCursor % 3) * 0.25,
            arcLiftOffset: (rushLoopCursor % 3) * 0.28,
          })
        );
      }

      // Absorb newly queued arcs
      if (pendingArcsRef.current.length > 0) {
        const queued = pendingArcsRef.current.splice(0, pendingArcsRef.current.length);
        for (const arc of queued) {
          activeArcs.push(arc);
          spawnArcVisual(arc);
        }
      }

      // Advance active flying ticket arcs along quadratic Bezier trajectories
      if (activeArcs.length > 0) {
        const stepped = advanceTicketArcs(activeArcs, dt);
        activeArcs = stepped.arcs;

        for (const arrived of stepped.arrived) {
          removeArcVisual(arrived.id);
          spawnArrivalPulse(arrived.end, arrived.colorHex);
          kdsFlashRef.current = 1.0;
        }

        for (const arc of activeArcs) {
          const handle = arcVisuals.get(arc.id);
          if (!handle) continue;
          const pos = sampleQuadraticBezier3D(arc.start, arc.control, arc.end, arc.progress);
          const tan = sampleQuadraticBezierTangent3D(
            arc.start,
            arc.control,
            arc.end,
            arc.progress
          );
          handle.cardGroup.position.set(pos.x, pos.y, pos.z);
          handle.cardGroup.lookAt(pos.x + tan.x, pos.y + tan.y, pos.z + tan.z);

          const scaleEnvelope =
            Math.sin(Math.min(1, arc.progress) * Math.PI) * 0.55 + 0.42;
          handle.cardGroup.scale.setScalar(scaleEnvelope);
          handle.tubeMat.opacity = 0.28 + (1 - arc.progress) * 0.56;
        }
      }

      // Animate pass arrival shockwave rings
      for (let i = arrivalPulses.length - 1; i >= 0; i--) {
        const pulse = arrivalPulses[i];
        pulse.age += dt * 1.9;
        if (pulse.age >= 1) {
          scene.remove(pulse.mesh);
          pulse.mesh.geometry.dispose();
          pulse.mat.dispose();
          arrivalPulses.splice(i, 1);
        } else {
          const s = 1 + pulse.age * 3.4;
          pulse.mesh.scale.set(s, s, 1);
          pulse.mat.opacity = (1 - pulse.age) * 0.85;
        }
      }

      // Update 26 rising 3D steam wisps from the copper 3-group espresso machine
      for (let i = 0; i < steamSprites.length; i++) {
        const sample = sampleSteamWispState(
          i,
          steamSprites.length,
          tSec,
          snap.telemetry.steamOutputIntensity
        );
        const item = steamSprites[i];
        item.sprite.position.set(sample.position.x, sample.position.y, sample.position.z);
        item.sprite.scale.set(sample.scale, sample.scale * 1.25, 1);
        item.mat.opacity = sample.opacity;
      }

      // Sync dynamic 3D baristas behind the espresso bar (hide camera-slot barista in Barista POV)
      baristaFigures.forEach((fig, idx) => {
        const hideCameraSlot = snap.cameraMode === 'barista-pov' && idx === 0;
        fig.visible = idx < snap.baristaCount && !hideCameraSlot;
        if (fig.visible) {
          const slot = baristaSlots[idx];
          const tempo = snap.rushActive ? 4.2 : 1.7;
          fig.position.x = slot.x + Math.sin(tSec * tempo + slot.phase) * 0.14;
          fig.rotation.y = Math.sin(tSec * (tempo * 0.7) + slot.phase) * 0.22;
        }
      });

      // Sync physical croissants inside glass display case + 409 lock LED
      const visibleCroissants = Math.min(croissantMeshes.length, snap.pastryRemaining);
      croissantMeshes.forEach((mesh, idx) => {
        mesh.visible = idx < visibleCroissants;
      });
      pastryLockLedMat.color.set(
        snap.pastryRemaining <= 0
          ? tSec % 0.7 < 0.35
            ? '#ef4444'
            : '#7f1d1d'
          : snap.pastryRemaining <= 4
            ? '#f59e0b'
            : '#2d6a4f'
      );

      // Update all 8 clickable 3D tables: glow rings, surge pulses, tabletop cups, & badges
      const nodeMap = new Map(snap.roasteryTables.map((n) => [n.id, n]));
      for (const th of tableHandles) {
        const node = nodeMap.get(th.id);
        if (!node) continue;
        const isSelected = node.id === snap.selectedTableId;
        th.selectRing.visible = isSelected;
        th.tabletopProps.visible = node.activeItemCount > 0 || node.state !== 'OPEN';
        th.statusRingMat.color.set(node.glowColorHex);

        if (node.state === 'OVERLOADED') {
          const pulse = (Math.sin(tSec * 6.5) + 1) * 0.5;
          th.statusRingMat.opacity = 0.75 + pulse * 0.25;
          th.outerPulseMat.color.set('#ef4444');
          th.outerPulseMat.opacity = 0.18 + pulse * 0.62;
          const ps = 1.0 + pulse * 0.22;
          th.outerPulseRing.scale.set(ps, ps, 1);
        } else if (node.state === 'BREWING') {
          const pulse = (Math.sin(tSec * 3.1) + 1) * 0.5;
          th.statusRingMat.opacity = 0.68 + pulse * 0.25;
          th.outerPulseMat.color.set('#c85a32');
          th.outerPulseMat.opacity = 0.08 + pulse * 0.24;
          th.outerPulseRing.scale.set(1.06, 1.06, 1);
        } else if (node.state === 'READY') {
          const pulse = (Math.sin(tSec * 4.0) + 1) * 0.5;
          th.statusRingMat.opacity = 0.8 + pulse * 0.2;
          th.outerPulseMat.color.set('#2d6a4f');
          th.outerPulseMat.opacity = 0.14 + pulse * 0.34;
          th.outerPulseRing.scale.set(1.08, 1.08, 1);
        } else {
          th.statusRingMat.opacity = isSelected ? 0.9 : 0.45;
          th.outerPulseMat.opacity = 0;
        }

        const sig = `${node.state}-${isSelected ? '1' : '0'}`;
        if (sig !== th.lastBadgeSig) {
          th.lastBadgeSig = sig;
          drawTableBadgeCanvas(th.badgeCanvas, node, isSelected);
          th.badgeTexture.needsUpdate = true;
        }
      }

      // Redraw live 3D KDS Pass Monitor texture at ~6fps or immediately on flash
      if (kdsFlashRef.current > 0) {
        kdsFlashRef.current = Math.max(0, kdsFlashRef.current - dt * 1.6);
      }
      if (now - lastKdsRedrawMs > 160 || kdsFlashRef.current > 0.05) {
        lastKdsRedrawMs = now;
        drawKdsMonitorCanvas(
          kdsCanvas,
          snap.kdsTickets,
          snap.telemetry.baristaUtilizationPercent,
          snap.telemetry.queueWaitSeconds,
          snap.rushActive,
          kdsFlashRef.current
        );
        kdsTexture.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    syncLoopState();

    return () => {
      syncLoopStateRef.current = null;
      resetOrbitRef.current = null;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      for (const arcId of Array.from(arcVisuals.keys())) {
        removeArcVisual(arcId);
      }
      for (const pulse of arrivalPulses) {
        pulse.mesh.geometry.dispose();
        pulse.mat.dispose();
      }
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
      disposableTextures.forEach((tex) => tex.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [theme]);

  const statusPillMeta = useMemo(() => {
    if (telemetry.statusTone === 'surge-critical') {
      return {
        label:
          language === 'vi'
            ? `QUÁ TẢI CAO ĐIỂM · ${telemetry.baristaUtilizationPercent}%`
            : `SURGE LOAD · ${telemetry.baristaUtilizationPercent}%`,
        bg: 'var(--accent-rose-soft)',
        border: 'var(--accent-rose)',
        color: 'var(--accent-rose)',
      };
    }
    if (telemetry.statusTone === 'busy') {
      return {
        label:
          language === 'vi'
            ? `QUẦY BAR NHỘN NHỊP · ${telemetry.baristaUtilizationPercent}%`
            : `BAR BUSY · ${telemetry.baristaUtilizationPercent}%`,
        bg: 'var(--accent-caramel-soft)',
        border: 'var(--accent-caramel)',
        color: 'var(--accent-caramel)',
      };
    }
    return {
      label:
        language === 'vi'
          ? `QUẦY BAR ỔN ĐỊNH · ${telemetry.baristaUtilizationPercent}%`
          : `ROASTERY OPTIMAL · ${telemetry.baristaUtilizationPercent}%`,
      bg: 'var(--accent-emerald-soft)',
      border: 'var(--accent-emerald)',
      color: 'var(--accent-emerald)',
    };
  }, [telemetry.statusTone, telemetry.baristaUtilizationPercent, language]);

  const stateBadgeColors = (state: RoasteryTableState) => {
    if (state === 'OVERLOADED') {
      return {
        bg: 'var(--accent-rose-soft)',
        color: 'var(--accent-rose)',
        border: 'var(--accent-rose)',
      };
    }
    if (state === 'BREWING') {
      return {
        bg: 'var(--accent-amber-soft)',
        color: 'var(--accent-amber)',
        border: 'var(--accent-amber)',
      };
    }
    if (state === 'READY') {
      return {
        bg: 'var(--accent-emerald-soft)',
        color: 'var(--accent-emerald)',
        border: 'var(--accent-emerald)',
      };
    }
    if (state === 'SEATED') {
      return {
        bg: 'var(--accent-sky-soft)',
        color: 'var(--accent-sky)',
        border: 'var(--accent-sky)',
      };
    }
    return {
      bg: 'var(--bg-inset)',
      color: 'var(--text-secondary)',
      border: 'var(--border-strong)',
    };
  };

  const selectedBadgeStyle = stateBadgeColors(selectedNode.state);

  return (
    <section
      data-testid="roastery-3d-stage"
      className="pulse-panel overflow-hidden rounded-2xl"
    >
      {/* Top Architectural Header Bar & Camera Mode Switcher */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3 sm:px-5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-wider uppercase"
              style={{
                backgroundColor: '#231915',
                color: '#F3D5C5',
              }}
            >
              <Sparkles className="h-3 w-3 text-[#E8926E]" />
              <span>3D ROASTERY TWIN · v5.0</span>
            </span>
            <span
              data-testid="roastery-status-pill"
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-num text-[10.5px] font-extrabold"
              style={{
                backgroundColor: statusPillMeta.bg,
                borderColor: statusPillMeta.border,
                color: statusPillMeta.color,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusPillMeta.color }}
              />
              {statusPillMeta.label}
            </span>

            {/* Throttled 500ms Live FPS / Frame-Time Telemetry Pill */}
            <span
              data-testid="fps-telemetry-pill"
              aria-label={language === 'vi' ? 'Thông số khung hình 3D trực tiếp' : 'Live 3D FPS and Frame-Time telemetry'}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-num text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <span
                ref={fpsDotRef}
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: isSimPaused
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
                }}
              />
              <span ref={fpsTextRef}>60 FPS · 16.7ms</span>
            </span>

            <button
              type="button"
              onClick={() => setIsSimPaused((prev) => !prev)}
              aria-pressed={isSimPaused}
              data-testid="roastery-3d-pause-toggle"
              title={language === 'vi' ? 'Tạm dừng / Chạy 3D (Space)' : 'Play / Pause 3D (Space)'}
              className="cursor-pointer rounded-full border px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase transition-colors hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              {isSimPaused ? (language === 'vi' ? 'CHẠY' : 'PLAY') : (language === 'vi' ? 'DỪNG' : 'PAUSE')}
            </button>
          </div>
          <h1 className="mt-1 font-display text-base font-extrabold tracking-tight sm:text-lg">
            {language === 'vi'
              ? 'Không Gian Xưởng Rang 3D & Quầy Espresso KDS Thời Gian Thực'
              : 'Sunlit 3D Specialty Roastery Floor & Live KDS Espresso Bar Twin'}
          </h1>
        </div>

        {/* 3 Camera Vantage Modes */}
        <div
          role="group"
          aria-label="3D Camera Modes"
          className="flex flex-wrap items-center gap-1 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {(
            [
              {
                id: 'overview',
                label: 'ROASTERY OVERVIEW',
                shortLabel: 'OVERVIEW',
              },
              {
                id: 'barista-pov',
                label: 'BARISTA POV',
                shortLabel: 'BARISTA POV',
              },
              {
                id: 'floorplan',
                label: 'TOP FLOORPLAN',
                shortLabel: 'FLOORPLAN',
              },
            ] as const
          ).map((cam) => {
            const active = cameraMode === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                data-testid={`cam-${cam.id}`}
                onClick={() => setCameraMode(cam.id)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono-num text-[10.5px] font-extrabold tracking-wide transition-all"
                style={{
                  backgroundColor: active ? 'var(--espresso-solid)' : 'transparent',
                  color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                }}
              >
                <Camera className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">{cam.label}</span>
                <span className="sm:hidden">{cam.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Espresso Steam, Erlang-C Queue & Atomic Inventory Telemetry Ribbon */}
      <div
        className="grid grid-cols-2 gap-1.5 border-b px-3 py-2 sm:grid-cols-5 sm:gap-2 sm:px-5 sm:py-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor:
              telemetry.queueWaitSeconds >= 120
                ? 'var(--accent-rose)'
                : 'var(--border-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1 text-[9.5px] font-bold uppercase sm:text-[10px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Activity className="h-3 w-3 text-[#C85A32]" />
            <span>Erlang-C Wait</span>
          </div>
          <div
            data-testid="roastery-queue-wait"
            className="mt-0.5 font-mono-num text-sm font-extrabold sm:text-base"
            style={{
              color:
                telemetry.queueWaitSeconds >= 120
                  ? 'var(--accent-rose)'
                  : 'var(--text-primary)',
            }}
          >
            {telemetry.queueWaitSeconds}s
          </div>
        </div>

        <div
          className="rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor:
              telemetry.baristaUtilizationPercent >= 90
                ? 'var(--accent-rose)'
                : 'var(--border-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1 text-[9.5px] font-bold uppercase sm:text-[10px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Users className="h-3 w-3 text-[#2D6A4F]" />
            <span>Barista Util</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span
              data-testid="roastery-barista-util"
              className="font-mono-num text-sm font-extrabold sm:text-base"
              style={{
                color:
                  telemetry.baristaUtilizationPercent >= 90
                    ? 'var(--accent-rose)'
                    : telemetry.baristaUtilizationPercent >= 75
                      ? 'var(--accent-caramel)'
                      : 'var(--accent-emerald)',
              }}
            >
              {telemetry.baristaUtilizationPercent.toFixed(1)}%
            </span>
            <span
              data-testid="roastery-barista-count"
              className="font-mono-num text-[10px] font-bold sm:text-[10.5px]"
              style={{ color: 'var(--text-muted)' }}
            >
              ({telemetry.baristaCount}x)
            </span>
          </div>
        </div>

        <div
          className="rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1 text-[9.5px] font-bold uppercase sm:text-[10px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Gauge className="h-3 w-3 text-[#B4690E]" />
            <span>Shot Pressure</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span
              data-testid="roastery-shot-pressure"
              className="font-mono-num text-sm font-extrabold sm:text-base"
              style={{ color: 'var(--text-primary)' }}
            >
              {telemetry.espressoShotPressureBar.toFixed(1)} bar
            </span>
            <span
              className="hidden font-mono-num text-[10px] font-semibold xl:inline"
              style={{ color: 'var(--text-muted)' }}
            >
              {telemetry.boilerTempC.toFixed(1)}°C
            </span>
          </div>
        </div>

        <div
          className="rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1 text-[9.5px] font-bold uppercase sm:text-[10px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Flame className="h-3 w-3 text-[#C85A32]" />
            <span>KDS Pass</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-num text-xs font-extrabold sm:text-sm">
            <span data-testid="roastery-kds-active" style={{ color: 'var(--accent-amber)' }}>
              {telemetry.activeKdsTickets} Brew
            </span>
            <span style={{ color: 'var(--text-muted)' }}>·</span>
            <span style={{ color: 'var(--accent-emerald)' }}>
              {telemetry.readyKdsTickets} Ready
            </span>
          </div>
        </div>

        <div
          className="col-span-2 rounded-xl border px-2.5 py-1.5 sm:col-span-1 sm:px-3 sm:py-2"
          style={{
            backgroundColor: pastryStock.isLocked409
              ? 'var(--accent-rose-soft)'
              : 'var(--bg-elevated)',
            borderColor: pastryStock.isLocked409
              ? 'var(--accent-rose)'
              : 'var(--border-subtle)',
          }}
        >
          <div
            className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase"
            style={{
              color: pastryStock.isLocked409 ? 'var(--accent-rose)' : 'var(--text-muted)',
            }}
          >
            <span className="flex items-center gap-1">
              <Croissant className="h-3 w-3" />
              <span>Pastry Stock</span>
            </span>
            {pastryStock.isLocked409 && (
              <span className="font-mono-num font-extrabold">409 LOCK</span>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-1.5">
            <span
              data-testid="roastery-pastry-stock"
              className="font-mono-num text-sm font-extrabold"
              style={{
                color: pastryStock.isLocked409
                  ? 'var(--accent-rose)'
                  : pastryStock.status === 'low'
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
              }}
            >
              {pastryStock.isLocked409
                ? '409 OUT OF STOCK'
                : `${pastryStock.remaining} / ${pastryStock.opening} pcs`}
            </span>
            {pastryStock.remaining <= 4 && (
              <button
                type="button"
                data-testid="restock-pastry-btn"
                onClick={onRestockPastry}
                className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
                title="Restock Laminated Croissant Batch (+24)"
              >
                <PackagePlus className="h-3 w-3" />
                <span>+24</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 60FPS THREE.JS SUNLIT ROASTERY STAGE VIEWPORT */}
      <div
        className="relative w-full select-none"
        style={{
          height: 'clamp(340px, 46vw, 490px)',
          backgroundColor: theme === 'dark' ? '#1d1512' : '#f4ece2',
        }}
      >
        <div
          ref={mountRef}
          data-testid="roastery-webgl-canvas-wrap"
          className="h-full w-full"
        />

        {webglUnavailable && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <Coffee className="h-8 w-8" style={{ color: 'var(--accent-amber)' }} />
            <p className="mt-2 text-sm font-bold">
              3D WebGL context unavailable on this device. All POS/KDS controls below remain live.
            </p>
          </div>
        )}

        {/* Crisp Non-Intrusive Top-Left Viewport Telemetry Pill */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <div
            className="flex items-center gap-2 rounded-full border px-3 py-1 font-mono-num text-[10.5px] font-bold backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(35, 25, 21, 0.84)',
              borderColor: 'rgba(250, 246, 240, 0.18)',
              color: '#FAF6F0',
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: rushActive ? '#F87171' : '#6AD09D',
              }}
            />
            <span>
              {cameraMode === 'barista-pov'
                ? 'BARISTA POV'
                : cameraMode === 'floorplan'
                  ? 'TOP FLOORPLAN'
                  : 'SUNLIT ROASTERY'}
            </span>
            <span className="opacity-45">|</span>
            <span>{telemetry.effectiveOrdersPerHour} ord/hr</span>
            <span className="hidden opacity-45 sm:inline">|</span>
            <span className="hidden sm:inline">Sync {connectedTabs}T</span>
          </div>

          {lastArrivalLabel && (
            <div
              className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-num text-[10px] font-bold backdrop-blur-md md:flex"
              style={{
                backgroundColor: 'rgba(255, 253, 249, 0.9)',
                borderColor: 'var(--border-strong)',
                color: '#231915',
              }}
            >
              <Zap className="h-3 w-3 text-[#C85A32]" />
              <span>{lastArrivalLabel}</span>
            </div>
          )}
        </div>

        {/* Crisp Bottom-Left Interactive Hint & State Legend (Desktop only to keep mobile ultra-clean) */}
        <div
          className="pointer-events-none absolute bottom-3 left-3 hidden flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-[10.5px] font-bold backdrop-blur-md sm:flex"
          style={{
            backgroundColor: 'rgba(255, 253, 249, 0.9)',
            borderColor: 'var(--border-strong)',
            color: '#231915',
          }}
        >
          <span>
            {hoveredTableId
              ? `${hoveredTableId} · Click to select`
              : language === 'vi'
                ? 'Chạm bàn 3D T01–T08 · Kéo xoay góc nhìn'
                : 'Click 3D Table T01–T08 · Drag to orbit'}
          </span>
          <span className="opacity-30">|</span>
          {(
            [
              ['OPEN', TABLE_STATE_COLORS.OPEN],
              ['SEATED', TABLE_STATE_COLORS.SEATED],
              ['BREWING', TABLE_STATE_COLORS.BREWING],
              ['READY', TABLE_STATE_COLORS.READY],
              ['OVERLOADED', TABLE_STATE_COLORS.OVERLOADED],
            ] as const
          ).map(([label, hex]) => (
            <span key={label} className="inline-flex items-center gap-1 font-mono-num text-[9.5px]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: hex }}
              />
              <span>{label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Atomic 409 Out-of-Stock Alert Strip (Appears when limited croissant batch hits 0) */}
      {(stockLock409Banner || pastryStock.isLocked409) && (
        <div
          data-testid="atomic-409-alert"
          className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-xs font-bold sm:px-5"
          style={{
            backgroundColor: 'var(--accent-rose-soft)',
            borderColor: 'var(--accent-rose)',
            color: 'var(--accent-rose)',
          }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {stockLock409Banner ??
                (language === 'vi'
                  ? `HTTP 409 OUT OF STOCK · ${LIMITED_PASTRY_INGREDIENT_ID} đã chạm 0 — đơn bánh bị khóa tự động`
                  : 'HTTP 409 OUT OF STOCK · Laminated Croissant Batch at 0 — Atomic Stock Lock engaged')}
            </span>
          </div>
          <button
            type="button"
            onClick={onRestockPastry}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 font-mono-num text-[11px] font-extrabold text-white"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>{language === 'vi' ? 'Nhập Lô Mới (+24)' : 'Restock Batch (+24)'}</span>
          </button>
        </div>
      )}

      {/* Docked Direct-Manipulation Action Deck (Selected Table Quick-Fire + Rush Surge + Barista Scaling + KDS Bump) */}
      <div
        className="flex flex-col gap-3 border-t px-4 py-3.5 sm:px-5 xl:flex-row xl:items-center xl:justify-between"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Left: Selected 3D Table Readout + 1-Click Flying Ticket Launchers */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-xl border px-3 py-1.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span
              data-testid="selected-3d-table-code"
              className="rounded-md px-1.5 py-0.5 font-mono-num text-xs font-extrabold text-white"
              style={{ backgroundColor: '#C85A32' }}
            >
              {selectedNode.code}
            </span>
            <span
              className="rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: selectedBadgeStyle.bg,
                borderColor: selectedBadgeStyle.border,
                color: selectedBadgeStyle.color,
              }}
            >
              {selectedNode.state}
            </span>
            <span
              className="hidden font-mono-num text-[11px] font-semibold sm:inline"
              style={{ color: 'var(--text-secondary)' }}
            >
              {selectedNode.activeItemCount}x ·{' '}
              {formatCompactMoney(selectedNode.revenueVnd, currency)}
            </span>
          </div>

          <button
            type="button"
            data-testid="fire-coldbrew-btn"
            onClick={() => handleQuickFire('coldbrew')}
            className="btn-terracotta flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 font-mono-num text-[11px] font-extrabold"
          >
            <Coffee className="h-3.5 w-3.5 shrink-0" />
            <span>FIRE COLD BREW</span>
          </button>

          <button
            type="button"
            data-testid="fire-matcha-btn"
            onClick={() => handleQuickFire('matcha')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 font-mono-num text-[11px] font-extrabold text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: '#2D6A4F',
              boxShadow: '0 3px 0 #1f4c38, 0 6px 14px rgba(45, 106, 79, 0.22)',
            }}
          >
            <Leaf className="h-3.5 w-3.5 shrink-0" />
            <span>FIRE MATCHA</span>
          </button>

          <button
            type="button"
            data-testid="fire-croissant-btn"
            onClick={() => handleQuickFire('croissant')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-num text-[11px] font-extrabold transition-all hover:opacity-90"
            style={{
              backgroundColor: pastryStock.isLocked409
                ? 'var(--accent-rose-soft)'
                : '#B4690E',
              borderColor: pastryStock.isLocked409
                ? 'var(--accent-rose)'
                : '#8E520B',
              color: pastryStock.isLocked409 ? 'var(--accent-rose)' : '#FFFFFF',
            }}
          >
            <Croissant className="h-3.5 w-3.5 shrink-0" />
            <span>
              {pastryStock.isLocked409
                ? '409 OUT OF STOCK'
                : `FIRE CROISSANT (${pastryStock.remaining})`}
            </span>
          </button>
        </div>

        {/* Right: Rush Hour Surge (+3x), +1 Barista Scaling, Bump Next KDS Ticket */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="rush-surge-btn"
            onClick={handleRushSurgeToggle}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-num text-[11px] font-extrabold transition-all"
            style={{
              backgroundColor: rushActive ? '#BF3B3B' : '#231915',
              borderColor: rushActive ? '#991B1B' : '#231915',
              color: '#FAF6F0',
              boxShadow: rushActive
                ? '0 0 0 2px rgba(191, 59, 59, 0.28), 0 6px 16px rgba(191, 59, 59, 0.26)'
                : '0 3px 0 #110c0a',
            }}
          >
            <Flame className="h-3.5 w-3.5 shrink-0 text-[#F5B59B]" />
            <span>{rushActive ? 'RUSH SURGE ACTIVE (+3x)' : 'RUSH HOUR SURGE (+3x)'}</span>
          </button>

          <div
            className="flex items-center rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <button
              type="button"
              data-testid="remove-barista-btn"
              disabled={baristaCount <= MIN_ROASTERY_BARISTAS}
              onClick={() => setBaristaCount((c) => Math.max(MIN_ROASTERY_BARISTAS, c - 1))}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-35"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Remove Barista"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="add-barista-btn"
              disabled={baristaCount >= MAX_ROASTERY_BARISTAS}
              onClick={() => setBaristaCount((c) => Math.min(MAX_ROASTERY_BARISTAS, c + 1))}
              className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono-num text-[11px] font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: 'var(--accent-emerald-soft)',
                color: 'var(--accent-emerald)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+1 BARISTA ({baristaCount})</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="bump-kds-btn"
            disabled={telemetry.activeKdsTickets + telemetry.readyKdsTickets === 0}
            onClick={handleBumpKds}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-num text-[11px] font-extrabold transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent-emerald)',
              color: 'var(--accent-emerald)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>BUMP NEXT KDS TICKET</span>
          </button>
        </div>
      </div>
    </section>
  );
}
