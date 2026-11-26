import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  FanConfig,
  FanPosition,
  CpuCoolerConfig,
  GpuConfig,
  SimulationSettings,
  DetectedHardware,
} from '../../types/simulator';
import type { CaseMeshComponents } from './CaseMeshBuilder';
import { buildPcCaseComponents } from './CaseMeshBuilder';
import { ParticleSimulator } from './ParticleSimulator';
import { fanAudio } from '../../utils/audioSynthesizer';
import { getFanTransform, getCaseDimensions } from '../../utils/fanTransform';
import {
  RotateCw,
  ZoomIn,
  Eye,
  Sparkles,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Camera,
  Move,
  RotateCcw,
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

interface SimulatorCanvasProps {
  fans: FanConfig[];
  cpu: CpuCoolerConfig;
  gpu: GpuConfig;
  settings: SimulationSettings;
  hardware: DetectedHardware | null;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  onMoveComponent: (
    type: 'gpu' | 'cpu' | 'fan',
    id: string,
    deltaX: number,
    deltaY: number,
    deltaZ: number
  ) => void;
  onResetPosition?: (type: 'gpu' | 'cpu') => void;
  onTogglePlay: () => void;
  onToggleAudio: () => void;
  onSelectFanSide?: (side: FanPosition) => void;
  onUpdateFan?: (updatedFan: FanConfig) => void;
}

export const SimulatorCanvas: React.FC<SimulatorCanvasProps> = ({
  fans,
  cpu,
  gpu,
  settings,
  hardware,
  selectedPartId,
  onSelectPart,
  onMoveComponent,
  onResetPosition,
  onTogglePlay,
  onToggleAudio,
  onSelectFanSide,
  onUpdateFan,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const componentsRef = useRef<CaseMeshComponents | null>(null);
  const particleSimRef = useRef<ParticleSimulator | null>(null);
  const thermalSliceRef = useRef<THREE.Mesh | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const lastStructureKeyRef = useRef<string>('');

  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);
  const [currentFps, setCurrentFps] = useState(60);
  const [activeView, setActiveView] = useState<'isometric' | 'side' | 'front' | 'top' | 'rear' | null>('isometric');

  // Smooth camera transition & fan inertia refs
  const cameraAnimRef = useRef<{
    active: boolean;
    startTime: number;
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
  }>({
    active: false,
    startTime: 0,
    duration: 480,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });
  const spinFactorRef = useRef(1);

  // Keep latest props in refs to avoid stale closures in animation & drag handlers
  const fansRef = useRef(fans);
  const cpuRef = useRef(cpu);
  const gpuRef = useRef(gpu);
  const settingsRef = useRef(settings);
  const selectedPartIdRef = useRef(selectedPartId);

  useEffect(() => {
    fansRef.current = fans;
    cpuRef.current = cpu;
    gpuRef.current = gpu;
    settingsRef.current = settings;
    selectedPartIdRef.current = selectedPartId;
  });

  const fpsRef = useRef<{ fps: number; frames: number; lastTime: number }>({
    fps: 60,
    frames: 0,
    lastTime: performance.now(),
  });

  // Dragging state refs
  const dragRef = useRef<{
    isDragging: boolean;
    partType: 'gpu' | 'cpu' | 'fan' | null;
    id: string | null;
    plane: THREE.Plane;
    lastIntersect: THREE.Vector3;
    pointerDownPos: { x: number; y: number };
  }>({
    isDragging: false,
    partType: null,
    id: null,
    plane: new THREE.Plane(),
    lastIntersect: new THREE.Vector3(),
    pointerDownPos: { x: 0, y: 0 },
  });

  // Initialize Three.js Scene
  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth || 800;
    const height = mountRef.current.clientHeight || 600;

    // Scene + subtle studio depth fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090b); // Minimal refined dark graphite
    scene.fog = new THREE.FogExp2(0x09090b, 0.042);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.2, 2.8, 4.8);
    cameraRef.current = camera;

    // High-performance WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.outline = 'none';
    renderer.domElement.style.userSelect = 'none';

    // Clear previous elements (React StrictMode hygiene)
    while (mountRef.current.firstChild) {
      mountRef.current.removeChild(mountRef.current.firstChild);
    }

    rendererRef.current = renderer;
    mountRef.current.appendChild(renderer.domElement);

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.maxDistance = 18;
    controls.minDistance = 1.2;
    controls.target.set(0, 0.15, 0);
    controls.update();
    controls.addEventListener('start', () => {
      cameraAnimRef.current.active = false;
      setActiveView(null);
    });
    controlsRef.current = controls;

    // Refined Studio Lighting (Key, Fill, Hemisphere, Cool Rim)
    const hemiLight = new THREE.HemisphereLight(0x52525b, 0x09090b, 0.95);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xfafafa, 2.1);
    dirLight1.position.set(5, 7, 5);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x71717a, 1.1);
    dirLight2.position.set(-6, -2, -5);
    scene.add(dirLight2);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-4, 4, -6);
    scene.add(rimLight);

    // Minimal Subtle Studio Floor Grid (flush under case feet)
    const initDims = getCaseDimensions(settingsRef.current.caseStyle);
    const grid = new THREE.GridHelper(16, 32, 0x27272a, 0x141417);
    grid.position.y = -initDims.height * 0.5 - 0.14;
    scene.add(grid);
    gridRef.current = grid;

    // Particle Simulator + Velocity Streamlines (default: 100 particles)
    const particleSim = new ParticleSimulator(60000);
    particleSim.setParticleCount(settingsRef.current.particleCount);
    scene.add(particleSim.points);
    scene.add(particleSim.trails);
    particleSimRef.current = particleSim;

    // Thermal Slice Plane
    const sliceGeo = new THREE.PlaneGeometry(2.3, 4.3);
    const sliceMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      wireframe: false,
    });
    const thermalSlice = new THREE.Mesh(sliceGeo, sliceMat);
    thermalSlice.rotation.x = Math.PI / 2;
    thermalSlice.position.set(0, settingsRef.current.thermalSliceY, 0);
    thermalSlice.visible = settingsRef.current.showThermalSlice;
    scene.add(thermalSlice);
    thermalSliceRef.current = thermalSlice;

    // Build initial PC case components
    const initialComponents = buildPcCaseComponents(
      fansRef.current,
      cpuRef.current,
      gpuRef.current,
      settingsRef.current.caseStyle,
      selectedPartIdRef.current
    );
    initialComponents.updateMaterials(
      settingsRef.current.glassOpacity,
      settingsRef.current.wireframeMode,
      settingsRef.current.showAirflowVectors
    );
    scene.add(initialComponents.caseRoot);
    componentsRef.current = initialComponents;

    // Raycaster for 3D Dragging & Selection
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const planeIntersect = new THREE.Vector3();

    const getRaycastHits = (e: MouseEvent | PointerEvent) => {
      if (!mountRef.current || !cameraRef.current || !componentsRef.current) return [];
      const rect = mountRef.current.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, cameraRef.current);
      return raycaster.intersectObjects(componentsRef.current.caseRoot.children, true);
    };

    const onPointerDown = (e: PointerEvent) => {
      dragRef.current.pointerDownPos = { x: e.clientX, y: e.clientY };
      const hits = getRaycastHits(e);

      if (hits.length > 0) {
        let hitObj: THREE.Object3D | null = hits[0].object;
        while (hitObj && !hitObj.userData?.isDraggable && hitObj.parent && hitObj.parent !== scene) {
          hitObj = hitObj.parent;
        }

        if (hitObj && hitObj.userData?.isDraggable) {
          const partType = hitObj.userData.partType as 'gpu' | 'cpu' | 'fan';
          const partId = (hitObj.userData.id || hitObj.userData.fanId) as string;

          dragRef.current.isDragging = true;
          dragRef.current.partType = partType;
          dragRef.current.id = partId;

          // Disable OrbitControls while dragging a component
          controls.enabled = false;
          renderer.domElement.style.cursor = 'grabbing';

          // Align drag plane facing camera through the hit point
          const normal = new THREE.Vector3();
          camera.getWorldDirection(normal).negate();
          dragRef.current.plane.setFromNormalAndCoplanarPoint(normal, hits[0].point);
          dragRef.current.lastIntersect.copy(hits[0].point);

          onSelectPart(partId);
          if (partType === 'fan' && hitObj.userData.side && onSelectFanSide) {
            onSelectFanSide(hitObj.userData.side as FanPosition);
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      // Handle active 3D dragging
      if (dragRef.current.isDragging && cameraRef.current) {
        if (!mountRef.current) return;
        const rect = mountRef.current.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, cameraRef.current);

        if (raycaster.ray.intersectPlane(dragRef.current.plane, planeIntersect)) {
          const deltaX = planeIntersect.x - dragRef.current.lastIntersect.x;
          const deltaY = planeIntersect.y - dragRef.current.lastIntersect.y;
          const deltaZ = planeIntersect.z - dragRef.current.lastIntersect.z;

          if (dragRef.current.partType && dragRef.current.id) {
            onMoveComponent(
              dragRef.current.partType,
              dragRef.current.id,
              deltaX,
              deltaY,
              deltaZ
            );
            if (dragRef.current.partType === 'fan' && particleSimRef.current) {
              particleSimRef.current.reseedParticles(fansRef.current, settingsRef.current.caseStyle);
            }
          }
          dragRef.current.lastIntersect.copy(planeIntersect);
        }
        return;
      }

      // Hover feedback when not dragging
      const hits = getRaycastHits(e);
      if (hits.length > 0) {
        let hitObj: THREE.Object3D | null = hits[0].object;
        while (hitObj && !hitObj.userData?.isDraggable && hitObj.parent && hitObj.parent !== scene) {
          hitObj = hitObj.parent;
        }

        if (hitObj && hitObj.userData?.isDraggable) {
          const type = hitObj.userData.partType;
          if (type === 'gpu') {
            setHoveredInfo('Graphics Card — Click or Drag to Reposition');
          } else if (type === 'cpu') {
            setHoveredInfo('CPU Cooler — Click or Drag along Socket Rail');
          } else if (type === 'fan') {
            setHoveredInfo(`${hitObj.userData.side?.toUpperCase()} Fan #${(hitObj.userData.index || 0) + 1} — Drag to Slide`);
          }
          renderer.domElement.style.cursor = 'grab';
          return;
        }
      }

      setHoveredInfo(null);
      renderer.domElement.style.cursor = 'default';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragRef.current.isDragging) {
        dragRef.current.isDragging = false;
        dragRef.current.partType = null;
        dragRef.current.id = null;
        controls.enabled = true; // Re-enable camera rotation
        renderer.domElement.style.cursor = 'default';
      }

      // Click on background deselects
      const dist = Math.hypot(
        e.clientX - dragRef.current.pointerDownPos.x,
        e.clientY - dragRef.current.pointerDownPos.y
      );
      if (dist < 4) {
        const hits = getRaycastHits(e);
        if (hits.length === 0) {
          onSelectPart(null);
        }
      }
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      if (w > 0 && h > 0) {
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mountRef.current);
    handleResize();
    window.addEventListener('resize', handleResize);

    // Main 60FPS Animation Loop
    let animationFrameId: number;
    let lastClock = performance.now();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const now = performance.now();
      const delta = Math.min((now - lastClock) / 1000, 0.1);
      lastClock = now;

      // Update FPS counter
      fpsRef.current.frames++;
      if (now > fpsRef.current.lastTime + 500) {
        const measuredFps = Math.round(
          (fpsRef.current.frames * 1000) / (now - fpsRef.current.lastTime)
        );
        fpsRef.current.fps = measuredFps;
        fpsRef.current.frames = 0;
        fpsRef.current.lastTime = now;
        setCurrentFps(measuredFps);
      }

      // Smooth animated camera preset transitions
      if (cameraAnimRef.current.active) {
        const anim = cameraAnimRef.current;
        const elapsed = now - anim.startTime;
        const rawT = Math.min(1, elapsed / anim.duration);
        const eased = 1 - Math.pow(1 - rawT, 3); // Cubic ease-out
        camera.position.lerpVectors(anim.startPos, anim.endPos, eased);
        controls.target.lerpVectors(anim.startTarget, anim.endTarget, eased);
        if (rawT >= 1) {
          anim.active = false;
        }
      }

      controls.update();

      const curFans = fansRef.current;
      const curCpu = cpuRef.current;
      const curGpu = gpuRef.current;
      const curSettings = settingsRef.current;

      // Smooth fan spin-up / coast-down inertia
      const targetSpin = curSettings.isRunning ? 1 : 0;
      spinFactorRef.current += (targetSpin - spinFactorRef.current) * Math.min(1, delta * 5.5);

      if (spinFactorRef.current > 0.005 && componentsRef.current) {
        const spinMult = spinFactorRef.current;
        componentsRef.current.fanGroups.forEach((f) => {
          if (f.direction !== 'off') {
            const spinDirection = f.direction === 'intake' ? 1 : -1;
            f.bladesMesh.rotation.z += (f.rpm / 60) * Math.PI * 2 * delta * spinDirection * spinMult;
          }
        });

        componentsRef.current.cpuFanBlades.forEach((blade) => {
          blade.rotation.z += (curCpu.fanRpm / 60) * Math.PI * 2 * delta * spinMult;
        });

        componentsRef.current.gpuFanBlades.forEach((blade) => {
          blade.rotation.z += (curGpu.fanRpm / 60) * Math.PI * 2 * delta * spinMult;
        });
      }

      // Update Particle Physics Simulation
      if (particleSimRef.current) {
        particleSimRef.current.updatePhysics(curFans, curCpu, curGpu, curSettings, delta);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerUp);
      fanAudio.stop();
      controls.dispose();
      componentsRef.current?.dispose();
      particleSimRef.current?.dispose();
      if (rendererRef.current && rendererRef.current.domElement) {
        rendererRef.current.dispose();
        mountRef.current?.removeChild(rendererRef.current.domElement);
      }
    };
  }, []);

  // Fast-path transform updates for buttery 60-144FPS dragging, full rebuild only on structural changes
  useEffect(() => {
    if (!sceneRef.current) return;

    const dims = getCaseDimensions(settings.caseStyle);
    if (gridRef.current) {
      gridRef.current.position.y = -dims.height * 0.5 - 0.14;
    }

    const structKey = JSON.stringify({
      caseStyle: settings.caseStyle,
      selectedPartId,
      cpuType: cpu.type,
      aioSize: cpu.aioRadiatorSize,
      aioLoc: cpu.aioMountLocation,
      cpuFans: cpu.fanCount,
      cpuRgb: cpu.rgbColor,
      gpuEnabled: gpu.enabled,
      gpuCooling: gpu.coolingType,
      gpuMount: gpu.mounting,
      gpuRgb: gpu.rgbColor,
      fans: fans.map((f) => [f.id, f.position, f.index, f.enabled, f.direction, f.size, f.rgbColor]),
    });

    if (structKey === lastStructureKeyRef.current && componentsRef.current) {
      // In-place transform update (zero geometry rebuild stutter during dragging or slider moves)
      const comps = componentsRef.current;
      const isInverted = settings.caseStyle === 'inverted_layout';
      const isMiniItx = settings.caseStyle === 'mesh_mini_itx';
      const mbOffsetX = isInverted ? -0.07 : 0.07;
      const cpuDirX = isInverted ? -1 : 1;
      const cpuYBase = isInverted ? -0.45 : isMiniItx ? 0.5 : 0.65;

      comps.cpuCoolerGroup.position.set(
        dims.mbTrayX + mbOffsetX + cpuDirX * 0.18,
        cpuYBase + (cpu.offsetY || 0),
        -0.4 + (cpu.offsetZ || 0)
      );

      if (gpu.enabled) {
        const baseGpuY = isInverted ? 0.75 : isMiniItx ? -0.35 : -0.5;
        if (gpu.mounting === 'horizontal') {
          comps.gpuGroup.position.set(
            -0.2 + (gpu.offsetX || 0),
            baseGpuY + (gpu.offsetY || 0),
            -0.3 + (gpu.offsetZ || 0)
          );
        } else {
          comps.gpuGroup.position.set(
            0.62 + (gpu.offsetX || 0),
            (isInverted ? 0.6 : -0.4) + (gpu.offsetY || 0),
            -0.3 + (gpu.offsetZ || 0)
          );
        }
      }

      comps.fanGroups.forEach((fg) => {
        const f = fans.find((item) => item.id === fg.fanId);
        if (!f) return;
        const transform = getFanTransform(f, settings.caseStyle);
        fg.group.position.copy(transform.position);
        fg.group.quaternion.copy(transform.quaternion);
        fg.rotationAxis.copy(transform.rotationAxis);
        fg.rpm = f.rpm;
      });
      if (comps.selectionBoxHelper) {
        comps.caseRoot.updateMatrixWorld(true);
        comps.selectionBoxHelper.update();
      }
      return;
    }

    lastStructureKeyRef.current = structKey;

    if (componentsRef.current) {
      sceneRef.current.remove(componentsRef.current.caseRoot);
      componentsRef.current.dispose();
    }

    const newComponents = buildPcCaseComponents(
      fans,
      cpu,
      gpu,
      settings.caseStyle,
      selectedPartId
    );
    newComponents.updateMaterials(
      settings.glassOpacity,
      settings.wireframeMode,
      settings.showAirflowVectors
    );
    sceneRef.current.add(newComponents.caseRoot);
    componentsRef.current = newComponents;
  }, [fans, cpu, gpu, settings.caseStyle, selectedPartId]);

  // Update Settings: glass, wireframe, vectors, audio, particle count
  useEffect(() => {
    if (componentsRef.current) {
      componentsRef.current.updateMaterials(
        settings.glassOpacity,
        settings.wireframeMode,
        settings.showAirflowVectors
      );
    }
    if (particleSimRef.current) {
      particleSimRef.current.setParticleCount(settings.particleCount);
      particleSimRef.current.updateSettings(settings);
    }
    if (thermalSliceRef.current) {
      thermalSliceRef.current.visible = settings.showThermalSlice;
      thermalSliceRef.current.position.y = settings.thermalSliceY;
    }

    // Acoustic sound simulation
    if (settings.audioEnabled && settings.isRunning) {
      const activeFans = fans.filter((f) => f.enabled && f.direction !== 'off');
      const avgRpm =
        activeFans.length > 0
          ? activeFans.reduce((acc, f) => acc + f.rpm, 0) / activeFans.length
          : 1000;
      fanAudio.setParams(avgRpm, 30, true);
    } else {
      fanAudio.stop();
    }
  }, [settings, fans]);

  // Reseed streamlines only when fan config or chassis layout changes
  useEffect(() => {
    if (particleSimRef.current) {
      particleSimRef.current.reseedParticles(fans, settings.caseStyle);
    }
  }, [fans, settings.caseStyle]);

  // Smoothly animated camera presets
  const setCameraPreset = (view: 'isometric' | 'side' | 'front' | 'top' | 'rear') => {
    if (!cameraRef.current || !controlsRef.current) return;
    const controls = controlsRef.current;
    const camera = cameraRef.current;

    const endPos = new THREE.Vector3();
    const endTarget = new THREE.Vector3(0, 0.15, 0);

    switch (view) {
      case 'isometric':
        endPos.set(4.2, 2.8, 4.8);
        break;
      case 'side':
        endPos.set(4.8, 0.15, 0);
        break;
      case 'front':
        endPos.set(0, 0.15, 5.2);
        break;
      case 'top':
        endPos.set(0, 5.5, 0.1);
        endTarget.set(0, 0, 0);
        break;
      case 'rear':
        endPos.set(0, 0.5, -5.2);
        endTarget.set(0, 0.5, 0);
        break;
    }

    cameraAnimRef.current = {
      active: true,
      startTime: performance.now(),
      duration: 460,
      startPos: camera.position.clone(),
      endPos,
      startTarget: controls.target.clone(),
      endTarget,
    };
    setActiveView(view);
  };

  // High-res Snapshot export
  const handleTakeSnapshot = () => {
    if (!rendererRef.current) return;
    const dataUrl = rendererRef.current.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `AeroSim3D-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="relative w-full h-full min-h-[480px] overflow-hidden bg-zinc-950 flex flex-col select-none">
      {/* 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full flex-1 relative cursor-default"
        style={{ touchAction: 'none' }}
      />

      {/* Floating Hover Indicator */}
      {hoveredInfo && !selectedPartId && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 bg-zinc-900/90 text-zinc-200 text-xs font-medium rounded-full border border-zinc-700 shadow-xl pointer-events-none animate-in fade-in flex items-center gap-1.5">
          <Move className="w-3.5 h-3.5 text-zinc-400" />
          <span>{hoveredInfo}</span>
        </div>
      )}

      {/* Top Viewport HUD Row (Responsive, zero overlap) */}
      <div className="absolute top-3 inset-x-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Camera View Selector - Minimalist Monochrome */}
        <div className="flex items-center gap-0.5 p-1 bg-zinc-900/90 backdrop-blur-md rounded-xl border border-zinc-800 shadow-lg pointer-events-auto text-xs">
          <span className="text-[11px] font-medium text-zinc-500 px-1.5 flex items-center gap-1">
            <Eye className="w-3 h-3 text-zinc-400" /> View
          </span>
          {(['isometric', 'side', 'front', 'top', 'rear'] as const).map((view) => (
            <button
              key={view}
              onClick={() => setCameraPreset(view)}
              className={`px-2 py-0.5 rounded-lg transition-all capitalize text-[11px] cursor-pointer ${
                activeView === view
                  ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              {view}
            </button>
          ))}
        </div>

        {/* Telemetry & Controls Overlay - Minimalist */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-2 px-2.5 py-1 bg-zinc-900/90 backdrop-blur-md rounded-xl border border-zinc-800 shadow-lg text-xs">
            <button
              onClick={onTogglePlay}
              className="flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title={settings.isRunning ? 'Pause Physics' : 'Run Physics'}
            >
              {settings.isRunning ? (
                <Pause className="w-3.5 h-3.5 text-amber-400 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
              )}
              <span className="font-medium text-[11px]">
                {settings.isRunning ? 'Simulating' : 'Paused'}
              </span>
            </button>

            <span className="text-zinc-700">|</span>

            {/* Sound Toggle */}
            <button
              onClick={onToggleAudio}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              title={settings.audioEnabled ? 'Mute Fan Audio' : 'Enable Fan Audio'}
            >
              {settings.audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-zinc-200" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
              )}
            </button>

            <span className="text-zinc-700">|</span>

            {/* Snapshot Button */}
            <button
              onClick={handleTakeSnapshot}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              title="Export High-Res Snapshot (PNG)"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>

            <span className="text-zinc-700">|</span>

            <span className="font-mono text-[11px] text-zinc-400 font-semibold">{currentFps} FPS</span>

            <span className="text-zinc-700">|</span>

            <span className="font-mono text-[11px] text-zinc-400">
              {settings.particleCount.toLocaleString()} pts
            </span>
          </div>

          {hardware && (
            <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 backdrop-blur-md rounded-xl border border-zinc-800 text-[11px] text-zinc-400">
              <Sparkles className="w-3 h-3 text-zinc-400" />
              <span className="truncate max-w-[160px] text-zinc-300 font-medium">
                {hardware.gpuRenderer}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Floating Selected Part Repositioning Panel (Bottom Center) */}
      {selectedPartId && (() => {
        const selectedFan = fans.find((f) => f.id === selectedPartId);
        const partLabel =
          selectedPartId === 'gpu'
            ? 'Graphics Card'
            : selectedPartId === 'cpu'
            ? 'CPU Cooler'
            : selectedFan
            ? selectedFan.isCustom
              ? `Extra Fan #${(selectedFan.index || 0) + 1}`
              : `${selectedFan.position.toUpperCase()} Fan #${(selectedFan.index || 0) + 1}`
            : selectedPartId;

        const currentFanAngle = selectedFan?.rotationAngle || 0;

        return (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3 py-2 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700 rounded-2xl shadow-2xl flex items-center gap-3 text-xs pointer-events-auto animate-in slide-in-from-bottom-2">
            <div className="flex items-center gap-1.5 text-zinc-200 font-medium pr-2 border-r border-zinc-800">
              <Move className="w-3.5 h-3.5 text-sky-400" />
              <span>
                Selected: <strong className="text-white capitalize">{partLabel}</strong>
              </span>
            </div>

            {/* Position Nudge Controls */}
            <div className="flex items-center gap-1 text-[11px] text-zinc-400">
              <span>Nudge:</span>
              <button
                onClick={() => {
                  if (selectedPartId === 'gpu') onMoveComponent('gpu', 'gpu', 0, 0.08, 0);
                  else if (selectedPartId === 'cpu') onMoveComponent('cpu', 'cpu', 0, 0.08, 0);
                  else if (selectedFan) onMoveComponent('fan', selectedFan.id, 0, 0.08, 0);
                }}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                title="Move Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  if (selectedPartId === 'gpu') onMoveComponent('gpu', 'gpu', 0, -0.08, 0);
                  else if (selectedPartId === 'cpu') onMoveComponent('cpu', 'cpu', 0, -0.08, 0);
                  else if (selectedFan) onMoveComponent('fan', selectedFan.id, 0, -0.08, 0);
                }}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                title="Move Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  if (selectedPartId === 'gpu') onMoveComponent('gpu', 'gpu', -0.08, 0, 0);
                  else if (selectedFan) onMoveComponent('fan', selectedFan.id, -0.08, 0, 0);
                }}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                title="Move Left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  if (selectedPartId === 'gpu') onMoveComponent('gpu', 'gpu', 0.08, 0, 0);
                  else if (selectedFan) onMoveComponent('fan', selectedFan.id, 0.08, 0, 0);
                }}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                title="Move Right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* If a fan is selected: Quick Tilt Angles */}
            {selectedFan && onUpdateFan && (
              <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-800 text-[11px] text-zinc-400">
                <span className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3 text-zinc-400" /> Tilt:
                </span>
                <button
                  onClick={() =>
                    onUpdateFan({
                      ...selectedFan,
                      rotationAngle: Math.max(-90, currentFanAngle - 15),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono text-[10px] cursor-pointer"
                  title="Tilt -15°"
                >
                  -15°
                </button>
                <span className="font-mono text-zinc-200 text-[11px] px-1">
                  {currentFanAngle > 0 ? `+${currentFanAngle}°` : `${currentFanAngle}°`}
                </span>
                <button
                  onClick={() =>
                    onUpdateFan({
                      ...selectedFan,
                      rotationAngle: Math.min(90, currentFanAngle + 15),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono text-[10px] cursor-pointer"
                  title="Tilt +15°"
                >
                  +15°
                </button>
              </div>
            )}

            {/* Reset position button for GPU / CPU */}
            {(selectedPartId === 'gpu' || selectedPartId === 'cpu') && onResetPosition && (
              <button
                onClick={() => {
                  if (selectedPartId === 'gpu') onResetPosition('gpu');
                  else if (selectedPartId === 'cpu') onResetPosition('cpu');
                }}
                className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                title="Reset to default slot"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}

            <button
              onClick={() => onSelectPart(null)}
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              title="Deselect"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Orbit Controls Navigation Hint (Bottom Left) */}
      {!selectedPartId && (
        <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1 bg-zinc-900/80 backdrop-blur-md rounded-lg border border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-3 pointer-events-none">
          <span className="flex items-center gap-1">
            <RotateCw className="w-3 h-3 text-zinc-500" /> Left-Click: Orbit
          </span>
          <span className="text-zinc-700">•</span>
          <span className="flex items-center gap-1">
            <ZoomIn className="w-3 h-3 text-zinc-500" /> Scroll: Zoom
          </span>
          <span className="text-zinc-700">•</span>
          <span>Right-Click: Pan</span>
          <span className="text-zinc-700">•</span>
          <span className="text-zinc-300">Click & Drag Parts to Move</span>
        </div>
      )}

      {/* Thermal Gradient Legend (Bottom Right) */}
      <div className="absolute bottom-3 right-3 z-10 p-2 bg-zinc-900/80 backdrop-blur-md rounded-lg border border-zinc-800 text-[11px] text-zinc-400 hidden sm:flex items-center gap-2 pointer-events-none">
        <span className="text-zinc-500 text-[10px] uppercase font-mono">20°C</span>
        <div className="w-24 h-1.5 rounded-full bg-gradient-to-r from-[#38bdf8] via-[#2dd4bf] via-[#fbbf24] to-[#f43f5e]" />
        <span className="text-zinc-500 text-[10px] uppercase font-mono">85°C+</span>
      </div>
    </div>
  );
};
