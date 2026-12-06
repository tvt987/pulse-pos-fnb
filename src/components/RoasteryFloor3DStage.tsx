import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Bell,
  Camera,
  Coffee,
  Compass,
  CreditCard,
  Flame,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Sunset,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  Currency,
  InventoryItem,
  KdsTicket,
  Language,
  TableSlot,
} from '../types/pos';
import {
  HoverCalloutManager,
  SectionPlaneController,
  SkyDiurnalPMREM,
  StudioStageRuntime,
  dampValue,
  dampVector3,
  updateInteriorParallaxUniforms,
  updateSkyUniforms,
  updateVolumetricSteamUniforms,
  type CalloutAnchor,
  type ProjectedCalloutPin,
} from '../graphics';
import {
  ESPRESSO_BAR_PASS_POS,
  MAX_ROASTERY_BARISTAS,
  MIN_ROASTERY_BARISTAS,
  createOrderTicketArc,
  deriveRoasteryTables,
  getCameraPreset,
  getLimitedPastryStock,
  sampleQuadraticBezier3D,
  type CameraMode,
  type QuickFireSkuKey,
  type RoasteryTableNode,
} from '../engines/roastery3dEngine';
import {
  buildRoasteryFlagshipScene,
  drawLiveKdsScreen,
  type RoasterySceneRig,
} from '../engines/roasterySceneBuilder';
import {
  ROASTERY_ACTIVITY_PHASES,
  createRoasteryDirectorState,
  evaluateRoasteryChoreography,
  getRoasteryPhaseMeta,
  selectRoasteryActivityPhase,
  stepRoasteryDirector,
  toggleRoasteryAutoCycle,
  type RoasteryActivityPhaseId,
  type RoasteryDirectorState,
} from '../engines/roasteryActivityDirector';
import {
  ROASTERY_TOUR_STOPS,
  createRoasteryTourState,
  evaluateRoasteryTourInto,
  getRoasteryTourStop,
  stepRoasteryTour,
  stopRoasteryTour,
  toggleRoasteryTour,
  type MutableTourCameraTarget,
  type RoasteryTourState,
} from '../engines/roasteryTourEngine';
import { RoasteryAudioFoleyEngine } from '../engines/roasteryAudioFoley';
import { formatMoney } from '../engines/pricingEngine';
import {
  WAVE9_STAGE_CONTROL_EVENT,
  type Wave9StageControlDetail,
} from '../engines/wave9Studio';

export interface RoasteryFloor3DStageProps {
  language: Language;
  currency: Currency;
  tables: TableSlot[];
  kdsTickets: KdsTicket[];
  inventory: InventoryItem[];
  selectedTableId: string;
  nowMs: number;
  diurnalHour: number;
  onDiurnalHourChange: (hour: number) => void;
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  baristaCount: number;
  onBaristaCountChange: (count: number) => void;
  rushActive: boolean;
  onToggleRush: () => void;
  utilizationPct: number;
  waitTimeSec: number;
  isQueueOverloaded: boolean;
  extractionBar: number;
  extractionYieldPct: number;
  darcyZone: 'UNDER_EXTRACTED' | 'SCA_SWEET_SPOT' | 'OVER_EXTRACTED';
  onSelectTable: (tableId: string) => void;
  onFireQuickOrder: (tableId: string, skuKey: QuickFireSkuKey) => boolean;
  onTriggerRushBurst: () => number;
  onBumpNextKds: () => string | null;
}

const ARC_POOL_SIZE = 4;
const ARC_SEGMENTS = 24;

interface PooledTicketArc {
  active: boolean;
  startSec: number;
  durationSec: number;
  start: THREE.Vector3;
  control: THREE.Vector3;
  end: THREE.Vector3;
  line: THREE.Line;
  linePosAttr: THREE.BufferAttribute;
  shuttle: THREE.Mesh;
  ripple: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
}

function formatShiftClock(hours: number): string {
  const normalized = ((hours % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const RoasteryFloor3DStage = memo(function RoasteryFloor3DStage({
  language,
  currency,
  tables,
  kdsTickets,
  inventory,
  selectedTableId,
  nowMs,
  diurnalHour,
  onDiurnalHourChange,
  cameraMode,
  onCameraModeChange,
  baristaCount,
  onBaristaCountChange,
  rushActive,
  onToggleRush,
  utilizationPct,
  waitTimeSec,
  isQueueOverloaded,
  extractionBar,
  extractionYieldPct,
  darcyZone,
  onSelectTable,
  onFireQuickOrder,
  onTriggerRushBurst,
  onBumpNextKds,
}: RoasteryFloor3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const foleyRef = useRef<RoasteryAudioFoleyEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const [localDiurnalHour, setLocalDiurnalHour] = useState(diurnalHour);
  const [calloutPins, setCalloutPins] = useState<ProjectedCalloutPin[]>([]);
  const [renderTierLabel, setRenderTierLabel] = useState<string>('3D');
  const [activePhase, setActivePhase] = useState<RoasteryActivityPhaseId>('morning-roast');
  const [autoCycle, setAutoCycle] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopIndex, setTourStopIndex] = useState<number>(0);

  useEffect(() => {
    setLocalDiurnalHour(diurnalHour);
  }, [diurnalHour]);

  const tableNodes = useMemo(
    () => deriveRoasteryTables(tables, kdsTickets, nowMs, rushActive, utilizationPct),
    [tables, kdsTickets, nowMs, rushActive, utilizationPct],
  );

  const tableCoordsSig = useMemo(
    () => tableNodes.map((n) => `${n.id}:${n.position.x.toFixed(2)}:${n.position.z.toFixed(2)}:${n.rotationY.toFixed(2)}`).join('|'),
    [tableNodes],
  );

  const tableVisualSig = useMemo(
    () =>
      `${selectedTableId}|` +
      tableNodes
        .map((n) => `${n.id}:${n.position.x.toFixed(2)}:${n.position.z.toFixed(2)}:${n.rotationY.toFixed(2)}:${n.state}:${n.glowColorHex}:${n.activeItemCount > 0 ? 1 : 0}`)
        .join('|'),
    [tableNodes, selectedTableId],
  );

  const pastryStock = useMemo(
    () => getLimitedPastryStock(inventory),
    [inventory],
  );

  const activeKdsCount = useMemo(
    () => kdsTickets.filter((t) => t.status !== 'served').length,
    [kdsTickets],
  );

  // Live mutable ref synced into WebGL frame loop without remounting context
  const liveRef = useRef({
    tableNodes,
    selectedTableId,
    hoveredTableId: null as string | null,
    kdsTickets,
    diurnalHour: localDiurnalHour,
    cameraMode,
    baristaCount,
    rushActive,
    utilizationPct,
    waitTimeSec,
    extractionBar,
    pastryRemaining: pastryStock.remaining,
    paused,
    language,
    currency,
    kdsFlash: 0,
    prevTicketCount: kdsTickets.length,
    lastAmbientArcSec: 0,
    cameraSnapPending: true,
    directorState: createRoasteryDirectorState('morning-roast', true) as RoasteryDirectorState,
    tourState: createRoasteryTourState(false) as RoasteryTourState,
    onSelectTable,
  });

  liveRef.current.tableNodes = tableNodes;
  liveRef.current.selectedTableId = selectedTableId;
  liveRef.current.kdsTickets = kdsTickets;
  liveRef.current.diurnalHour = localDiurnalHour;
  liveRef.current.cameraMode = cameraMode;
  liveRef.current.baristaCount = baristaCount;
  liveRef.current.rushActive = rushActive;
  liveRef.current.utilizationPct = utilizationPct;
  liveRef.current.waitTimeSec = waitTimeSec;
  liveRef.current.extractionBar = extractionBar;
  liveRef.current.pastryRemaining = pastryStock.remaining;
  liveRef.current.paused = paused;
  liveRef.current.language = language;
  liveRef.current.currency = currency;
  liveRef.current.onSelectTable = onSelectTable;

  // Command handle ref for launching arcs & invalidating shadows from React handlers
  const stageApiRef = useRef<{
    launchArc: (tableId: string, colorHex?: string) => void;
    snapCamera: (mode: CameraMode) => void;
    invalidateShadows: () => void;
    requestImmediateFrame: () => void;
    syncTableMeshes: (coordsChanged: boolean) => void;
    redrawKds: (flash?: number) => void;
    clearCutawayForTour: () => void;
  } | null>(null);

  // Opt-In Procedural Web Audio Roastery Foley (muted by default; auto-silenced on hidden/Docs/modal/pause)
  const audioPauseFlagsRef = useRef({
    hidden: typeof document !== 'undefined' ? document.hidden : false,
    external: false,
    stagePaused: false,
  });

  useEffect(() => {
    const foley = new RoasteryAudioFoleyEngine();
    foleyRef.current = foley;

    const syncPause = () => {
      const f = audioPauseFlagsRef.current;
      foley.setLifecyclePaused(f.hidden || f.external || f.stagePaused);
    };

    const onVisibility = () => {
      audioPauseFlagsRef.current.hidden = document.hidden;
      syncPause();
    };

    const onExternalPause = (ev: Event) => {
      const detail = (ev as CustomEvent<boolean | { paused?: boolean }>).detail;
      audioPauseFlagsRef.current.external =
        typeof detail === 'boolean'
          ? detail
          : typeof detail === 'object' && detail !== null && typeof detail.paused === 'boolean'
            ? detail.paused
            : Boolean(detail);
      syncPause();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
    syncPause();

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
      foley.dispose();
      foleyRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioPauseFlagsRef.current.stagePaused = paused;
    const f = audioPauseFlagsRef.current;
    foleyRef.current?.setLifecyclePaused(f.hidden || f.external || f.stagePaused);
  }, [paused]);

  // Trigger camera glide whenever cameraMode prop changes
  useEffect(() => {
    stageApiRef.current?.snapCamera(cameraMode);
    stageApiRef.current?.requestImmediateFrame();
  }, [cameraMode]);

  const prevCoordsSigRef = useRef(tableCoordsSig);
  // Sync 3D InstancedMesh tables ONLY when floorplan coordinates, visual state, or selection actually change
  useEffect(() => {
    const coordsChanged = prevCoordsSigRef.current !== tableCoordsSig;
    prevCoordsSigRef.current = tableCoordsSig;
    stageApiRef.current?.syncTableMeshes(coordsChanged);
  }, [tableVisualSig, tableCoordsSig]);

  // Refresh KDS canvas & launch brass-amber ticket arc whenever KDS readout or tickets change
  const kdsVisualSig = useMemo(
    () =>
      `${Math.round(utilizationPct)}:${Math.round(waitTimeSec)}:${extractionBar.toFixed(1)}:${rushActive ? 1 : 0}|` +
      kdsTickets
        .filter((t) => t.status !== 'served')
        .slice(0, 3)
        .map((t) => `${t.id}:${t.status}:${t.priority}`)
        .join(','),
    [kdsTickets, utilizationPct, waitTimeSec, extractionBar, rushActive],
  );

  useEffect(() => {
    const prev = liveRef.current.prevTicketCount;
    if (kdsTickets.length > prev) {
      const newest = kdsTickets[0];
      if (newest && newest.tableId) {
        stageApiRef.current?.launchArc(newest.tableId, '#f0b35a');
      }
      stageApiRef.current?.redrawKds(0.9);
    } else {
      stageApiRef.current?.redrawKds(0);
    }
    liveRef.current.prevTicketCount = kdsTickets.length;
  }, [kdsTickets.length, kdsVisualSig]);

  // Coalesce shadow map invalidation after diurnal hour settles (prevents rebaking shadow map on every slider tick!)
  useEffect(() => {
    stageApiRef.current?.requestImmediateFrame();
    const timer = window.setTimeout(() => {
      stageApiRef.current?.invalidateShadows();
      stageApiRef.current?.requestImmediateFrame();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [localDiurnalHour]);

  // Keyboard shortcuts (Space: pause, R: reset camera)
  useEffect(() => {
    const onControl = (ev: Event) => {
      const action = (ev as CustomEvent<Wave9StageControlDetail>).detail?.action;
      if (action === 'toggle-pause') {
        setPaused((p) => !p);
      } else if (action === 'reset-camera') {
        liveRef.current.tourState = stopRoasteryTour(liveRef.current.tourState);
        setTourActive(false);
        onCameraModeChange('overview');
        stageApiRef.current?.snapCamera('overview');
      }
    };
    window.addEventListener(WAVE9_STAGE_CONTROL_EVENT, onControl);
    return () => window.removeEventListener(WAVE9_STAGE_CONTROL_EVENT, onControl);
  }, [onCameraModeChange]);

  // Mount persistent AAA WebGL StudioStageRuntime (NEVER unmounts on tab switch!)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const initialPreset = getCameraPreset(liveRef.current.cameraMode);
    const rect = container.getBoundingClientRect();
    const aspect = Math.max(0.5, (rect.width || 1080) / Math.max(1, rect.height || 720));
    const camera = new THREE.PerspectiveCamera(initialPreset.fov, aspect, 0.12, 160);
    camera.position.set(initialPreset.position.x, initialPreset.position.y, initialPreset.position.z);

    const runtime = new StudioStageRuntime({
      container,
      scene,
      camera,
      hasRaycast: true,
      enablePostBloomOnHighGpu: true,
      bloomOptions: { strength: 0.22, radius: 0.4, threshold: 1.08, resolutionScale: 0.5 },
      swiftshaderMinFrameIntervalMs: 145,
      swiftshaderMaxDpr: 0.78,
    });
    setRenderTierLabel(runtime.renderTier === 'high-gpu' ? 'GPU 60FPS' : 'SW-AA');

    const controls = new OrbitControls(camera, runtime.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.enableZoom = false;
    controls.minDistance = 3.8;
    controls.maxDistance = 19.5;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.475;
    controls.target.set(initialPreset.target.x, initialPreset.target.y, initialPreset.target.z);
    controls.update();

    const diurnalPmrem = new SkyDiurnalPMREM(runtime.renderer);
    const sectionController = new SectionPlaneController(6.0);
    const calloutManager = new HoverCalloutManager();

    const rig: RoasterySceneRig = buildRoasteryFlagshipScene({
      scene,
      registry: runtime.registry,
      sectionController,
      shadowMapSize: runtime.tierProfile.shadowMapSize,
    });

    // Initial table sync & KDS canvas paint
    rig.syncTables(liveRef.current.tableNodes, liveRef.current.selectedTableId);
    drawLiveKdsScreen(
      rig.kdsCanvas,
      liveRef.current.kdsTickets,
      liveRef.current.utilizationPct,
      liveRef.current.waitTimeSec,
      liveRef.current.extractionBar,
      liveRef.current.rushActive,
      0,
    );
    rig.kdsTexture.needsUpdate = true;

    // Pre-allocated Brass-Amber Parabolic Ticket Arc Pool (ZERO per-frame allocations!)
    const arcPool: PooledTicketArc[] = [];
    const shuttleGeo = runtime.registry.track(new THREE.OctahedronGeometry(0.11, 0));
    const rippleGeo = runtime.registry.track(new THREE.RingGeometry(0.14, 0.24, 20));
    rippleGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < ARC_POOL_SIZE; i++) {
      const positions = new Float32Array((ARC_SEGMENTS + 1) * 3);
      const lineGeo = runtime.registry.track(new THREE.BufferGeometry());
      const linePosAttr = new THREE.BufferAttribute(positions, 3);
      lineGeo.setAttribute('position', linePosAttr);
      const lineMat = runtime.registry.track(
        new THREE.LineBasicMaterial({
          color: new THREE.Color('#f0b35a'),
          transparent: true,
          opacity: 0.92,
        }),
      );
      const line = new THREE.Line(lineGeo, lineMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);

      const shuttleMat = runtime.registry.track(
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd38a') }),
      );
      const shuttle = new THREE.Mesh(shuttleGeo, shuttleMat);
      shuttle.visible = false;
      scene.add(shuttle);

      const rippleMat = runtime.registry.track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#f0b35a'),
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ripple = new THREE.Mesh(rippleGeo, rippleMat);
      ripple.position.set(ESPRESSO_BAR_PASS_POS.x, ESPRESSO_BAR_PASS_POS.y + 0.03, ESPRESSO_BAR_PASS_POS.z);
      ripple.visible = false;
      scene.add(ripple);

      arcPool.push({
        active: false,
        startSec: 0,
        durationSec: 1.55,
        start: new THREE.Vector3(),
        control: new THREE.Vector3(),
        end: new THREE.Vector3(),
        line,
        linePosAttr,
        shuttle,
        ripple,
        rippleMat,
      });
    }

    let simElapsedSec = 0;
    let nextArcCursor = 0;

    const launchArc = (tableId: string, colorHex = '#f0b35a'): void => {
      const node =
        liveRef.current.tableNodes.find((n: RoasteryTableNode) => n.id === tableId) ??
        liveRef.current.tableNodes[0];
      if (!node) return;
      const spec = createOrderTicketArc({
        id: `arc-${nextArcCursor}`,
        orderCode: tableId,
        tableId: node.id,
        sku: 'ESPRESSO',
        itemLabel: node.code,
        category: 'coffee',
        createdAtSec: simElapsedSec,
      });
      // Anchor start cleanly to the live dragged table position!
      const startPt = { x: node.position.x, y: node.archetype === 'tasting-bar' ? 1.16 : 0.94, z: node.position.z };
      const controlPt = {
        x: (startPt.x + spec.end.x) * 0.5 + (startPt.x >= 0 ? 0.35 : -0.35),
        y: spec.control.y,
        z: (startPt.z + spec.end.z) * 0.5 + 0.3,
      };
      const slot = arcPool[nextArcCursor % ARC_POOL_SIZE];
      nextArcCursor += 1;

      slot.active = true;
      slot.startSec = simElapsedSec;
      slot.durationSec = 1.65;
      slot.start.set(startPt.x, startPt.y, startPt.z);
      slot.control.set(controlPt.x, controlPt.y, controlPt.z);
      slot.end.set(spec.end.x, spec.end.y, spec.end.z);

      (slot.line.material as THREE.LineBasicMaterial).color.set(colorHex);
      slot.rippleMat.color.set(colorHex);

      // Bake static parabolic ribbon points once per launch (zero per-frame work!)
      for (let s = 0; s <= ARC_SEGMENTS; s++) {
        const pt = sampleQuadraticBezier3D(startPt, controlPt, spec.end, s / ARC_SEGMENTS);
        slot.linePosAttr.setXYZ(s, pt.x, pt.y, pt.z);
      }
      slot.linePosAttr.needsUpdate = true;
      slot.line.visible = true;
      slot.shuttle.visible = true;
      slot.ripple.visible = false;
    };

    // Camera transition targets (reusable Vector3s, ZERO rAF allocs)
    const desiredCamPos = new THREE.Vector3(
      initialPreset.position.x,
      initialPreset.position.y,
      initialPreset.position.z,
    );
    const desiredTarget = new THREE.Vector3(
      initialPreset.target.x,
      initialPreset.target.y,
      initialPreset.target.z,
    );
    let desiredFov = initialPreset.fov;
    let cameraTransitioning = false;

    const snapCamera = (mode: CameraMode): void => {
      liveRef.current.tourState = stopRoasteryTour(liveRef.current.tourState);
      startTransition(() => setTourActive(false));
      const preset = getCameraPreset(mode);
      desiredCamPos.set(preset.position.x, preset.position.y, preset.position.z);
      desiredTarget.set(preset.target.x, preset.target.y, preset.target.z);
      desiredFov = preset.fov;
      cameraTransitioning = true;
      sectionController.setCutaway(mode === 'floorplan' ? 2.65 : null, null);
      runtime.invalidateShadows();
    };

    const onControlStart = (): void => {
      cameraTransitioning = false;
      if (liveRef.current.tourState.active) {
        liveRef.current.tourState = stopRoasteryTour(liveRef.current.tourState);
        startTransition(() => setTourActive(false));
      }
    };
    controls.addEventListener('start', onControlStart);

    // Expose safe control hooks to React effects/handlers
    stageApiRef.current = {
      launchArc,
      snapCamera,
      invalidateShadows: () => runtime.invalidateShadows(),
      requestImmediateFrame: () => runtime.requestImmediateFrame(),
      clearCutawayForTour: () => {
        cameraTransitioning = false;
        sectionController.setCutaway(null, null);
        runtime.invalidateShadows();
      },
      syncTableMeshes: (coordsChanged: boolean) => {
        rig.syncTables(liveRef.current.tableNodes, liveRef.current.selectedTableId);
        if (coordsChanged) {
          runtime.invalidateShadows();
        }
      },
      redrawKds: (flash = 0) => {
        liveRef.current.kdsFlash = Math.max(liveRef.current.kdsFlash, flash);
        drawLiveKdsScreen(
          rig.kdsCanvas,
          liveRef.current.kdsTickets,
          liveRef.current.utilizationPct,
          liveRef.current.waitTimeSec,
          liveRef.current.extractionBar,
          liveRef.current.rushActive,
          liveRef.current.kdsFlash,
        );
        rig.kdsTexture.needsUpdate = true;
      },
    };

    // Direct 3D table raycasting (throttled <= 25Hz, skipped during orbit drag, cached rect, zero setState!)
    const dom = runtime.renderer.domElement;
    let downX = 0;
    let downY = 0;
    let isPointerDown = false;
    let pointerInside = false;
    let lastRaycastMs = 0;
    let cachedRect: DOMRect | null = null;
    let cachedRectMs = 0;

    const getCanvasRect = (nowMs: number): DOMRect => {
      if (!cachedRect || nowMs - cachedRectMs > 250) {
        cachedRect = dom.getBoundingClientRect();
        cachedRectMs = nowMs;
      }
      return cachedRect;
    };

    const pickTableAtClient = (clientX: number, clientY: number, nowMs: number): string | null => {
      const box = getCanvasRect(nowMs);
      if (box.width < 2 || box.height < 2) return null;
      const ndcX = ((clientX - box.left) / box.width) * 2 - 1;
      const ndcY = -((clientY - box.top) / box.height) * 2 + 1;
      runtime.scratch.vec2A.set(ndcX, ndcY);
      runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, camera);
      const hits = runtime.scratch.raycaster.intersectObject(rig.tableHitMesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        return rig.getTableIdByHitInstance(hits[0].instanceId);
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent): void => {
      pointerInside = true;
      if (isPointerDown) {
        return;
      }
      const nowMs = performance.now();
      if (nowMs - lastRaycastMs < 45) {
        return;
      }
      lastRaycastMs = nowMs;
      const hitId = pickTableAtClient(e.clientX, e.clientY, nowMs);
      if (hitId !== liveRef.current.hoveredTableId) {
        liveRef.current.hoveredTableId = hitId;
        dom.style.cursor = hitId ? 'pointer' : 'grab';
      }
    };

    const handlePointerLeave = (): void => {
      pointerInside = false;
      isPointerDown = false;
      dom.style.cursor = 'default';
      liveRef.current.hoveredTableId = null;
    };

    const handlePointerDown = (e: PointerEvent): void => {
      isPointerDown = true;
      downX = e.clientX;
      downY = e.clientY;
      dom.style.cursor = 'grabbing';
    };

    const handlePointerUp = (e: PointerEvent): void => {
      isPointerDown = false;
      dom.style.cursor = liveRef.current.hoveredTableId ? 'pointer' : 'grab';
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
      const hitId = pickTableAtClient(e.clientX, e.clientY, performance.now());
      if (hitId) {
        startTransition(() => liveRef.current.onSelectTable(hitId));
        launchArc(hitId, '#f0b35a');
        foleyRef.current?.playCupClink();
      }
    };

    dom.addEventListener('pointermove', handlePointerMove);
    dom.addEventListener('pointerleave', handlePointerLeave);
    dom.addEventListener('pointerdown', handlePointerDown);
    const wheelZoomOffset = new THREE.Vector3();
    const handleWheel = (e: WheelEvent): void => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      cameraTransitioning = false;
      if (liveRef.current.tourState.active) {
        liveRef.current.tourState = stopRoasteryTour(liveRef.current.tourState);
        startTransition(() => setTourActive(false));
      }
      wheelZoomOffset.copy(camera.position).sub(controls.target);
      const curDist = wheelZoomOffset.length();
      const nextDist = THREE.MathUtils.clamp(curDist * (1 + e.deltaY * 0.0012), controls.minDistance, controls.maxDistance);
      wheelZoomOffset.setLength(nextDist);
      camera.position.copy(controls.target).add(wheelZoomOffset);
    };

    dom.addEventListener('pointerup', handlePointerUp);
    dom.addEventListener('wheel', handleWheel, { passive: false });

    // Callout throttling state (prevents unneeded React re-renders)
    let calloutAccum = 0;
    let lastCalloutSig = '';
    const anchorsScratch: CalloutAnchor[] = [];

    // Pre-allocated scratch target for dynamic T08 oak table anchoring & Guided Tour (ZERO per-frame allocs!)
    const t08PosScratch = { x: 0.45, z: 1.55 };
    const tourScratch: MutableTourCameraTarget = {
      stopIndex: 0,
      stopId: 'probat-roaster',
      linkedPhase: 'morning-roast',
      stopProgress: 0,
      totalProgress: 0,
      posX: initialPreset.position.x,
      posY: initialPreset.position.y,
      posZ: initialPreset.position.z,
      targetX: initialPreset.target.x,
      targetY: initialPreset.target.y,
      targetZ: initialPreset.target.z,
      fov: initialPreset.fov,
    };
    const tourCamPosVec = new THREE.Vector3();
    const tourTargetVec = new THREE.Vector3();
    let foleyAccum = 0;

    // Apply initial lighting & sculpted Living World actor poses synchronously before first frame
    let cachedAtm = diurnalPmrem.applyToScene(
      scene,
      runtime.renderer,
      liveRef.current.diurnalHour,
      'summer',
    );
    let lastAtmKey = `${liveRef.current.diurnalHour.toFixed(2)}:${Math.round(liveRef.current.utilizationPct)}:${liveRef.current.cameraMode === 'floorplan' ? 1 : 0}`;
    updateSkyUniforms(rig.skyMat, cachedAtm, 0);
    updateInteriorParallaxUniforms(rig.facadeParallaxMat, cachedAtm);
    updateVolumetricSteamUniforms(rig.steamMat, 0, 0.58, cachedAtm);
    rig.updateLightingVisuals(cachedAtm, liveRef.current.utilizationPct, liveRef.current.cameraMode === 'floorplan');

    const initialT08 = liveRef.current.tableNodes.find((n) => n.id === 'T08');
    t08PosScratch.x = initialT08?.position.x ?? 0.45;
    t08PosScratch.z = initialT08?.position.z ?? 1.55;
    const initialChoreography = evaluateRoasteryChoreography(
      liveRef.current.directorState,
      0.8,
      liveRef.current.rushActive,
      t08PosScratch,
    );
    rig.livingActors.update({
      choreography: initialChoreography,
      elapsedSec: 0.8,
      dt: 0.016,
      baristaCount: liveRef.current.baristaCount,
      rushActive: liveRef.current.rushActive,
      targetTableXZ: t08PosScratch,
      targetTableRotY: initialT08?.rotationY ?? 0,
    });

    // Launch one tasteful opening ticket arc from T02 so hero scene displays live POS motion immediately
    launchArc('T02', '#f0b35a');

    runtime.start((dt) => {
      const state = liveRef.current;
      const stepDt = state.paused ? 0 : dt;
      simElapsedSec += stepDt;

      // Advance Living World Choreography Director (clamped dt inside stepRoasteryDirector)
      if (!state.paused) {
        const prevPhase = state.directorState.activePhase;
        const nextDirector = stepRoasteryDirector(state.directorState, stepDt);
        state.directorState = nextDirector;
        if (nextDirector.activePhase !== prevPhase) {
          startTransition(() => setActivePhase(nextDirector.activePhase));
        }
      }

      const t08Node = state.tableNodes.find((n) => n.id === 'T08');
      t08PosScratch.x = t08Node?.position.x ?? 0.45;
      t08PosScratch.z = t08Node?.position.z ?? 1.55;
      const choreography = evaluateRoasteryChoreography(
        state.directorState,
        simElapsedSec,
        state.rushActive,
        t08PosScratch,
      );

      // 1. Diurnal PMREM + 4 Active GLSL Shaders (cached lighting refresh; zero steady-state allocs!)
      const cutawayActive = state.cameraMode === 'floorplan' && !state.tourState.active;
      const atmKey = `${state.diurnalHour.toFixed(2)}:${Math.round(state.utilizationPct)}:${cutawayActive ? 1 : 0}`;
      if (atmKey !== lastAtmKey) {
        lastAtmKey = atmKey;
        cachedAtm = diurnalPmrem.applyToScene(scene, runtime.renderer, state.diurnalHour, 'summer');
        updateInteriorParallaxUniforms(rig.facadeParallaxMat, cachedAtm);
        rig.updateLightingVisuals(cachedAtm, state.utilizationPct, cutawayActive);
      }
      const loadFactor = Math.min(1, state.utilizationPct / 100);
      const steamIntensity = Math.min(
        1,
        0.54 + loadFactor * 0.28 + choreography.baristaSteamBoost + (state.rushActive ? 0.14 : 0),
      );

      updateSkyUniforms(rig.skyMat, cachedAtm, simElapsedSec);
      updateVolumetricSteamUniforms(rig.steamMat, simElapsedSec, steamIntensity, cachedAtm);
      sectionController.update(dt, 8.5);

      // Update opt-in procedural cafe foley bed at 2Hz (zero work when muted)
      foleyAccum += dt;
      if (foleyAccum >= 0.5) {
        foleyAccum = 0;
        foleyRef.current?.updateAtmosphere({
          phase: state.directorState.activePhase,
          steamIntensity,
          rushActive: state.rushActive,
        });
      }

      // 2. Guided Cinematic Camera Tour OR smooth damped camera preset transitions
      if (state.tourState.active) {
        if (!state.paused) {
          const prevStop = state.tourState.stopIndex;
          state.tourState = stepRoasteryTour(state.tourState, stepDt);
          evaluateRoasteryTourInto(state.tourState.elapsedSec, tourScratch);
          if (tourScratch.stopIndex !== prevStop) {
            const linked = tourScratch.linkedPhase;
            state.directorState = {
              ...state.directorState,
              activePhase: linked,
              phaseElapsedSec: 0,
            };
            startTransition(() => {
              setTourStopIndex(tourScratch.stopIndex);
              setActivePhase(linked);
            });
            if (linked === 'espresso-pull') {
              foleyRef.current?.playSteamBurst(0.75);
            } else if (linked === 'nfc-rush') {
              foleyRef.current?.playOrderBell('nfc-tap');
            } else if (linked === 'table-service') {
              foleyRef.current?.playCupClink();
            }
          }
        } else {
          evaluateRoasteryTourInto(state.tourState.elapsedSec, tourScratch);
        }
        tourCamPosVec.set(tourScratch.posX, tourScratch.posY, tourScratch.posZ);
        tourTargetVec.set(tourScratch.targetX, tourScratch.targetY, tourScratch.targetZ);
        dampVector3(camera.position, tourCamPosVec, 3.6, dt);
        dampVector3(controls.target, tourTargetVec, 4.2, dt);
        camera.fov = dampValue(camera.fov, tourScratch.fov, 3.8, dt);
        camera.updateProjectionMatrix();
      } else if (cameraTransitioning) {
        dampVector3(camera.position, desiredCamPos, 6.2, dt);
        dampVector3(controls.target, desiredTarget, 6.8, dt);
        camera.fov = dampValue(camera.fov, desiredFov, 6.2, dt);
        camera.updateProjectionMatrix();
        if (
          camera.position.distanceToSquared(desiredCamPos) < 0.002 &&
          controls.target.distanceToSquared(desiredTarget) < 0.002
        ) {
          cameraTransitioning = false;
        }
      }
      controls.update();

      // 3. Rotating Copper Drum Roaster + Living World Sculpted Actors + Pastry Count
      if (!state.paused) {
        const drumSpeed = (state.rushActive ? 1.35 : 0.72) * choreography.roasterDrumSpeedScale;
        rig.roasterDrumGroup.rotation.z -= stepDt * drumSpeed;
        rig.roasterAgitatorGroup.rotation.y += stepDt * (1.15 * choreography.roasterDrumSpeedScale);
        rig.roasterFlameMat.emissiveIntensity =
          1.35 + choreography.roasterDrumGlow * 1.45 + Math.sin(simElapsedSec * 7.5) * 0.35 + (state.rushActive ? 0.4 : 0);
      }
      rig.livingActors.update({
        choreography,
        elapsedSec: simElapsedSec,
        dt: stepDt,
        baristaCount: state.baristaCount,
        rushActive: state.rushActive,
        targetTableXZ: t08PosScratch,
        targetTableRotY: t08Node?.rotationY ?? 0,
      });
      rig.croissantMesh.count = Math.max(0, Math.min(12, Math.round(state.pastryRemaining)));

      // 4. Periodic ambient live POS ticket arc when brewing tickets exist
      if (
        !state.paused &&
        state.kdsTickets.length > 0 &&
        simElapsedSec - state.lastAmbientArcSec > (state.rushActive ? 2.4 : 5.2)
      ) {
        state.lastAmbientArcSec = simElapsedSec;
        const activeNodes = state.tableNodes.filter((n) => n.state !== 'OPEN');
        const pick =
          activeNodes[Math.floor(simElapsedSec) % Math.max(1, activeNodes.length)] ??
          state.tableNodes[0];
        if (pick) {
          launchArc(pick.id, pick.state === 'OVERLOADED' ? '#ef4444' : '#f0b35a');
        }
      }

      // 5. Update pooled parabolic ticket arcs (ZERO allocations!)
      for (let i = 0; i < arcPool.length; i++) {
        const arc = arcPool[i];
        if (!arc.active) continue;
        const u = (simElapsedSec - arc.startSec) / arc.durationSec;
        if (u >= 1.35) {
          arc.active = false;
          arc.line.visible = false;
          arc.shuttle.visible = false;
          arc.ripple.visible = false;
          continue;
        }
        if (u <= 1.0) {
          const inv = 1 - u;
          const x = inv * inv * arc.start.x + 2 * inv * u * arc.control.x + u * u * arc.end.x;
          const y = inv * inv * arc.start.y + 2 * inv * u * arc.control.y + u * u * arc.end.y;
          const z = inv * inv * arc.start.z + 2 * inv * u * arc.control.z + u * u * arc.end.z;
          arc.shuttle.position.set(x, y, z);
          arc.shuttle.rotation.y += stepDt * 5.2;
          arc.shuttle.visible = true;
          arc.ripple.visible = false;
        } else {
          const rPhase = (u - 1.0) / 0.35;
          arc.shuttle.visible = false;
          arc.ripple.visible = true;
          const sc = 1 + rPhase * 2.4;
          arc.ripple.scale.set(sc, sc, sc);
          arc.rippleMat.opacity = Math.max(0, (1 - rPhase) * 0.85);
        }
      }

      // 6. KDS flash decay
      if (state.kdsFlash > 0.02) {
        state.kdsFlash = Math.max(0, state.kdsFlash - dt * 1.8);
        drawLiveKdsScreen(
          rig.kdsCanvas,
          state.kdsTickets,
          state.utilizationPct,
          state.waitTimeSec,
          state.extractionBar,
          state.rushActive,
          state.kdsFlash,
        );
        rig.kdsTexture.needsUpdate = true;
      }

      // 7. Hover-Only Precision Callout Pin (throttled to ~10Hz, ONLY hovered or selected!)
      calloutAccum += dt;
      if (calloutAccum >= 0.1) {
        calloutAccum = 0;
        const vw = container.clientWidth;
        const vh = container.clientHeight;
        if (vw > 40 && vh > 40) {
          anchorsScratch.length = 0;
          const hoveredId = pointerInside ? state.hoveredTableId : null;
          for (let i = 0; i < state.tableNodes.length; i++) {
            const n: RoasteryTableNode = state.tableNodes[i];
            if (n.id !== hoveredId && n.id !== state.selectedTableId) continue;
            anchorsScratch.push({
              id: n.id,
              worldPos: [n.position.x, n.archetype === 'tasting-bar' ? 1.12 : 0.92, n.position.z],
              title: `${n.code} · ${state.language === 'vi' ? n.zoneVi : n.zoneEn}`,
              subtitle:
                n.revenueVnd > 0
                  ? `${formatMoney(n.revenueVnd, state.currency)} · ${n.activeItemCount}x`
                  : `${n.seats} ${state.language === 'vi' ? 'ghế' : 'seats'} · ${n.state}`,
              badge: n.state,
              widthPx: 192,
              heightPx: 44,
            });
          }
          const projected = calloutManager.projectVisiblePins(
            anchorsScratch,
            { hoveredId, selectedId: state.selectedTableId },
            camera,
            vw,
            vh,
            14,
          );
          const sig = projected
            .map((p) => `${p.id}:${Math.round(p.cardX / 2)}:${Math.round(p.cardY / 2)}:${p.badge}:${p.subtitle}`)
            .join('|');
          if (sig !== lastCalloutSig) {
            lastCalloutSig = sig;
            startTransition(() => setCalloutPins(projected));
          }
        }
      }
    });

    // Precompile shaders once & guarantee immediate first telemetry frame
    runtime.precompileShaders();
    runtime.renderSingleFrame(0.016);

    return () => {
      stageApiRef.current = null;
      controls.removeEventListener('start', onControlStart);
      dom.removeEventListener('pointermove', handlePointerMove);
      dom.removeEventListener('pointerleave', handlePointerLeave);
      dom.removeEventListener('pointerdown', handlePointerDown);
      dom.removeEventListener('pointerup', handlePointerUp);
      dom.removeEventListener('wheel', handleWheel);
      controls.dispose();
      diurnalPmrem.dispose();
      runtime.dispose();
    };
  }, []);

  const handleQuickFire = useCallback(
    (skuKey: QuickFireSkuKey) => {
      const ok = onFireQuickOrder(selectedTableId, skuKey);
      if (ok) {
        stageApiRef.current?.launchArc(selectedTableId, skuKey === 'matcha' ? '#3a8f6b' : '#f0b35a');
        foleyRef.current?.playOrderBell('pos-confirm');
        foleyRef.current?.playSteamBurst(0.55);
      }
    },
    [onFireQuickOrder, selectedTableId],
  );

  const handleRushBurst = useCallback(() => {
    const fired = onTriggerRushBurst();
    if (fired > 0) {
      stageApiRef.current?.launchArc('T01', '#f0b35a');
      stageApiRef.current?.launchArc('T05', '#e89b3c');
      stageApiRef.current?.launchArc('T09', '#ef4444');
      foleyRef.current?.playOrderBell('pos-confirm');
      foleyRef.current?.playSteamBurst(0.85);
    }
  }, [onTriggerRushBurst]);

  const handleBump = useCallback(() => {
    const bumped = onBumpNextKds();
    if (bumped) {
      stageApiRef.current?.redrawKds(1.0);
      foleyRef.current?.playOrderBell('kds-bump');
    }
  }, [onBumpNextKds]);

  const handleSelectActivityPhase = useCallback((phaseId: RoasteryActivityPhaseId) => {
    const next = selectRoasteryActivityPhase(liveRef.current.directorState, phaseId);
    liveRef.current.directorState = next;
    setActivePhase(next.activePhase);
    setAutoCycle(next.autoCycle);

    if (phaseId === 'espresso-pull') {
      stageApiRef.current?.launchArc('T08', '#f0b35a');
      stageApiRef.current?.redrawKds(0.85);
      foleyRef.current?.playSteamBurst(0.8);
    } else if (phaseId === 'nfc-rush') {
      stageApiRef.current?.launchArc('T06', '#34d399');
      stageApiRef.current?.redrawKds(1.0);
      foleyRef.current?.playOrderBell('nfc-tap');
    } else if (phaseId === 'table-service') {
      stageApiRef.current?.launchArc('T08', '#d4a66a');
      foleyRef.current?.playCupClink();
    } else {
      foleyRef.current?.playCupClink();
    }
    stageApiRef.current?.requestImmediateFrame();
  }, []);

  const handleToggleAutoCycle = useCallback(() => {
    const next = toggleRoasteryAutoCycle(liveRef.current.directorState);
    liveRef.current.directorState = next;
    setAutoCycle(next.autoCycle);
    stageApiRef.current?.requestImmediateFrame();
  }, []);

  const handleToggleTour = useCallback(() => {
    const next = toggleRoasteryTour(liveRef.current.tourState);
    liveRef.current.tourState = next;
    setTourActive(next.active);
    setTourStopIndex(next.stopIndex);
    if (next.active) {
      stageApiRef.current?.clearCutawayForTour();
      const firstStop = getRoasteryTourStop(0);
      liveRef.current.directorState = {
        ...liveRef.current.directorState,
        activePhase: firstStop.linkedPhase,
        phaseElapsedSec: 0,
      };
      setActivePhase(firstStop.linkedPhase);
      foleyRef.current?.playOrderBell('pos-confirm');
    } else {
      stageApiRef.current?.snapCamera(liveRef.current.cameraMode);
    }
    stageApiRef.current?.requestImmediateFrame();
  }, []);

  const handleToggleSound = useCallback(() => {
    const foley = foleyRef.current;
    if (!foley) return;
    const status = foley.toggle();
    setSoundEnabled(status.enabled);
  }, []);

  const isVi = language === 'vi';
  const activePhaseMeta = getRoasteryPhaseMeta(activePhase);
  const activeTourStop = getRoasteryTourStop(tourStopIndex);
  const shiftLabel =
    diurnalHour < 12
      ? isVi
        ? 'Cao điểm sáng'
        : 'Morning Rush'
      : diurnalHour < 18.5
        ? isVi
          ? 'Nắng chiều vàng'
          : 'Golden Hour'
        : isVi
          ? 'Bar tối xưởng rang'
          : 'Evening Bar';

  return (
    <section
      aria-label={isVi ? 'Sàn xưởng rang 3D trực tiếp' : 'Live 3D Specialty Coffee Roastery Twin'}
      className="relative h-full min-h-[440px] w-full overflow-hidden rounded-2xl border select-none lg:min-h-[600px]"
      style={{
        backgroundColor: '#1a1310',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-panel)',
      }}
    >
      {/* Full-Bleed WebGL Stage Mount (absolute inset-0 guarantees 100% height on both Desktop & Mobile!) */}
      <div
        ref={containerRef}
        data-testid="roastery-3d-canvas-host"
        className="absolute inset-0 h-full w-full"
      />

      {/* Hover/Selected Precision Callout Pin Overlay (Max 1-2 pins, ZERO floating white tag soup!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {calloutPins.map((pin) => {
          const badgeColor =
            pin.badge === 'OVERLOADED'
              ? '#ef4444'
              : pin.badge === 'BREWING'
                ? '#f59e0b'
                : pin.badge === 'READY'
                  ? '#34d399'
                  : '#d4a66a';
          return (
            <div key={pin.id}>
              {/* Subtle brass anchor dot on tabletop */}
              <span
                className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${pin.anchorX}px`,
                  top: `${pin.anchorY}px`,
                  backgroundColor: badgeColor,
                  boxShadow: `0 0 0 3px rgba(18, 13, 11, 0.72)`,
                }}
              />
              {/* Compact dark-espresso frosted HUD callout */}
              <div
                className="absolute rounded-lg border px-2.5 py-1.5"
                style={{
                  left: `${pin.cardX}px`,
                  top: `${pin.cardY}px`,
                  width: `${pin.widthPx}px`,
                  backgroundColor: 'rgba(18, 13, 11, 0.94)',
                  borderColor: 'rgba(212, 166, 106, 0.55)',
                  color: '#faf6f0',
                  boxShadow: '0 8px 20px rgba(0, 0, 0, 0.38)',
                }}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold leading-tight">
                  <span className="truncate">{pin.title}</span>
                  <span
                    className="shrink-0 rounded px-1 py-0.5 font-mono-num text-[9px] font-bold"
                    style={{ backgroundColor: `${badgeColor}28`, color: badgeColor }}
                  >
                    {pin.badge}
                  </span>
                </div>
                {pin.subtitle && (
                  <div className="mt-0.5 truncate font-mono-num text-[10px] text-[#d8c7b6]">
                    {pin.subtitle}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Slim Top-Left Frosted Live Telemetry Strip (>= 12:1 contrast, never collides on 390px mobile) */}
      <div
        className="pointer-events-auto absolute top-3 left-3 flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] sm:gap-2 sm:px-3"
        style={{
          backgroundColor: 'rgba(18, 13, 11, 0.93)',
          borderColor: 'rgba(212, 166, 106, 0.34)',
          color: '#faf6f0',
        }}
      >
        <span className="flex items-center gap-1.5 font-bold tracking-tight">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: isQueueOverloaded ? '#ef4444' : '#34d399' }}
          />
          <span>{isVi ? 'Xưởng Rang 3D' : 'Roastery Twin'}</span>
        </span>
        <span className="hidden text-[#9e8c7e] sm:inline">|</span>
        <span className="hidden font-mono-num text-[#f3d5a5] sm:inline">{formatShiftClock(localDiurnalHour)}</span>
        <span className="hidden text-[#cbb8a6] md:inline">{shiftLabel}</span>
        <span className="hidden text-[#9e8c7e] sm:inline">|</span>
        <span
          className="hidden font-mono-num font-bold sm:inline"
          style={{ color: isQueueOverloaded ? '#fca5a5' : utilizationPct >= 82 ? '#fcd34d' : '#86efac' }}
        >
          {isQueueOverloaded ? 'OVERLOAD' : `ρ ${Math.round(utilizationPct)}%`}
        </span>
        <span className="hidden font-mono-num text-[#e6d8ca] sm:inline">
          Wq {isQueueOverloaded ? 'INF' : `${Math.round(waitTimeSec)}s`}
        </span>
        <span className="hidden font-mono-num text-[#d4a66a] md:inline">
          EY {extractionYieldPct.toFixed(1)}% ({darcyZone === 'SCA_SWEET_SPOT' ? 'SCA' : darcyZone === 'UNDER_EXTRACTED' ? 'LOW' : 'HIGH'})
        </span>
        <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[9.5px] text-[#e5d5c3] xl:inline">
          KDS {activeKdsCount} · {renderTierLabel}
        </span>
      </div>

      {/* Slim Top-Right Barista Stepper + Play/Reset Controls */}
      <div
        className="pointer-events-auto absolute top-3 right-3 flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px]"
        style={{
          backgroundColor: 'rgba(18, 13, 11, 0.93)',
          borderColor: 'rgba(212, 166, 106, 0.34)',
          color: '#faf6f0',
        }}
      >
        <span className="hidden pl-1 text-[10px] font-semibold text-[#cbb8a6] sm:inline">
          {isVi ? 'Pha chế' : 'Baristas'}
        </span>
        <button
          type="button"
          data-testid="barista-minus"
          onClick={() => onBaristaCountChange(Math.max(MIN_ROASTERY_BARISTAS, baristaCount - 1))}
          disabled={baristaCount <= MIN_ROASTERY_BARISTAS}
          aria-label="Remove barista"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/10 text-[#faf6f0] hover:bg-white/20 disabled:opacity-35"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span data-testid="barista-count" className="min-w-[20px] text-center font-mono-num text-xs font-bold text-[#f3d5a5]">
          {baristaCount}
        </span>
        <button
          type="button"
          data-testid="barista-plus"
          onClick={() => onBaristaCountChange(Math.min(MAX_ROASTERY_BARISTAS, baristaCount + 1))}
          disabled={baristaCount >= MAX_ROASTERY_BARISTAS}
          aria-label="Add barista"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/10 text-[#faf6f0] hover:bg-white/20 disabled:opacity-35"
        >
          <Plus className="h-3 w-3" />
        </button>
        <span className="mx-0.5 h-3.5 w-px bg-white/15" />
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Resume 3D stage' : 'Pause 3D stage'}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/10 text-[#faf6f0] hover:bg-white/20"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>
        <button
          type="button"
          onClick={() => {
            onCameraModeChange('overview');
            stageApiRef.current?.snapCamera('overview');
          }}
          aria-label="Reset camera"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/10 text-[#faf6f0] hover:bg-white/20"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* Unified Non-Overlapping Bottom HUD Stack: Roastery Living Floor Bar + Shift/Camera/POS Dock */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-col gap-1.5">
        {/* Compact Roastery Living Floor Bar (4 Interactive Choreography Phases + Auto-Cycle) */}
        <div
          role="region"
          aria-label={isVi ? 'Thanh điều phối Sàn Sống Động' : 'Roastery Living Floor Director'}
          data-testid="roastery-living-floor-bar"
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5"
          style={{
            backgroundColor: 'rgba(18, 13, 11, 0.93)',
            borderColor: 'rgba(212, 166, 106, 0.36)',
            color: '#faf6f0',
          }}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <span className="mr-1 hidden items-center gap-1.5 text-[10.5px] font-bold tracking-wide text-[#f3d5a5] uppercase sm:flex">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: activePhaseMeta.accentHex }}
              />
              <span>{isVi ? 'Sàn Sống Động' : 'Living Floor'}</span>
            </span>
            {ROASTERY_ACTIVITY_PHASES.map((phase) => {
              const isSelected = activePhase === phase.id;
              const isLightPill = isSelected && phase.id === 'table-service';
              const activeBg =
                phase.id === 'morning-roast'
                  ? '#b45309'
                  : phase.id === 'espresso-pull'
                    ? '#c85a32'
                    : phase.id === 'nfc-rush'
                      ? '#047857'
                      : '#d4a66a';

              return (
                <button
                  key={phase.id}
                  type="button"
                  data-testid={`living-phase-${phase.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectActivityPhase(phase.id)}
                  className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors"
                  style={{
                    backgroundColor: isSelected ? activeBg : 'rgba(255,255,255,0.08)',
                    color: isLightPill ? '#1a1310' : '#faf6f0',
                  }}
                >
                  {phase.id === 'morning-roast' && <Flame className="h-3 w-3 shrink-0" />}
                  {phase.id === 'espresso-pull' && <Coffee className="h-3 w-3 shrink-0" />}
                  {phase.id === 'nfc-rush' && <CreditCard className="h-3 w-3 shrink-0" />}
                  {phase.id === 'table-service' && <UtensilsCrossed className="h-3 w-3 shrink-0" />}
                  <span>{isVi ? phase.labelVi : phase.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span
              data-testid="living-phase-caption"
              className="hidden max-w-[210px] truncate text-[10.5px] text-[#d8c7b6] 2xl:inline"
            >
              {tourActive
                ? `${tourStopIndex + 1}/${ROASTERY_TOUR_STOPS.length} · ${isVi ? activeTourStop.labelVi : activeTourStop.labelEn}`
                : isVi
                  ? activePhaseMeta.captionVi
                  : activePhaseMeta.captionEn}
            </span>
            <button
              type="button"
              data-testid="roastery-tour-toggle"
              aria-pressed={tourActive}
              onClick={handleToggleTour}
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-colors"
              style={{
                backgroundColor: tourActive ? '#d4a66a' : 'rgba(255,255,255,0.08)',
                borderColor: tourActive ? '#f3d5a5' : 'rgba(212, 166, 106, 0.34)',
                color: tourActive ? '#1a1310' : '#f3d5a5',
              }}
            >
              <Compass className="h-3 w-3 shrink-0" />
              <span>
                {tourActive
                  ? `Tour ${tourStopIndex + 1}/${ROASTERY_TOUR_STOPS.length}`
                  : isVi
                    ? 'Tour 3D'
                    : 'Tour'}
              </span>
            </button>
            <button
              type="button"
              data-testid="roastery-sound-toggle"
              aria-pressed={soundEnabled}
              onClick={handleToggleSound}
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-colors"
              style={{
                backgroundColor: soundEnabled
                  ? 'rgba(212, 166, 106, 0.24)'
                  : 'rgba(255,255,255,0.06)',
                borderColor: soundEnabled
                  ? 'rgba(243, 213, 165, 0.62)'
                  : 'rgba(255,255,255,0.16)',
                color: soundEnabled ? '#f8dfb8' : '#cbb8a6',
              }}
            >
              {soundEnabled ? (
                <Volume2 className="h-3 w-3 shrink-0 text-[#f3d5a5]" />
              ) : (
                <VolumeX className="h-3 w-3 shrink-0 text-[#a89684]" />
              )}
              <span>
                {isVi
                  ? soundEnabled
                    ? 'Âm thanh: BẬT'
                    : 'Âm thanh: TẮT'
                  : soundEnabled
                    ? 'Sound: ON'
                    : 'Sound: OFF'}
              </span>
            </button>
            <button
              type="button"
              data-testid="living-autocycle-toggle"
              aria-pressed={autoCycle}
              onClick={handleToggleAutoCycle}
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-colors"
              style={{
                backgroundColor: autoCycle ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.06)',
                borderColor: autoCycle ? 'rgba(52, 211, 153, 0.55)' : 'rgba(255,255,255,0.16)',
                color: autoCycle ? '#a7f3d0' : '#cbb8a6',
              }}
            >
              <RefreshCw className="h-3 w-3" />
              <span>{isVi ? 'Tự động' : 'Auto'}</span>
            </button>
          </div>
        </div>

        {/* Bottom 52px Shift Diurnal, Camera & Live Order Arc Dock */}
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5"
          style={{
            backgroundColor: 'rgba(18, 13, 11, 0.94)',
            borderColor: 'rgba(212, 166, 106, 0.36)',
            color: '#faf6f0',
          }}
        >
        {/* Shift Diurnal Presets + Smooth Scrubber */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="diurnal-preset-morning"
            onClick={() => {
              setLocalDiurnalHour(9.5);
              liveRef.current.diurnalHour = 9.5;
              stageApiRef.current?.requestImmediateFrame();
              startTransition(() => onDiurnalHourChange(9.5));
            }}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors"
            style={{
              backgroundColor: localDiurnalHour < 13 ? '#c85a32' : 'rgba(255,255,255,0.08)',
              color: '#faf6f0',
            }}
          >
            <Sun className="h-3 w-3" />
            <span>09:30</span>
          </button>
          <button
            type="button"
            data-testid="diurnal-preset-golden"
            onClick={() => {
              setLocalDiurnalHour(16.5);
              liveRef.current.diurnalHour = 16.5;
              stageApiRef.current?.requestImmediateFrame();
              startTransition(() => onDiurnalHourChange(16.5));
            }}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors"
            style={{
              backgroundColor:
                localDiurnalHour >= 13 && localDiurnalHour < 18.5 ? '#c85a32' : 'rgba(255,255,255,0.08)',
              color: '#faf6f0',
            }}
          >
            <Sunset className="h-3 w-3" />
            <span>16:30</span>
          </button>
          <button
            type="button"
            data-testid="diurnal-preset-evening"
            onClick={() => {
              setLocalDiurnalHour(20.5);
              liveRef.current.diurnalHour = 20.5;
              stageApiRef.current?.requestImmediateFrame();
              startTransition(() => onDiurnalHourChange(20.5));
            }}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors"
            style={{
              backgroundColor: localDiurnalHour >= 18.5 ? '#c85a32' : 'rgba(255,255,255,0.08)',
              color: '#faf6f0',
            }}
          >
            <Moon className="h-3 w-3" />
            <span>20:30</span>
          </button>
          <input
            type="range"
            min={6.5}
            max={22.5}
            step={0.25}
            value={localDiurnalHour}
            aria-label={isVi ? 'Giờ ánh sáng ca làm' : 'Shift daylight hour'}
            onChange={(e) => {
              const nextHour = Number(e.target.value);
              setLocalDiurnalHour(nextHour);
              liveRef.current.diurnalHour = nextHour;
              stageApiRef.current?.requestImmediateFrame();
              startTransition(() => onDiurnalHourChange(nextHour));
            }}
            className="ml-1 hidden w-20 accent-[#d4a66a] sm:block"
          />
        </div>

        {/* Camera Presets */}
        <div className="flex items-center gap-1">
          <Camera className="mr-0.5 hidden h-3.5 w-3.5 text-[#d4a66a] md:block" />
          {(
            [
              { id: 'overview', en: 'Hero', vi: 'Tổng quan' },
              { id: 'barista-pov', en: 'Espresso', vi: 'Quầy Bar' },
              { id: 'roaster-alcove', en: 'Roaster', vi: 'Máy Rang' },
              { id: 'floorplan', en: 'Cutaway', vi: 'Mặt cắt' },
            ] as const
          ).map((cam) => {
            const active = cameraMode === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                data-testid={`cam-${cam.id}`}
                onClick={() => onCameraModeChange(cam.id)}
                className="cursor-pointer whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition"
                style={{
                  backgroundColor: active ? '#d4a66a' : 'rgba(255,255,255,0.08)',
                  color: active ? '#1a1310' : '#f3ebe2',
                }}
              >
                {isVi ? cam.vi : cam.en}
              </button>
            );
          })}
        </div>

        {/* Live 3D POS Fire, Rush Surge & KDS Bump */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="roastery-quick-fire"
            onClick={() => handleQuickFire('coldbrew')}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition"
            style={{ backgroundColor: '#c85a32', color: '#ffffff' }}
          >
            <Zap className="h-3 w-3" />
            <span>{isVi ? `Gửi ${selectedTableId}` : `Fire ${selectedTableId}`}</span>
          </button>
          <button
            type="button"
            data-testid="roastery-rush-burst"
            onClick={() => {
              if (!rushActive) onToggleRush();
              handleRushBurst();
            }}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition"
            style={{
              backgroundColor: rushActive ? '#b91c1c' : 'rgba(255,255,255,0.1)',
              color: '#faf6f0',
            }}
          >
            <Flame className="h-3 w-3" />
            <span>+3x</span>
          </button>
          <button
            type="button"
            data-testid="roastery-bump-kds"
            onClick={handleBump}
            className="hidden cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition sm:flex"
            style={{ backgroundColor: '#2d6a4f', color: '#ffffff' }}
          >
            <Bell className="h-3 w-3" />
            <span>{isVi ? 'Ra món' : 'Bump'}</span>
          </button>
          <button
            type="button"
            data-testid="roastery-fire-matcha"
            onClick={() => handleQuickFire('matcha')}
            className="hidden cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-[#e6d8ca] hover:bg-white/20 xl:flex"
          >
            <Sparkles className="h-3 w-3 text-[#6ee7b7]" />
            <span>Matcha</span>
          </button>
        </div>
        </div>
      </div>
    </section>
  );
});
