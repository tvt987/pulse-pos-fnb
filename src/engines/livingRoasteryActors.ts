import * as THREE from 'three';
import type { DisposableRegistry } from '../graphics';
import {
  ESPRESSO_BAR_PASS_POS,
  MAX_ROASTERY_BARISTAS,
} from './roastery3dEngine';
import type { RoasteryChoreographySnapshot } from './roasteryActivityDirector';

export interface LivingRoasteryActorsRig {
  readonly group: THREE.Group;
  readonly update: (params: {
    readonly choreography: RoasteryChoreographySnapshot;
    readonly elapsedSec: number;
    readonly dt: number;
    readonly baristaCount: number;
    readonly rushActive: boolean;
    readonly targetTableXZ: { readonly x: number; readonly z: number };
    readonly targetTableRotY: number;
  }) => void;
}

type HairStyle = 'bun' | 'ponytail' | 'short-wave';

interface HumanSpec {
  readonly skinHex: string;
  readonly hairHex: string;
  readonly hairStyle: HairStyle;
  readonly shirtHex: string;
  readonly jacketHex?: string;
  readonly trousersHex: string;
  readonly shoeHex: string;
  readonly apronHex?: string;
  readonly apronMode?: 'full-bib' | 'waist-bistro';
  readonly glasses?: boolean;
  readonly seated?: boolean;
  readonly scale?: number;
}

interface ArticulatedHuman {
  readonly root: THREE.Group;
  readonly torsoPivot: THREE.Group;
  readonly headPivot: THREE.Group;
  readonly leftShoulder: THREE.Group;
  readonly leftElbow: THREE.Group;
  readonly rightShoulder: THREE.Group;
  readonly rightElbow: THREE.Group;
  readonly leftHandMount: THREE.Group;
  readonly rightHandMount: THREE.Group;
  readonly leftHip: THREE.Group;
  readonly rightHip: THREE.Group;
  readonly baseTorsoY: number;
  readonly seated: boolean;
}

interface SharedActorGeometries {
  readonly head: THREE.SphereGeometry;
  readonly neck: THREE.CylinderGeometry;
  readonly sclera: THREE.SphereGeometry;
  readonly iris: THREE.SphereGeometry;
  readonly catchlight: THREE.SphereGeometry;
  readonly brow: THREE.TorusGeometry;
  readonly nose: THREE.SphereGeometry;
  readonly cheek: THREE.SphereGeometry;
  readonly smile: THREE.TorusGeometry;
  readonly ear: THREE.SphereGeometry;
  readonly hairCap: THREE.SphereGeometry;
  readonly hairBun: THREE.SphereGeometry;
  readonly hairBackTail: THREE.CapsuleGeometry;
  readonly hairTopWave: THREE.SphereGeometry;
  readonly glassesRing: THREE.TorusGeometry;
  readonly glassesBridge: THREE.BoxGeometry;
  readonly torso: THREE.LatheGeometry;
  readonly collar: THREE.TorusGeometry;
  readonly shoulderCap: THREE.SphereGeometry;
  readonly upperArm: THREE.CapsuleGeometry;
  readonly forearm: THREE.CapsuleGeometry;
  readonly hand: THREE.SphereGeometry;
  readonly leg: THREE.CapsuleGeometry;
  readonly shoe: THREE.BoxGeometry;
  readonly bibApron: THREE.BoxGeometry;
  readonly apronSkirt: THREE.CylinderGeometry;
  readonly apronStrap: THREE.BoxGeometry;
  readonly apronPocket: THREE.BoxGeometry;
  readonly cupBody: THREE.CylinderGeometry;
  readonly cupSaucer: THREE.CylinderGeometry;
  readonly cupCoffee: THREE.CircleGeometry;
  readonly steamWisp: THREE.SphereGeometry;
}

function createSharedActorGeometries(registry: DisposableRegistry): SharedActorGeometries {
  const head = registry.track(new THREE.SphereGeometry(0.114, 18, 14));
  const neck = registry.track(new THREE.CylinderGeometry(0.039, 0.047, 0.085, 10));
  const sclera = registry.track(new THREE.SphereGeometry(0.018, 10, 8));
  const iris = registry.track(new THREE.SphereGeometry(0.0112, 10, 8));
  const catchlight = registry.track(new THREE.SphereGeometry(0.0046, 6, 6));
  const brow = registry.track(new THREE.TorusGeometry(0.019, 0.0038, 5, 10, Math.PI * 0.72));
  const nose = registry.track(new THREE.SphereGeometry(0.011, 8, 6));
  const cheek = registry.track(new THREE.SphereGeometry(0.014, 8, 6));
  const smile = registry.track(new THREE.TorusGeometry(0.023, 0.0044, 6, 12, Math.PI * 0.78));
  const ear = registry.track(new THREE.SphereGeometry(0.017, 8, 6));
  // Strictly thetaLength <= 0.5*PI so back-tilted hair NEVER covers forehead/eyes/face!
  const hairCap = registry.track(
    new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.47),
  );
  const hairBun = registry.track(new THREE.SphereGeometry(0.052, 12, 10));
  const hairBackTail = registry.track(new THREE.CapsuleGeometry(0.036, 0.11, 5, 10));
  const hairTopWave = registry.track(new THREE.SphereGeometry(0.056, 10, 8));
  const glassesRing = registry.track(new THREE.TorusGeometry(0.026, 0.0032, 6, 14));
  const glassesBridge = registry.track(new THREE.BoxGeometry(0.024, 0.004, 0.004));

  const torso = registry.track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.135, 0.02),
        new THREE.Vector2(0.125, 0.16),
        new THREE.Vector2(0.148, 0.34),
        new THREE.Vector2(0.168, 0.46),
        new THREE.Vector2(0.132, 0.52),
        new THREE.Vector2(0.052, 0.55),
      ],
      16,
    ),
  );
  const collar = registry.track(new THREE.TorusGeometry(0.058, 0.013, 6, 14));
  const shoulderCap = registry.track(new THREE.SphereGeometry(0.052, 10, 8));
  const upperArm = registry.track(new THREE.CapsuleGeometry(0.039, 0.19, 4, 10));
  const forearm = registry.track(new THREE.CapsuleGeometry(0.033, 0.18, 4, 10));
  const hand = registry.track(new THREE.SphereGeometry(0.034, 10, 8));
  const leg = registry.track(new THREE.CapsuleGeometry(0.058, 0.32, 5, 10));
  const shoe = registry.track(new THREE.BoxGeometry(0.094, 0.056, 0.195));

  const bibApron = registry.track(new THREE.BoxGeometry(0.24, 0.28, 0.026));
  const apronSkirt = registry.track(
    new THREE.CylinderGeometry(0.158, 0.172, 0.46, 14, 1, true, -1.15, 2.3),
  );
  const apronStrap = registry.track(new THREE.BoxGeometry(0.028, 0.24, 0.018));
  const apronPocket = registry.track(new THREE.BoxGeometry(0.14, 0.11, 0.018));

  const cupBody = registry.track(new THREE.CylinderGeometry(0.044, 0.033, 0.072, 12));
  const cupSaucer = registry.track(new THREE.CylinderGeometry(0.068, 0.052, 0.012, 14));
  const cupCoffee = registry.track(new THREE.CircleGeometry(0.039, 12));
  cupCoffee.rotateX(-Math.PI / 2);

  const steamWisp = registry.track(new THREE.SphereGeometry(0.042, 8, 6));

  return {
    head,
    neck,
    sclera,
    iris,
    catchlight,
    brow,
    nose,
    cheek,
    smile,
    ear,
    hairCap,
    hairBun,
    hairBackTail,
    hairTopWave,
    glassesRing,
    glassesBridge,
    torso,
    collar,
    shoulderCap,
    upperArm,
    forearm,
    hand,
    leg,
    shoe,
    bibApron,
    apronSkirt,
    apronStrap,
    apronPocket,
    cupBody,
    cupSaucer,
    cupCoffee,
    steamWisp,
  };
}

function createPosScreenTexture(registry: DisposableRegistry): {
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  draw: (confirmed: boolean, pulse: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;
  const tex = registry.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (confirmed: boolean, pulse: number): void => {
    ctx.fillStyle = confirmed ? '#0c2a20' : '#1b1512';
    ctx.fillRect(0, 0, 256, 176);

    ctx.fillStyle = confirmed ? '#10b981' : '#c85a32';
    ctx.fillRect(0, 0, 256, 36);

    ctx.fillStyle = '#faf6f0';
    ctx.font = '700 15px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(confirmed ? 'NFC PAID · OK' : 'PULSE NFC POS', 12, 18);

    ctx.textAlign = 'right';
    ctx.fillText(confirmed ? '0.2s' : 'TAP', 244, 18);

    if (confirmed) {
      // Crisp emerald check badge
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(128, 96, 30, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(114, 96);
      ctx.lineTo(124, 108);
      ctx.lineTo(144, 85);
      ctx.stroke();

      ctx.fillStyle = '#d1fae5';
      ctx.font = '700 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('148,000 VND', 128, 150);
    } else {
      ctx.fillStyle = '#f3d5a5';
      ctx.font = '700 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('148,000 VND', 128, 86);

      ctx.fillStyle = '#cbb8a6';
      ctx.font = '600 13px sans-serif';
      ctx.fillText('Oat Latte + Croissant', 128, 118);

      ctx.fillStyle = '#d4a66a';
      ctx.font = '700 12px monospace';
      ctx.fillText('TAP CARD / VIETQR', 128, 148);
    }
    tex.needsUpdate = true;
  };

  draw(false, 0);
  return { canvas, tex, draw };
}

function createReceiptTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fffef9';
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = '#231915';
  ctx.fillRect(14, 16, 100, 12);
  ctx.fillStyle = '#78665a';
  for (let y = 42; y < 210; y += 16) {
    ctx.fillRect(14, y, y % 32 === 10 ? 74 : 96, 6);
  }
  ctx.fillStyle = '#2d6a4f';
  ctx.fillRect(14, 224, 100, 14);

  const tex = registry.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLaptopScreenTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 160);
  grad.addColorStop(0, '#1e2b38');
  grad.addColorStop(1, '#14202b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);

  // Clean sunlit architectural wireframe studio dashboard on guest laptop
  ctx.fillStyle = '#2b3d4f';
  ctx.fillRect(12, 12, 232, 20);
  ctx.fillStyle = '#f0b35a';
  ctx.fillRect(18, 18, 48, 8);
  ctx.fillStyle = '#34d399';
  ctx.fillRect(204, 18, 32, 8);

  ctx.fillStyle = '#243546';
  ctx.fillRect(12, 40, 138, 106);
  ctx.fillRect(158, 40, 86, 48);
  ctx.fillRect(158, 96, 86, 50);

  // Subtle chart bars
  ctx.fillStyle = '#f3d5a5';
  const heights = [36, 54, 48, 68, 82, 62];
  heights.forEach((h, i) => {
    ctx.fillRect(24 + i * 19, 134 - h, 12, h);
  });

  ctx.fillStyle = '#6ee7b7';
  ctx.fillRect(168, 56, 56, 10);
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(168, 114, 64, 10);

  const tex = registry.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSculptedHuman(
  spec: HumanSpec,
  geo: SharedActorGeometries,
  registry: DisposableRegistry,
  sharedMats: {
    sclera: THREE.MeshStandardMaterial;
    iris: THREE.MeshStandardMaterial;
    catchlight: THREE.MeshBasicMaterial;
    smile: THREE.MeshStandardMaterial;
    cheek: THREE.MeshStandardMaterial;
    brass: THREE.MeshStandardMaterial;
    glasses: THREE.MeshStandardMaterial;
  },
): ArticulatedHuman {
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.skinHex),
      roughness: 0.56,
      metalness: 0.02,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.hairHex),
      roughness: 0.48,
      metalness: 0.06,
    }),
  );
  const shirtMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.shirtHex),
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const torsoMat = spec.jacketHex
    ? registry.track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(spec.jacketHex),
          roughness: 0.76,
          metalness: 0.03,
        }),
      )
    : shirtMat;
  const trousersMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.trousersHex),
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const shoeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.shoeHex),
      roughness: 0.55,
      metalness: 0.08,
    }),
  );

  const root = new THREE.Group();
  const sc = spec.scale ?? 1.0;
  root.scale.set(sc, sc, sc);

  const seated = Boolean(spec.seated);
  const baseTorsoY = seated ? 0.50 : 0.88;

  // Pelvis / Hips & Legs
  const leftHip = new THREE.Group();
  const rightHip = new THREE.Group();
  leftHip.position.set(-0.082, baseTorsoY, 0);
  rightHip.position.set(0.082, baseTorsoY, 0);

  if (seated) {
    // Seated thighs forward (+Z) + lower calves dropping cleanly to floor shoes
    for (const hip of [leftHip, rightHip]) {
      const thigh = new THREE.Mesh(geo.leg, trousersMat);
      thigh.rotation.x = Math.PI * 0.48;
      thigh.position.set(0, 0.01, 0.18);
      thigh.castShadow = true;
      hip.add(thigh);

      const calf = new THREE.Mesh(geo.leg, trousersMat);
      calf.position.set(0, -0.22, 0.34);
      hip.add(calf);

      const shoe = new THREE.Mesh(geo.shoe, shoeMat);
      shoe.position.set(0, -0.46, 0.38);
      hip.add(shoe);
    }
  } else {
    for (const hip of [leftHip, rightHip]) {
      const upperLeg = new THREE.Mesh(geo.leg, trousersMat);
      upperLeg.position.set(0, -0.22, 0);
      upperLeg.castShadow = true;
      hip.add(upperLeg);

      const lowerLeg = new THREE.Mesh(geo.leg, trousersMat);
      lowerLeg.position.set(0, -0.60, 0);
      lowerLeg.scale.set(0.88, 1.0, 0.88);
      hip.add(lowerLeg);

      const shoe = new THREE.Mesh(geo.shoe, shoeMat);
      shoe.position.set(0, -0.84, 0.045);
      hip.add(shoe);
    }
  }
  root.add(leftHip, rightHip);

  // Sculpted Torso Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, baseTorsoY, 0);

  const torsoMesh = new THREE.Mesh(geo.torso, torsoMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoPivot.add(torsoMesh);

  const collarMesh = new THREE.Mesh(geo.collar, shirtMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.set(0, 0.535, 0.005);
  torsoPivot.add(collarMesh);

  // Optional Rich Walnut Leather Barista Apron OR Bistro Waist Apron
  if (spec.apronHex) {
    const apronMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.apronHex),
        roughness: 0.62,
        metalness: 0.05,
      }),
    );

    const skirt = new THREE.Mesh(geo.apronSkirt, apronMat);
    skirt.position.set(0, -0.05, 0.01);
    skirt.castShadow = true;
    torsoPivot.add(skirt);

    if (spec.apronMode === 'full-bib') {
      const bib = new THREE.Mesh(geo.bibApron, apronMat);
      bib.position.set(0, 0.30, 0.145);
      bib.castShadow = true;
      torsoPivot.add(bib);

      const pocket = new THREE.Mesh(geo.apronPocket, apronMat);
      pocket.position.set(0, 0.08, 0.168);
      torsoPivot.add(pocket);

      // Twin leather shoulder straps + gleaming brass buckles
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(geo.apronStrap, apronMat);
        strap.position.set(side * 0.088, 0.44, 0.12);
        strap.rotation.x = -0.34;
        torsoPivot.add(strap);

        const buckle = new THREE.Mesh(geo.glassesBridge, sharedMats.brass);
        buckle.scale.set(1.3, 3.2, 2.2);
        buckle.position.set(side * 0.088, 0.40, 0.155);
        torsoPivot.add(buckle);
      }
    }
  }

  // Sculpted Expressive 3D Head Pivot (Open Bright Face Looking +Z!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0.005);

  const neckMesh = new THREE.Mesh(geo.neck, skinMat);
  neckMesh.position.set(0, 0.03, -0.004);
  headPivot.add(neckMesh);

  const faceCenter = new THREE.Group();
  faceCenter.position.set(0, 0.155, 0.008);
  headPivot.add(faceCenter);

  const headMesh = new THREE.Mesh(geo.head, skinMat);
  headMesh.scale.set(0.95, 1.06, 0.98);
  headMesh.castShadow = true;
  faceCenter.add(headMesh);

  // Ears
  for (const side of [-1, 1]) {
    const earMesh = new THREE.Mesh(geo.ear, skinMat);
    earMesh.scale.set(0.45, 1.15, 0.85);
    earMesh.position.set(side * 0.104, -0.002, -0.004);
    faceCenter.add(earMesh);
  }

  // 3D Eyes: White Sclera + Dark Iris + Crisp Bright White Catchlight + Arched Eyebrows
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.038, 0.015, 0.094);

    const scleraMesh = new THREE.Mesh(geo.sclera, sharedMats.sclera);
    scleraMesh.scale.set(1.06, 0.9, 0.65);
    eyeGroup.add(scleraMesh);

    const irisMesh = new THREE.Mesh(geo.iris, sharedMats.iris);
    irisMesh.position.set(0, 0, 0.0082);
    eyeGroup.add(irisMesh);

    const catchlightMesh = new THREE.Mesh(geo.catchlight, sharedMats.catchlight);
    catchlightMesh.position.set(0.0042, 0.0042, 0.0155);
    eyeGroup.add(catchlightMesh);

    faceCenter.add(eyeGroup);

    // Expressive Arched Eyebrow
    const browMesh = new THREE.Mesh(geo.brow, hairMat);
    browMesh.position.set(side * 0.038, 0.034, 0.096);
    browMesh.rotation.set(0.12, side * -0.14, side * -0.1 + Math.PI * 0.14);
    faceCenter.add(browMesh);

    // Subtle warm cheek blush
    const cheekMesh = new THREE.Mesh(geo.cheek, sharedMats.cheek);
    cheekMesh.scale.set(1.1, 0.72, 0.45);
    cheekMesh.position.set(side * 0.056, -0.014, 0.084);
    faceCenter.add(cheekMesh);
  }

  // Sculpted Nose & Warm Smiling Mouth (+Z open!)
  const noseMesh = new THREE.Mesh(geo.nose, skinMat);
  noseMesh.scale.set(0.85, 1.25, 1.05);
  noseMesh.position.set(0, -0.006, 0.109);
  faceCenter.add(noseMesh);

  const smileMesh = new THREE.Mesh(geo.smile, sharedMats.smile);
  smileMesh.position.set(0, -0.032, 0.098);
  smileMesh.rotation.z = Math.PI + Math.PI * 0.11;
  faceCenter.add(smileMesh);

  // Optional Tortoiseshell Round Glasses (Creative Architect Guest)
  if (spec.glasses) {
    for (const side of [-1, 1]) {
      const lensRim = new THREE.Mesh(geo.glassesRing, sharedMats.glasses);
      lensRim.position.set(side * 0.039, 0.014, 0.11);
      faceCenter.add(lensRim);
    }
    const bridge = new THREE.Mesh(geo.glassesBridge, sharedMats.glasses);
    bridge.position.set(0, 0.016, 0.112);
    faceCenter.add(bridge);
  }

  // BACK-TILTED HAIR CROWN (thetaLength = 0.47*PI, rotation.x = -0.62, z = -0.026)
  // Guaranteed 100% open bright forehead, eyes, eyebrows, nose & smiling mouth!
  const hairCapMesh = new THREE.Mesh(geo.hairCap, hairMat);
  hairCapMesh.position.set(0, 0.018, -0.026);
  hairCapMesh.rotation.x = -0.62;
  hairCapMesh.castShadow = true;
  faceCenter.add(hairCapMesh);

  if (spec.hairStyle === 'bun') {
    const bunMesh = new THREE.Mesh(geo.hairBun, hairMat);
    bunMesh.position.set(0, 0.008, -0.118);
    faceCenter.add(bunMesh);

    const topWave = new THREE.Mesh(geo.hairTopWave, hairMat);
    topWave.scale.set(1.35, 0.52, 0.95);
    topWave.position.set(0, 0.114, -0.018);
    faceCenter.add(topWave);
  } else if (spec.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(geo.hairBackTail, hairMat);
    tail.position.set(0, -0.048, -0.118);
    tail.rotation.x = 0.24;
    faceCenter.add(tail);

    const topWave = new THREE.Mesh(geo.hairTopWave, hairMat);
    topWave.scale.set(1.42, 0.56, 0.98);
    topWave.position.set(0, 0.112, -0.02);
    faceCenter.add(topWave);
  } else {
    const topWave = new THREE.Mesh(geo.hairTopWave, hairMat);
    topWave.scale.set(1.38, 0.55, 1.0);
    topWave.position.set(0.012, 0.116, -0.015);
    topWave.rotation.z = -0.1;
    faceCenter.add(topWave);
  }

  torsoPivot.add(headPivot);

  // Articulated Left & Right Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand Socket)
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.185, 0.455, 0.0);

    const cap = new THREE.Mesh(geo.shoulderCap, torsoMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(geo.upperArm, torsoMat);
    upper.position.set(0, -0.13, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);

    const lower = new THREE.Mesh(geo.forearm, spec.apronMode === 'full-bib' ? skinMat : shirtMat);
    lower.position.set(0, -0.12, 0);
    lower.castShadow = true;
    elbow.add(lower);

    const handMesh = new THREE.Mesh(geo.hand, skinMat);
    handMesh.position.set(0, -0.23, 0.01);
    elbow.add(handMesh);

    const handMount = new THREE.Group();
    handMount.position.set(0, -0.24, 0.025);
    elbow.add(handMount);

    shoulder.add(elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow, handMount };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  root.add(torsoPivot);

  return {
    root,
    torsoPivot,
    headPivot,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHandMount: leftArm.handMount,
    rightHandMount: rightArm.handMount,
    leftHip,
    rightHip,
    baseTorsoY,
    seated,
  };
}

interface SteamCluster {
  readonly meshes: THREE.Mesh[];
  readonly mats: THREE.MeshBasicMaterial[];
  readonly baseOffsets: Array<{ x: number; z: number; phase: number; radius: number }>;
}

function createSteamCluster(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  registry: DisposableRegistry,
  count: number,
  colorHex: string,
): SteamCluster {
  const meshes: THREE.Mesh[] = [];
  const mats: THREE.MeshBasicMaterial[] = [];
  const baseOffsets: Array<{ x: number; z: number; phase: number; radius: number }> = [];

  for (let i = 0; i < count; i++) {
    const mat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    meshes.push(mesh);
    mats.push(mat);
    baseOffsets.push({
      x: Math.cos(i * 2.15) * 0.032,
      z: Math.sin(i * 2.15) * 0.032,
      phase: i / count,
      radius: 0.02 + (i % 3) * 0.012,
    });
  }

  return { meshes, mats, baseOffsets };
}

function animateSteamCluster(
  cluster: SteamCluster,
  elapsedSec: number,
  intensity: number,
  originX: number,
  originY: number,
  originZ: number,
  riseHeight: number,
  scaleMult: number,
): void {
  const speed = 0.42 + intensity * 0.42;
  for (let i = 0; i < cluster.meshes.length; i++) {
    const off = cluster.baseOffsets[i];
    const life = (elapsedSec * speed + off.phase) % 1;
    const swayX = Math.sin(elapsedSec * 2.2 + off.phase * 6.28) * 0.045 * life;
    const swayZ = Math.cos(elapsedSec * 1.8 + off.phase * 6.28) * 0.035 * life;

    const mesh = cluster.meshes[i];
    mesh.position.set(
      originX + off.x + swayX,
      originY + life * riseHeight,
      originZ + off.z + swayZ,
    );
    const sc = (0.45 + life * 1.35) * scaleMult;
    mesh.scale.set(sc, sc * 1.25, sc);

    const fadeIn = Math.min(1, life * 4.5);
    const fadeOut = Math.max(0, 1 - Math.max(0, (life - 0.35) / 0.65));
    cluster.mats[i].opacity = Math.min(0.46, fadeIn * fadeOut * (0.18 + intensity * 0.32));
  }
}

function addCeramicLatteCup(
  parent: THREE.Object3D,
  geo: SharedActorGeometries,
  matCeramic: THREE.MeshStandardMaterial,
  matCoffee: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.set(scale, scale, scale);

  const saucer = new THREE.Mesh(geo.cupSaucer, matCeramic);
  saucer.position.y = 0.006;
  g.add(saucer);

  const cup = new THREE.Mesh(geo.cupBody, matCeramic);
  cup.position.y = 0.044;
  cup.castShadow = true;
  g.add(cup);

  const coffee = new THREE.Mesh(geo.cupCoffee, matCoffee);
  coffee.position.y = 0.079;
  g.add(coffee);

  parent.add(g);
  return g;
}

/**
 * Builds the complete Wave 18 Living World & Interactive Actors ensemble for the
 * Specialty Coffee Roastery 3D Stage (ZERO PointLights, ZERO per-frame allocations):
 * 1. Hero Head Specialty Barista behind Brass Espresso Counter (portafilter + steaming latte art pitcher) + dynamic Assistant Baristas
 * 2. NFC Counter Guest tapping contactless card on Brass/Obsidian POS Terminal (emerald confirmation pulse + receipt print)
 * 3. Animated Tray-Carrying Floor Server gliding smoothly between bar pickup pass and sunlit oak tables
 * 4. Two Seated Café Guests at Sunlit Oak Table T08 enjoying steaming ceramic lattes & glowing laptop
 * 5. Animated Copper Roaster Drum Glow Collar & Pickup Pass Order-Ready Pulse Ring
 */
export function buildLivingRoasteryWorld(params: {
  readonly scene: THREE.Scene;
  readonly registry: DisposableRegistry;
}): LivingRoasteryActorsRig {
  const { scene, registry } = params;
  const group = new THREE.Group();
  group.name = 'LivingRoasteryActorsWorld';
  scene.add(group);

  const geo = createSharedActorGeometries(registry);

  // Shared PBR Materials (ZERO PointLights, ZERO clearcoat for SwiftShader parity!)
  const matSclera = registry.track(
    new THREE.MeshStandardMaterial({ color: '#fbf9f6', roughness: 0.25, metalness: 0.0 }),
  );
  const matIris = registry.track(
    new THREE.MeshStandardMaterial({ color: '#21150f', roughness: 0.16, metalness: 0.04 }),
  );
  const matCatchlight = registry.track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const matSmile = registry.track(
    new THREE.MeshStandardMaterial({ color: '#b5564d', roughness: 0.48 }),
  );
  const matCheek = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#e59a86',
      roughness: 0.72,
      transparent: true,
      opacity: 0.42,
    }),
  );
  const matBrass = registry.track(
    new THREE.MeshStandardMaterial({ color: '#e4bf7c', roughness: 0.3, metalness: 0.88 }),
  );
  const matSteel = registry.track(
    new THREE.MeshStandardMaterial({ color: '#d8dee4', roughness: 0.24, metalness: 0.86 }),
  );
  const matWalnut = registry.track(
    new THREE.MeshStandardMaterial({ color: '#533422', roughness: 0.56, metalness: 0.05 }),
  );
  const matObsidian = registry.track(
    new THREE.MeshStandardMaterial({ color: '#212226', roughness: 0.38, metalness: 0.72 }),
  );
  const matCeramic = registry.track(
    new THREE.MeshStandardMaterial({ color: '#faf5ec', roughness: 0.22, metalness: 0.04 }),
  );
  const matLatteFoam = registry.track(
    new THREE.MeshStandardMaterial({ color: '#c48b56', roughness: 0.36, metalness: 0.02 }),
  );
  const matMilkStream = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#fff8ec',
      transparent: true,
      opacity: 0.88,
    }),
  );
  const matGlasses = registry.track(
    new THREE.MeshStandardMaterial({ color: '#3b2517', roughness: 0.35, metalness: 0.35 }),
  );

  const sharedMats = {
    sclera: matSclera,
    iris: matIris,
    catchlight: matCatchlight,
    smile: matSmile,
    cheek: matCheek,
    brass: matBrass,
    glasses: matGlasses,
  };

  // =========================================================================
  // 1. HERO HEAD SPECIALTY BARISTA + DYNAMIC ASSISTANT BARISTAS (1..5 synced)
  // =========================================================================
  const headBarista = buildSculptedHuman(
    {
      skinHex: '#e4be9e',
      hairHex: '#251a14',
      hairStyle: 'bun',
      shirtHex: '#f5efe6',
      trousersHex: '#27201c',
      shoeHex: '#2c1e16',
      apronHex: '#633c24',
      apronMode: 'full-bib',
      scale: 1.07,
    },
    geo,
    registry,
    sharedMats,
  );
  headBarista.root.position.set(0.84, 0, -3.76);
  group.add(headBarista.root);

  // Portafilter in Head Barista's left hand (machined brass basket + turned walnut grip)
  const pfGroup = new THREE.Group();
  const pfHandle = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.016, 0.021, 0.21, 10)),
    matWalnut,
  );
  pfHandle.rotation.x = Math.PI / 2;
  pfHandle.position.set(0, 0, 0.06);
  pfGroup.add(pfHandle);
  const pfBasket = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.044, 0.038, 0.055, 14)),
    matBrass,
  );
  pfBasket.position.set(0, -0.005, 0.18);
  pfGroup.add(pfBasket);
  headBarista.leftHandMount.add(pfGroup);

  // Brushed Stainless Steaming Latte Art Pitcher in Head Barista's right hand
  const pitcherGroup = new THREE.Group();
  const pitcherBody = new THREE.Mesh(
    registry.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.048, 0.0),
          new THREE.Vector2(0.044, 0.095),
          new THREE.Vector2(0.036, 0.132),
        ],
        14,
      ),
    ),
    matSteel,
  );
  pitcherBody.position.set(0, -0.04, 0.04);
  pitcherGroup.add(pitcherBody);
  headBarista.rightHandMount.add(pitcherGroup);

  // Countertop Tulip Latte Art Cup right in front of Head Barista on Calacatta marble slab
  const barLatteCup = addCeramicLatteCup(
    group,
    geo,
    matCeramic,
    matLatteFoam,
    0.92,
    1.125,
    -2.94,
    1.12,
  );
  const milkRibbon = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.008, 0.013, 0.2, 8)),
    matMilkStream,
  );
  milkRibbon.position.set(0, 0.16, -0.03);
  milkRibbon.rotation.x = 0.22;
  barLatteCup.add(milkRibbon);
  const baristaSteam = createSteamCluster(group, geo.steamWisp, registry, 6, '#fff7ea');

  // Dynamic Assistant Baristas (#2..#5) matching baristaCount stepper (1..5)
  const assistantConfigs: Array<{ x: number; z: number; spec: HumanSpec }> = [
    {
      x: -1.66,
      z: -3.80,
      spec: {
        skinHex: '#ddb493',
        hairHex: '#2e2017',
        hairStyle: 'short-wave',
        shirtHex: '#e7e1d6',
        trousersHex: '#2c2724',
        shoeHex: '#261c17',
        apronHex: '#4f3a2b',
        apronMode: 'full-bib',
        scale: 1.03,
      },
    },
    {
      x: -0.22,
      z: -3.98,
      spec: {
        skinHex: '#e6c2a3',
        hairHex: '#1f1612',
        hairStyle: 'ponytail',
        shirtHex: '#f1ebe0',
        trousersHex: '#2a2522',
        shoeHex: '#231a15',
        apronHex: '#6d452a',
        apronMode: 'full-bib',
        scale: 1.02,
      },
    },
    {
      x: 1.68,
      z: -3.92,
      spec: {
        skinHex: '#d9ae8b',
        hairHex: '#312118',
        hairStyle: 'short-wave',
        shirtHex: '#ece4d7',
        trousersHex: '#262220',
        shoeHex: '#201813',
        apronHex: '#5a3a26',
        apronMode: 'full-bib',
        scale: 0.99,
      },
    },
    {
      x: -2.62,
      z: -3.92,
      spec: {
        skinHex: '#e4be9c',
        hairHex: '#281b14',
        hairStyle: 'bun',
        shirtHex: '#f3ede3',
        trousersHex: '#282320',
        shoeHex: '#241b16',
        apronHex: '#634029',
        apronMode: 'full-bib',
        scale: 0.98,
      },
    },
  ];
  const assistantBaristas: Array<{ rig: ArticulatedHuman; baseX: number; baseZ: number }> = [];
  for (let i = 0; i < Math.min(assistantConfigs.length, MAX_ROASTERY_BARISTAS - 1); i++) {
    const cfg = assistantConfigs[i];
    const rig = buildSculptedHuman(cfg.spec, geo, registry, sharedMats);
    rig.root.position.set(cfg.x, 0, cfg.z);
    group.add(rig.root);
    assistantBaristas.push({ rig, baseX: cfg.x, baseZ: cfg.z });
  }

  // =========================================================================
  // 2. POS NFC TERMINAL + EMERALD PULSE RINGS + THERMAL RECEIPT PRINTER
  //    AND SCULPTED NFC COUNTER GUEST
  // =========================================================================
  const nfcStationGroup = new THREE.Group();
  nfcStationGroup.position.set(2.74, 1.125, -2.68);
  nfcStationGroup.rotation.y = 0.36;
  group.add(nfcStationGroup);

  // Sleek brass-obsidian POS stand + tilted touchscreen
  const posBase = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.24, 0.028, 0.18)),
    matObsidian,
  );
  posBase.position.set(0, 0.014, 0);
  nfcStationGroup.add(posBase);

  const posNeck = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.022, 0.03, 0.17, 10)),
    matBrass,
  );
  posNeck.position.set(0, 0.1, -0.02);
  posNeck.rotation.x = -0.25;
  nfcStationGroup.add(posNeck);

  const posScreenBundle = createPosScreenTexture(registry);
  const posScreenMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: posScreenBundle.tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: posScreenBundle.tex,
      emissiveIntensity: 0.78,
      roughness: 0.2,
    }),
  );
  const posBezel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.32, 0.22, 0.022)),
    matObsidian,
  );
  posBezel.position.set(0, 0.22, 0.02);
  posBezel.rotation.x = -0.32;
  nfcStationGroup.add(posBezel);

  const posFace = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.29, 0.195)),
    posScreenMat,
  );
  posFace.position.set(0, 0.223, 0.0325);
  posFace.rotation.x = -0.32;
  nfcStationGroup.add(posFace);

  // Contactless NFC Reader Pad right in front of POS
  const nfcPad = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.14, 0.024, 0.18)),
    matObsidian,
  );
  nfcPad.position.set(0.18, 0.016, 0.09);
  nfcPad.rotation.x = 0.18;
  nfcStationGroup.add(nfcPad);

  const nfcLedMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0.5,
      roughness: 0.2,
    }),
  );
  const nfcLedStrip = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.11, 0.012, 0.018)),
    nfcLedMat,
  );
  nfcLedStrip.position.set(0.18, 0.032, 0.04);
  nfcStationGroup.add(nfcLedStrip);

  // 3 Concentric Animated Emerald Payment Confirmation Rings over NFC Reader
  const nfcRingGeo = registry.track(new THREE.RingGeometry(0.065, 0.092, 24));
  nfcRingGeo.rotateX(-Math.PI / 2);
  const nfcRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < 3; i++) {
    const rMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#34d399'),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const rMesh = new THREE.Mesh(nfcRingGeo, rMat);
    rMesh.position.set(0.18, 0.042 + i * 0.018, 0.09);
    nfcStationGroup.add(rMesh);
    nfcRings.push({ mesh: rMesh, mat: rMat });
  }

  // Compact Thermal Receipt Printer + Animated Sliding Paper Strip
  const printerBody = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.14, 0.11, 0.16)),
    matObsidian,
  );
  printerBody.position.set(-0.24, 0.055, -0.02);
  nfcStationGroup.add(printerBody);

  const receiptTex = createReceiptTexture(registry);
  const receiptMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: receiptTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const receiptStrip = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.082, 0.18)),
    receiptMat,
  );
  receiptStrip.position.set(-0.24, 0.13, 0.02);
  receiptStrip.rotation.x = 0.32;
  nfcStationGroup.add(receiptStrip);

  // Sculpted NFC Counter Guest (3/4 view toward Hero Camera -> bright smiling face clearly visible!)
  const counterGuest = buildSculptedHuman(
    {
      skinHex: '#e1b896',
      hairHex: '#3b2517',
      hairStyle: 'ponytail',
      shirtHex: '#f5efe6',
      jacketHex: '#4a6b56',
      trousersHex: '#2b3b4e',
      shoeHex: '#3d2b20',
      scale: 1.0,
    },
    geo,
    registry,
    sharedMats,
  );
  counterGuest.root.position.set(3.22, 0, -2.20);
  counterGuest.root.rotation.y = -0.92;
  group.add(counterGuest.root);

  // Contactless Emerald-Gold Payment Card in Counter Guest's right hand
  const nfcCardMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: new THREE.Color('#059669'),
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.55,
    }),
  );
  const nfcCard = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.088, 0.008, 0.058)),
    nfcCardMat,
  );
  nfcCard.position.set(0, -0.01, 0.05);
  counterGuest.rightHandMount.add(nfcCard);

  // =========================================================================
  // 3. ANIMATED TRAY-CARRYING FLOOR SERVER
  // =========================================================================
  const floorServer = buildSculptedHuman(
    {
      skinHex: '#e2ba98',
      hairHex: '#201713',
      hairStyle: 'short-wave',
      shirtHex: '#f6f0e8',
      jacketHex: '#2b3038',
      trousersHex: '#212328',
      shoeHex: '#1b1817',
      apronHex: '#7d4a2b',
      apronMode: 'waist-bistro',
      scale: 1.01,
    },
    geo,
    registry,
    sharedMats,
  );
  floorServer.root.position.set(1.46, 0, -1.72);
  group.add(floorServer.root);

  // Sculpted Walnut & Brushed-Brass Serving Tray carried steadily by the Server
  const serverTrayGroup = new THREE.Group();
  serverTrayGroup.position.set(0.04, 1.15, 0.36);
  const trayDeck = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.23, 0.21, 0.02, 20)),
    matWalnut,
  );
  trayDeck.castShadow = true;
  serverTrayGroup.add(trayDeck);

  const trayRim = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.228, 0.011, 6, 20)),
    matBrass,
  );
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.014;
  serverTrayGroup.add(trayRim);

  addCeramicLatteCup(serverTrayGroup, geo, matCeramic, matLatteFoam, -0.085, 0.012, -0.03, 0.96);
  addCeramicLatteCup(serverTrayGroup, geo, matCeramic, matLatteFoam, 0.085, 0.012, 0.04, 0.96);
  const miniMilkJug = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.025, 0.032, 0.068, 10)),
    matBrass,
  );
  miniMilkJug.position.set(0.01, 0.044, -0.095);
  serverTrayGroup.add(miniMilkJug);
  floorServer.root.add(serverTrayGroup);

  const traySteam = createSteamCluster(serverTrayGroup, geo.steamWisp, registry, 4, '#fff7eb');

  // =========================================================================
  // 4. TWO SEATED CAFÉ GUESTS AT SUNLIT OAK TABLE T08 + GLOWING LAPTOP & LATTES
  // =========================================================================
  const tableT08Group = new THREE.Group();
  tableT08Group.position.set(0.45, 0, 1.55);
  group.add(tableT08Group);

  // Seated Guest A (Creative Architect on left -Z chair of T08, facing +Z toward Hero Camera!)
  const seatedGuestA = buildSculptedHuman(
    {
      skinHex: '#e7c4a5',
      hairHex: '#2f1e16',
      hairStyle: 'short-wave',
      shirtHex: '#f6f0e8',
      jacketHex: '#b85c3c',
      trousersHex: '#353942',
      shoeHex: '#3b281c',
      glasses: true,
      seated: true,
      scale: 0.99,
    },
    geo,
    registry,
    sharedMats,
  );
  seatedGuestA.root.position.set(-0.36, 0, -0.68);
  seatedGuestA.root.rotation.y = 0.08;
  tableT08Group.add(seatedGuestA.root);

  // Glowing Aluminum Laptop resting cleanly on Sunlit Oak Table T08 (topY = 0.782)
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(-0.34, 0.784, -0.22);
  laptopGroup.rotation.y = -0.36;

  const laptopBase = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.32, 0.012, 0.22)),
    matSteel,
  );
  laptopBase.position.y = 0.006;
  laptopBase.castShadow = true;
  laptopGroup.add(laptopBase);

  const laptopKeyMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: new THREE.Color('#7dd3fc'),
      emissiveIntensity: 0.45,
      roughness: 0.35,
    }),
  );
  const laptopKeyDeck = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.27, 0.004, 0.13)),
    laptopKeyMat,
  );
  laptopKeyDeck.position.set(0, 0.013, 0.01);
  laptopGroup.add(laptopKeyDeck);

  const laptopLidPivot = new THREE.Group();
  laptopLidPivot.position.set(0, 0.012, 0.105);
  // Positive X tilts open lid cleanly away from Guest A (toward +Z)
  laptopLidPivot.rotation.x = 0.28;
  const laptopLidBack = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.32, 0.21, 0.01)),
    matSteel,
  );
  laptopLidBack.position.set(0, 0.105, 0);
  laptopLidPivot.add(laptopLidBack);

  const laptopLogoEmblem = new THREE.Mesh(
    registry.track(new THREE.CircleGeometry(0.019, 14)),
    registry.track(new THREE.MeshBasicMaterial({ color: '#e0f2fe' })),
  );
  laptopLogoEmblem.position.set(0, 0.11, 0.0065);
  laptopLidPivot.add(laptopLogoEmblem);

  const laptopScreenTex = createLaptopScreenTexture(registry);
  const laptopScreenMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: laptopScreenTex,
      emissive: new THREE.Color('#93c5fd'),
      emissiveMap: laptopScreenTex,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
  );
  const laptopDisplay = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.295, 0.185)),
    laptopScreenMat,
  );
  laptopDisplay.position.set(0, 0.105, -0.006);
  laptopDisplay.rotation.y = Math.PI;
  laptopLidPivot.add(laptopDisplay);

  // Subtle backlit screen aura strip visible on the tabletop from Hero Camera
  const laptopGlowMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  const laptopGlowPool = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.36, 0.26)),
    laptopGlowMat,
  );
  laptopGlowPool.rotation.x = -Math.PI / 2;
  laptopGlowPool.position.set(0, 0.004, -0.02);
  laptopGroup.add(laptopGlowPool, laptopLidPivot);
  tableT08Group.add(laptopGroup);

  // Steaming Ceramic Latte beside Laptop for Seated Guest A
  addCeramicLatteCup(tableT08Group, geo, matCeramic, matLatteFoam, -0.06, 0.782, -0.28, 1.0);
  const guestASteam = createSteamCluster(tableT08Group, geo.steamWisp, registry, 3, '#fff6e8');

  // Seated Guest B (Specialty Coffee Enthusiast on right -Z chair of T08, facing +Z/-X!)
  const seatedGuestB = buildSculptedHuman(
    {
      skinHex: '#dfb591',
      hairHex: '#241812',
      hairStyle: 'bun',
      shirtHex: '#2b3e52',
      jacketHex: '#dfd0ba',
      trousersHex: '#332b26',
      shoeHex: '#422c1e',
      seated: true,
      scale: 0.99,
    },
    geo,
    registry,
    sharedMats,
  );
  seatedGuestB.root.position.set(0.36, 0, -0.68);
  seatedGuestB.root.rotation.y = -0.22;
  tableT08Group.add(seatedGuestB.root);

  // Guest B's Ceramic Latte Cup held in right hand (raises cleanly in Table Service!)
  const guestBCup = addCeramicLatteCup(
    seatedGuestB.rightHandMount,
    geo,
    matCeramic,
    matLatteFoam,
    0,
    -0.02,
    0.04,
    0.96,
  );
  guestBCup.rotation.x = 0.15;
  const guestBSteam = createSteamCluster(tableT08Group, geo.steamWisp, registry, 3, '#fff6e8');

  // =========================================================================
  // 5. ANIMATED COPPER ROASTER DRUM GLOW COLLAR & PICKUP PASS ORDER-READY RING
  // =========================================================================
  // Roaster drum sits inside roasterGroup (6.18, 0, -2.25) at local (0, 1.32, -0.45) => world (6.18, 1.32, -2.70)
  const roasterGlowGroup = new THREE.Group();
  roasterGlowGroup.position.set(6.18, 1.32, -2.70);
  group.add(roasterGlowGroup);

  const drumGlowCollarMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff9436'),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const drumCollarGeo = registry.track(new THREE.TorusGeometry(0.545, 0.028, 8, 28));
  const drumCollarFront = new THREE.Mesh(drumCollarGeo, drumGlowCollarMat);
  drumCollarFront.position.set(0, 0, 0.46);
  const drumCollarBack = new THREE.Mesh(drumCollarGeo, drumGlowCollarMat);
  drumCollarBack.position.set(0, 0, -0.46);
  roasterGlowGroup.add(drumCollarFront, drumCollarBack);

  const emberHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff7c24'),
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const emberHalo = new THREE.Mesh(
    registry.track(new THREE.RingGeometry(0.14, 0.29, 24)),
    emberHaloMat,
  );
  emberHalo.position.set(0, 0, 0.71);
  roasterGlowGroup.add(emberHalo);

  // Order-Ready Pickup Pass Coaster Tray + Concentric Pulsing Rings at ESPRESSO_BAR_PASS_POS
  const pickupPassGroup = new THREE.Group();
  pickupPassGroup.position.set(ESPRESSO_BAR_PASS_POS.x - 0.16, 1.128, -2.74);
  group.add(pickupPassGroup);

  const passBoard = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.36, 0.016, 0.24)),
    matWalnut,
  );
  passBoard.position.y = 0.008;
  pickupPassGroup.add(passBoard);

  addCeramicLatteCup(pickupPassGroup, geo, matCeramic, matLatteFoam, -0.09, 0.016, 0, 0.94);
  addCeramicLatteCup(pickupPassGroup, geo, matCeramic, matLatteFoam, 0.09, 0.016, 0, 0.94);
  const passSteam = createSteamCluster(pickupPassGroup, geo.steamWisp, registry, 3, '#fff6e8');

  const passRingGeo = registry.track(new THREE.RingGeometry(0.18, 0.23, 28));
  passRingGeo.rotateX(-Math.PI / 2);
  const passRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < 2; i++) {
    const mat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(i === 0 ? '#34d399' : '#f0b35a'),
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(passRingGeo, mat);
    mesh.position.y = 0.012 + i * 0.004;
    pickupPassGroup.add(mesh);
    passRings.push({ mesh, mat });
  }

  let lastPosConfirmed = false;
  let lastPosRedrawSec = -1;

  // =========================================================================
  // ZERO-ALLOCATION PER-FRAME LIVING WORLD UPDATE
  // =========================================================================
  const update: LivingRoasteryActorsRig['update'] = ({
    choreography,
    elapsedSec,
    baristaCount,
    rushActive,
    targetTableXZ,
    targetTableRotY,
  }) => {
    const t = elapsedSec;
    const breathFast = Math.sin(t * 2.2);
    const breathSlow = Math.sin(t * 1.55);

    // 1. Head Specialty Barista (Operating Portafilter & Steaming Latte Art Pitcher)
    headBarista.root.position.set(choreography.baristaX, 0, -3.76);
    headBarista.root.rotation.y = choreography.baristaYaw;
    headBarista.torsoPivot.position.y = headBarista.baseTorsoY + breathFast * 0.01;
    headBarista.torsoPivot.rotation.x = 0.05 + choreography.baristaLattePour * 0.06;

    // Expressive nodding & glancing smoothly between espresso cup and counter guest
    headBarista.headPivot.rotation.x =
      0.08 + choreography.baristaLattePour * 0.1 - choreography.baristaGreetNod * 0.12 + Math.sin(t * 2.4) * 0.04;
    headBarista.headPivot.rotation.y =
      choreography.baristaGreetNod * 0.28 - choreography.baristaPortafilterPull * 0.16 + Math.sin(t * 1.1) * 0.08;

    // Left arm locking/pulling portafilter toward brass group head
    const pfSwing = choreography.baristaPortafilterPull;
    headBarista.leftShoulder.rotation.set(-0.55 - pfSwing * 0.45, 0.12, -0.18 - pfSwing * 0.1);
    headBarista.leftElbow.rotation.set(-0.52 - pfSwing * 0.35, 0, 0.15);

    // Right arm lifting & tilting stainless latte art pitcher over ceramic tulip cup
    const pour = choreography.baristaLattePour;
    const pourOsc = Math.sin(t * 3.2) * 0.08 * pour;
    headBarista.rightShoulder.rotation.set(-0.48 - pour * 0.56 + pourOsc, -0.15, 0.16 + pour * 0.14);
    headBarista.rightElbow.rotation.set(-0.62 - pour * 0.48, 0, -0.22 - pour * 0.25);
    pitcherGroup.rotation.set(0.18 + pour * 0.52, 0, -0.12 - pour * 0.35);

    const showMilkStream = pour > 0.48;
    milkRibbon.visible = showMilkStream;
    if (showMilkStream) {
      const mScale = 0.85 + Math.sin(t * 9.0) * 0.18;
      milkRibbon.scale.set(mScale, 1.08, mScale);
    }

    // Keep bar countertop cup subtly nestled near barista's right pour spot
    barLatteCup.position.set(choreography.baristaX + 0.12, 1.125, -2.96);

    animateSteamCluster(
      baristaSteam,
      t,
      0.56 + choreography.baristaSteamBoost * 1.4 + (rushActive ? 0.2 : 0),
      choreography.baristaX + 0.12,
      1.21,
      -2.96,
      0.86 + choreography.baristaSteamBoost * 0.7,
      1.22 + choreography.baristaLattePour * 0.45,
    );

    // Dynamic Assistant Baristas (#2..#5) synced to baristaCount stepper
    const visibleAssistants = Math.max(0, Math.min(assistantBaristas.length, Math.round(baristaCount) - 1));
    const pace = 1.45 + (rushActive ? 0.95 : 0);
    for (let i = 0; i < assistantBaristas.length; i++) {
      const a = assistantBaristas[i];
      const active = i < visibleAssistants;
      a.rig.root.visible = active;
      if (!active) continue;

      const phaseOff = i * 1.75;
      a.rig.root.position.set(
        a.baseX + Math.sin(t * pace * 0.55 + phaseOff) * 0.14,
        0,
        a.baseZ + Math.cos(t * pace * 0.45 + phaseOff) * 0.04,
      );
      a.rig.root.rotation.y = Math.sin(t * pace * 0.5 + phaseOff) * 0.2;
      a.rig.torsoPivot.position.y = a.rig.baseTorsoY + Math.sin(t * 2.1 + phaseOff) * 0.008;
      a.rig.headPivot.rotation.y = Math.sin(t * 1.2 + phaseOff) * 0.18;
      a.rig.headPivot.rotation.x = 0.06 + Math.sin(t * 1.7 + phaseOff) * 0.05;
      a.rig.leftShoulder.rotation.set(-0.55 + Math.sin(t * pace + phaseOff) * 0.22, 0, -0.14);
      a.rig.leftElbow.rotation.set(-0.65, 0, 0);
      a.rig.rightShoulder.rotation.set(-0.55 + Math.cos(t * pace + phaseOff) * 0.24, 0, 0.14);
      a.rig.rightElbow.rotation.set(-0.7, 0, 0);
    }

    // 2. NFC Counter Guest + Emerald Payment Confirmation Rings + Receipt Print
    const gp = choreography.counterGuestPose;
    counterGuest.root.position.set(gp.x, 0, gp.z);
    counterGuest.root.rotation.y = gp.yaw;
    counterGuest.torsoPivot.position.y =
      counterGuest.baseTorsoY + Math.abs(Math.sin(t * 5.2)) * 0.018 * choreography.counterGuestWalkSpeed + breathSlow * 0.008;

    const guestStride = Math.sin(t * 5.2) * 0.34 * choreography.counterGuestWalkSpeed;
    counterGuest.leftHip.rotation.x = guestStride;
    counterGuest.rightHip.rotation.x = -guestStride;

    const tap = choreography.nfcTapReach;
    counterGuest.torsoPivot.rotation.x = 0.04 + tap * 0.12;
    counterGuest.headPivot.rotation.x = 0.08 + tap * 0.1 + Math.sin(t * 1.8) * 0.04;
    counterGuest.headPivot.rotation.y = -0.18 + tap * 0.14;

    counterGuest.leftShoulder.rotation.set(-0.18 - guestStride * 0.4, 0, -0.12);
    counterGuest.leftElbow.rotation.set(-0.32, 0, 0);

    // Right arm reaches contactless payment card smoothly over POS NFC reader
    counterGuest.rightShoulder.rotation.set(-0.34 - tap * 0.88, -0.15 - tap * 0.18, 0.12);
    counterGuest.rightElbow.rotation.set(-0.42 - tap * 0.45, 0, -0.14);
    nfcCardMat.emissiveIntensity = 0.25 + choreography.nfcConfirmPulse * 0.95;

    // POS Terminal Screen + Concentric Emerald Payment Confirmation Rings + Receipt Strip
    const confirmed = choreography.phase === 'nfc-rush' || choreography.nfcConfirmPulse > 0.45;
    if (confirmed !== lastPosConfirmed || (confirmed && t - lastPosRedrawSec > 0.18)) {
      posScreenBundle.draw(confirmed, choreography.nfcConfirmPulse);
      lastPosConfirmed = confirmed;
      lastPosRedrawSec = t;
    }
    posScreenMat.emissiveIntensity = confirmed ? 0.95 + choreography.nfcConfirmPulse * 0.35 : 0.68;
    nfcLedMat.emissiveIntensity = 0.35 + choreography.nfcConfirmPulse * 1.8;

    for (let i = 0; i < nfcRings.length; i++) {
      const ring = nfcRings[i];
      if (choreography.nfcConfirmPulse < 0.25) {
        ring.mat.opacity = 0;
        continue;
      }
      const wave = (t * 1.35 + i / nfcRings.length) % 1;
      const sc = 0.85 + wave * 2.85;
      ring.mesh.scale.set(sc, sc, sc);
      ring.mat.opacity = (1 - wave) * choreography.nfcConfirmPulse * 0.88;
    }

    // Thermal paper receipt smoothly printing out of the counter printer
    const rLen = Math.max(0.08, choreography.receiptPrintProgress);
    receiptStrip.scale.set(1, rLen, 1);
    receiptStrip.position.y = 0.105 + rLen * 0.085;
    receiptStrip.position.z = 0.015 + rLen * 0.032;

    // 3. Tray-Carrying Floor Server gliding smoothly between Bar Pickup Pass & Table T08
    const sp = choreography.serverPose;
    const walkS = choreography.serverWalkSpeed;
    floorServer.root.position.set(sp.x, 0, sp.z);
    floorServer.root.rotation.y = sp.yaw;

    const serverStride = Math.sin(t * 5.6) * 0.38 * walkS;
    floorServer.leftHip.rotation.x = serverStride;
    floorServer.rightHip.rotation.x = -serverStride;
    floorServer.torsoPivot.position.y =
      floorServer.baseTorsoY + Math.abs(Math.sin(t * 5.6)) * 0.016 * walkS + breathSlow * 0.007;
    floorServer.torsoPivot.rotation.x = 0.04 + choreography.serverTrayServeTilt * 0.12;
    floorServer.headPivot.rotation.x = 0.04 + choreography.serverTrayServeTilt * 0.1;
    floorServer.headPivot.rotation.y = Math.sin(t * 1.3) * 0.12;

    // Both arms cradle the steady walnut-brass espresso tray cleanly at chest level
    const serveDip = choreography.serverTrayServeTilt;
    floorServer.leftShoulder.rotation.set(-0.56 - serveDip * 0.16, 0.14, -0.14);
    floorServer.leftElbow.rotation.set(-0.88 + serveDip * 0.14, 0, 0.18);
    floorServer.rightShoulder.rotation.set(-0.56 - serveDip * 0.16, -0.14, 0.14);
    floorServer.rightElbow.rotation.set(-0.88 + serveDip * 0.14, 0, -0.18);

    serverTrayGroup.position.set(
      0,
      1.13 - serveDip * 0.08 + Math.abs(Math.sin(t * 5.6)) * 0.008 * walkS,
      0.34 + serveDip * 0.12,
    );
    serverTrayGroup.rotation.x = serveDip * 0.05;

    animateSteamCluster(traySteam, t, 0.58 + serveDip * 0.35, 0, 0.095, 0, 0.44, 0.72);

    // 4. Two Seated Café Guests at Sunlit Oak Table T08 (dynamically follows T08!)
    tableT08Group.position.set(targetTableXZ.x, 0, targetTableXZ.z);
    tableT08Group.rotation.y = targetTableRotY;

    // Seated Guest A typing smoothly on glowing laptop
    const typeVig = choreography.seatedGuestLaptopType;
    seatedGuestA.torsoPivot.position.y = seatedGuestA.baseTorsoY + breathSlow * 0.007;
    seatedGuestA.torsoPivot.rotation.x = 0.08 + typeVig * 0.04;
    seatedGuestA.headPivot.rotation.x = 0.18 - choreography.seatedGuestCupRaise * 0.1 + Math.sin(t * 1.5) * 0.04;
    seatedGuestA.headPivot.rotation.y = -0.12 + choreography.seatedGuestCupRaise * 0.32 + Math.sin(t * 0.8) * 0.08;

    const fingerL = Math.sin(t * 8.5) * 0.05 * typeVig;
    const fingerR = Math.cos(t * 9.2) * 0.05 * typeVig;
    seatedGuestA.leftShoulder.rotation.set(-0.56 + fingerL, 0.12, -0.12);
    seatedGuestA.leftElbow.rotation.set(-0.78 - fingerL * 1.2, 0, 0.16);
    seatedGuestA.rightShoulder.rotation.set(-0.56 + fingerR, -0.12, 0.12);
    seatedGuestA.rightElbow.rotation.set(-0.78 - fingerR * 1.2, 0, -0.16);
    laptopScreenMat.emissiveIntensity = 0.78 + Math.sin(t * 3.0) * 0.1;
    laptopGlowMat.opacity = 0.2 + Math.sin(t * 3.0) * 0.04;

    animateSteamCluster(guestASteam, t, 0.48, -0.06, 0.87, -0.28, 0.38, 0.65);

    // Seated Guest B conversing warmly & raising steaming ceramic latte cup in Table Service!
    const raise = choreography.seatedGuestCupRaise;
    seatedGuestB.torsoPivot.position.y = seatedGuestB.baseTorsoY + breathFast * 0.007;
    seatedGuestB.torsoPivot.rotation.x = 0.04 - raise * 0.04;
    seatedGuestB.headPivot.rotation.x = 0.04 - raise * 0.06 + Math.sin(t * 1.7 + 0.8) * 0.04;
    seatedGuestB.headPivot.rotation.y = -0.26 + raise * 0.42 + Math.sin(t * 0.95) * 0.1;

    seatedGuestB.leftShoulder.rotation.set(-0.46, 0.14, -0.14);
    seatedGuestB.leftElbow.rotation.set(-0.76, 0, 0.18);
    // Smooth latte cup raise toward joyful sip/toast
    seatedGuestB.rightShoulder.rotation.set(-0.54 - raise * 0.46, -0.18, 0.14 + raise * 0.08);
    seatedGuestB.rightElbow.rotation.set(-0.78 - raise * 0.48, 0, -0.22);

    animateSteamCluster(
      guestBSteam,
      t,
      0.52 + raise * 0.35,
      0.32,
      0.92 + raise * 0.18,
      -0.36,
      0.42,
      0.68,
    );

    // 5. Animated Copper Roastery Drum Warm Convection Glow & Pickup Pass Order-Ready Pulse Ring
    const drumGlow = choreography.roasterDrumGlow;
    drumGlowCollarMat.opacity = 0.18 + drumGlow * 0.56;
    emberHaloMat.opacity = 0.22 + drumGlow * 0.62;
    const haloScale = 0.94 + drumGlow * 0.24 + Math.sin(t * 6.5) * 0.05;
    emberHalo.scale.set(haloScale, haloScale, 1);

    const passPulse = choreography.pickupPassPulse;
    for (let i = 0; i < passRings.length; i++) {
      const pr = passRings[i];
      const wave = (t * 0.95 + i * 0.5) % 1;
      const sc = 0.85 + wave * 1.45;
      pr.mesh.scale.set(sc, sc, sc);
      pr.mat.opacity = (1 - wave) * passPulse * 0.72;
    }
    animateSteamCluster(passSteam, t, 0.45 + passPulse * 0.45, 0, 0.095, 0, 0.44, 0.68);
  };

  return {
    group,
    update,
  };
}
