import * as THREE from 'three';
import type {
  FanConfig,
  CpuCoolerConfig,
  GpuConfig,
  CaseChassisStyle,
} from '../../types/simulator';
import { getFanTransform, getCaseDimensions } from '../../utils/fanTransform';

export interface FanMeshGroup {
  group: THREE.Group;
  fanId: string;
  side: string;
  index: number;
  bladesMesh: THREE.Group;
  ledMesh?: THREE.Mesh;
  windCone?: THREE.Mesh;
  rpm: number;
  direction: 'intake' | 'exhaust' | 'off';
  rotationAxis: THREE.Vector3;
}

export interface CaseMeshComponents {
  caseRoot: THREE.Group;
  glassPanel: THREE.Mesh;
  frontGlassPanel?: THREE.Mesh;
  fanGroups: FanMeshGroup[];
  cpuCoolerGroup: THREE.Group;
  cpuFanBlades: THREE.Group[];
  gpuGroup: THREE.Group;
  gpuFanBlades: THREE.Group[];
  aioRadiatorGroup?: THREE.Group;
  aioTubingMesh?: THREE.Mesh;
  selectionBoxHelper?: THREE.BoxHelper;
  updateMaterials: (glassOpacity: number, wireframe: boolean, showVectors: boolean) => void;
  dispose: () => void;
}

/**
 * Builds high-fidelity procedural 3D PC components with swept fan blades,
 * detailed ATX/ITX motherboards, sculpted GPU architectures, multiple chassis styles,
 * and interactive drag metadata.
 */
export function buildPcCaseComponents(
  fans: FanConfig[],
  cpu: CpuCoolerConfig,
  gpu: GpuConfig,
  caseStyle: CaseChassisStyle = 'standard_atx',
  selectedPartId: string | null = null
): CaseMeshComponents {
  const caseRoot = new THREE.Group();
  const fanGroups: FanMeshGroup[] = [];
  const cpuFanBlades: THREE.Group[] = [];
  const gpuFanBlades: THREE.Group[] = [];

  // Shared Studio PBR Materials
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c20,
    metalness: 0.78,
    roughness: 0.34,
  });

  const darkAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c0e,
    metalness: 0.55,
    roughness: 0.55,
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x323238,
    metalness: 0.85,
    roughness: 0.28,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x101114,
    metalness: 0.25,
    roughness: 0.68,
  });

  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.22,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc87d55,
    metalness: 0.88,
    roughness: 0.28,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    metalness: 0.1,
    roughness: 0.9,
  });

  // 1. Chassis Style Flags & Shared Dimensions
  const isDualChamber = caseStyle === 'dual_chamber';
  const isInverted = caseStyle === 'inverted_layout';
  const isSolidFront = caseStyle === 'solid_front';
  const isExposedPsu = caseStyle === 'exposed_bottom_psu';
  const isMiniItx = caseStyle === 'mesh_mini_itx';
  const isOpenFrame = caseStyle === 'open_frame';
  const isTallTower = caseStyle === 'tall_full_tower';

  const dims = getCaseDimensions(caseStyle);
  const caseWidth = dims.width;
  const caseHeight = dims.height;
  const caseDepth = dims.depth;
  const mbTrayX = dims.mbTrayX;

  const caseBottomY = -caseHeight * 0.5;
  const caseTopY = caseHeight * 0.5;

  // Anodized Chassis Structural Frame Outline
  const frameGeo = new THREE.BoxGeometry(caseWidth, caseHeight, caseDepth);
  const frameEdges = new THREE.EdgesGeometry(frameGeo);
  const frameLine = new THREE.LineSegments(
    frameEdges,
    new THREE.LineBasicMaterial({ color: isOpenFrame ? 0x52525b : 0x3f3f46 })
  );
  caseRoot.add(frameLine);

  // Corner Structural Posts & Machined Aluminum Case Feet
  const postRadius = isOpenFrame ? 0.045 : 0.03;
  const postGeo = new THREE.BoxGeometry(postRadius * 2, caseHeight, postRadius * 2);
  const footGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.14, 18);
  const postCorners = [
    [-caseWidth * 0.49, -caseDepth * 0.49],
    [caseWidth * 0.49, -caseDepth * 0.49],
    [-caseWidth * 0.49, caseDepth * 0.49],
    [caseWidth * 0.49, caseDepth * 0.49],
  ];
  postCorners.forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, isOpenFrame ? gunmetalMat : darkAccentMat);
    post.position.set(px, 0, pz);
    caseRoot.add(post);

    const foot = new THREE.Mesh(footGeo, silverMetalMat);
    foot.position.set(px * 0.88, caseBottomY - 0.07, pz * 0.88);
    caseRoot.add(foot);
  });

  // Top-Front Studio I/O Header Strip (Power Ring + USB-C / USB-A)
  if (!isOpenFrame) {
    const ioBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.22), darkAccentMat);
    ioBar.position.set(0, caseTopY + 0.015, caseDepth * 0.43);
    caseRoot.add(ioBar);

    const pwrRing = new THREE.Mesh(
      new THREE.RingGeometry(0.032, 0.045, 24),
      new THREE.MeshBasicMaterial({ color: 0xe4e4e7, side: THREE.DoubleSide })
    );
    pwrRing.rotation.x = -Math.PI / 2;
    pwrRing.position.set(-0.28, caseTopY + 0.038, caseDepth * 0.43);
    caseRoot.add(pwrRing);

    const usbcPort = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.025), silverMetalMat);
    usbcPort.position.set(-0.08, caseTopY + 0.036, caseDepth * 0.43);
    caseRoot.add(usbcPort);
  }

  // Lower Basement / PSU Zone Geometry
  if (isOpenFrame) {
    // Minimal Open Bench Lower Rail & Exposed Steel PSU Mount
    const benchBase = new THREE.Mesh(
      new THREE.BoxGeometry(caseWidth * 0.96, 0.1, caseDepth * 0.96),
      gunmetalMat
    );
    benchBase.position.set(0, caseBottomY + 0.05, 0);
    caseRoot.add(benchBase);

    const psuBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 1.35), metalMat);
    psuBox.position.set(-0.25, caseBottomY + 0.52, -1.2);
    caseRoot.add(psuBox);

    const psuLabel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.7), silverMetalMat);
    psuLabel.position.set(0.46, caseBottomY + 0.52, -1.2);
    caseRoot.add(psuLabel);
  } else if (isExposedPsu) {
    // Exposed ATX Power Supply sitting visibly on floor
    const psuBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.86, 1.4), metalMat);
    psuBox.position.set(0, -1.62, -1.35);
    caseRoot.add(psuBox);

    const psuGrill = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x52525b, side: THREE.DoubleSide })
    );
    psuGrill.rotation.x = Math.PI / 2;
    psuGrill.position.set(0, -2.04, -1.35);
    caseRoot.add(psuGrill);

    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), rubberMat);
    cable.rotation.x = Math.PI / 2;
    cable.position.set(0.3, -1.62, -0.45);
    caseRoot.add(cable);

    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), gunmetalMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -2.04, 0.6);
    caseRoot.add(floorMesh);
  } else if (isDualChamber) {
    // Dual chamber: vertical PSU mounted in left rear chamber behind tray
    const rearPsu = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 1.4), metalMat);
    rearPsu.position.set(mbTrayX - 0.5, -0.7, -1.2);
    caseRoot.add(rearPsu);
  } else {
    // Enclosed PSU Basement Shroud (compact for ITX, full for ATX/Full-Tower)
    const shroudH = isMiniItx ? 0.55 : isTallTower ? 0.78 : 0.7;
    const shroudY = caseBottomY + shroudH * 0.5;
    const psuShroud = new THREE.Mesh(
      new THREE.BoxGeometry(caseWidth * 0.98, shroudH, caseDepth * 0.98),
      metalMat
    );
    psuShroud.position.set(0, shroudY, 0);
    caseRoot.add(psuShroud);

    // Perforated shroud top vent strip + cable grommet cutout
    const psuTopVent = new THREE.Mesh(
      new THREE.PlaneGeometry(caseWidth * 0.72, caseDepth * 0.55),
      gunmetalMat
    );
    psuTopVent.rotation.x = -Math.PI / 2;
    psuTopVent.position.set(0.05, caseBottomY + shroudH + 0.008, 0.2);
    caseRoot.add(psuTopVent);

    if (isTallTower) {
      // Decorative brushed PSU shroud accent bar
      const shroudTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.08, caseDepth * 0.8),
        silverMetalMat
      );
      shroudTrim.position.set(caseWidth * 0.48, shroudY + 0.15, 0);
      caseRoot.add(shroudTrim);
    }
  }

  // Front Panel Treatment (Solid / Ventilated Mesh Louvers / Panoramic Glass)
  if (isSolidFront) {
    const solidFront = new THREE.Mesh(
      new THREE.BoxGeometry(caseWidth * 0.98, caseHeight * 0.96, 0.08),
      darkAccentMat
    );
    solidFront.position.set(0, 0.05, caseDepth * 0.495);
    caseRoot.add(solidFront);

    // Side intake gills
    const gillMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.7, roughness: 0.4 });
    const leftGill = new THREE.Mesh(new THREE.BoxGeometry(0.04, caseHeight * 0.75, 0.12), gillMat);
    leftGill.position.set(-caseWidth * 0.48, 0.05, caseDepth * 0.44);
    caseRoot.add(leftGill);

    const rightGill = new THREE.Mesh(new THREE.BoxGeometry(0.04, caseHeight * 0.75, 0.12), gillMat);
    rightGill.position.set(caseWidth * 0.48, 0.05, caseDepth * 0.44);
    caseRoot.add(rightGill);
  } else if (!isDualChamber && !isOpenFrame) {
    // Sleek ventilated horizontal mesh louver bars across open front
    const slatCount = isMiniItx ? 8 : isTallTower ? 13 : 11;
    const slatGeo = new THREE.BoxGeometry(caseWidth * 0.86, 0.028, 0.035);
    for (let s = 0; s < slatCount; s++) {
      const slat = new THREE.Mesh(slatGeo, gunmetalMat);
      const yRange = caseHeight * 0.65;
      slat.position.set(0, -yRange * 0.35 + (s / (slatCount - 1)) * yRange, caseDepth * 0.492);
      caseRoot.add(slat);
    }
  }

  // Motherboard Tray Spine + Rubber Cable Grommets
  const trayHeight = isMiniItx ? 2.2 : isTallTower ? 3.2 : 2.8;
  const trayDepth = isMiniItx ? 2.9 : isTallTower ? 4.2 : 3.8;
  const mbTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, trayHeight, trayDepth),
    metalMat
  );
  mbTray.position.set(mbTrayX, 0.2, -0.1);
  caseRoot.add(mbTray);

  // Rubber cable routing grommets along front edge of motherboard tray
  const grommetDir = isInverted ? -0.04 : 0.04;
  for (let g = 0; g < 3; g++) {
    const grommet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.16), rubberMat);
    grommet.position.set(mbTrayX + grommetDir, 0.85 - g * 0.62, isMiniItx ? 0.82 : 1.05);
    caseRoot.add(grommet);
  }

  // Rear Wall & Slotted PCIe Expansion Brackets
  if (!isOpenFrame) {
    const rearWall = new THREE.Mesh(
      new THREE.BoxGeometry(caseWidth * 0.98, trayHeight, 0.05),
      metalMat
    );
    rearWall.position.set(0, 0.2, -caseDepth * 0.495);
    caseRoot.add(rearWall);
  }

  const pcieY = isInverted ? 0.8 : -0.7;
  const pcieX = isInverted ? -0.1 : 0.1;
  const pcieSlotCount = isMiniItx ? 3 : 6;
  for (let s = 0; s < pcieSlotCount; s++) {
    const slotCover = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.05), gunmetalMat);
    slotCover.position.set(pcieX, pcieY + (s - pcieSlotCount / 2) * 0.14, -caseDepth * 0.49);
    caseRoot.add(slotCover);
  }

  // Tempered Glass Side Panel + 4 Anodized Thumbscrews
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.8,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const glassPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, caseHeight * 0.92, caseDepth * 0.98),
    glassMat
  );
  const glassX = isInverted ? -caseWidth * 0.49 : caseWidth * 0.49;
  glassPanel.position.set(glassX, 0.05, 0);
  glassPanel.renderOrder = 50;
  glassPanel.visible = !isOpenFrame;
  caseRoot.add(glassPanel);

  if (!isOpenFrame) {
    const thumbGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.07, 14);
    const thumbOffsets = [
      [caseHeight * 0.41, caseDepth * 0.44],
      [caseHeight * 0.41, -caseDepth * 0.44],
      [-caseHeight * 0.36, caseDepth * 0.44],
      [-caseHeight * 0.36, -caseDepth * 0.44],
    ];
    thumbOffsets.forEach(([ty, tz]) => {
      const thumb = new THREE.Mesh(thumbGeo, silverMetalMat);
      thumb.rotation.z = Math.PI / 2;
      thumb.position.set(glassX + (isInverted ? -0.02 : 0.02), ty, tz);
      caseRoot.add(thumb);
    });
  }

  // Optional Front Glass Panel for Panoramic Dual Chamber / Full-Tower builds
  let frontGlassPanel: THREE.Mesh | undefined;
  if (isDualChamber) {
    frontGlassPanel = new THREE.Mesh(
      new THREE.BoxGeometry(caseWidth * 0.98, caseHeight * 0.92, 0.04),
      glassMat
    );
    frontGlassPanel.position.set(0, 0.05, caseDepth * 0.49);
    frontGlassPanel.renderOrder = 50;
    caseRoot.add(frontGlassPanel);
  }

  // 2. High-Detail ATX / ITX Motherboard Assembly
  const mbGroup = buildMotherboardGroup({
    mbTrayX,
    isInverted,
    isMiniItx,
    metalMat,
    darkAccentMat,
    gunmetalMat,
    pcbMat,
    silverMetalMat,
    copperMat,
    rubberMat,
  });
  caseRoot.add(mbGroup);

  // 3. CPU Cooler Group (Positionable via offsets and draggable)
  const cpuCoolerGroup = new THREE.Group();
  const cpuYBase = isInverted ? -0.45 : isMiniItx ? 0.5 : 0.65;
  const cpuYOffset = cpu.offsetY || 0;
  const cpuZOffset = cpu.offsetZ || 0;
  const mbOffsetX = isInverted ? -0.07 : 0.07;
  const cpuDirX = isInverted ? -1 : 1;
  cpuCoolerGroup.position.set(
    mbTrayX + mbOffsetX + cpuDirX * 0.18,
    cpuYBase + cpuYOffset,
    -0.4 + cpuZOffset
  );

  cpuCoolerGroup.userData = { isDraggable: true, partType: 'cpu', id: 'cpu' };

  let aioRadiatorGroup: THREE.Group | undefined;
  let aioTubingMesh: THREE.Mesh | undefined;

  if (cpu.type === 'aio_liquid') {
    const pump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.2, 32),
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.9, roughness: 0.15 })
    );
    pump.rotation.z = Math.PI / 2;
    cpuCoolerGroup.add(pump);

    const pumpRing = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.22, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(cpu.rgbColor), side: THREE.DoubleSide })
    );
    pumpRing.rotation.y = cpuDirX * (Math.PI / 2);
    pumpRing.position.set(cpuDirX * 0.11, 0, 0);
    cpuCoolerGroup.add(pumpRing);

    // Twin 90° rotary coolant fittings on pump side
    for (let f = -1; f <= 1; f += 2) {
      const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 12), gunmetalMat);
      fitting.position.set(cpuDirX * 0.05, 0.24, f * 0.08);
      cpuCoolerGroup.add(fitting);
    }

    aioRadiatorGroup = new THREE.Group();
    aioRadiatorGroup.userData = { isDraggable: true, partType: 'cpu', id: 'cpu' };
    const radLength = cpu.aioRadiatorSize === 360 ? 3.4 : cpu.aioRadiatorSize === 280 ? 2.8 : 2.4;
    const radWidth = cpu.aioRadiatorSize === 280 ? 1.4 : 1.2;
    const rad = new THREE.Mesh(new THREE.BoxGeometry(radWidth, 0.25, radLength), darkAccentMat);
    aioRadiatorGroup.add(rad);

    // Finned core inside radiator
    const radCore = new THREE.Mesh(
      new THREE.BoxGeometry(radWidth * 0.88, 0.26, radLength * 0.9),
      gunmetalMat
    );
    aioRadiatorGroup.add(radCore);

    if (cpu.aioMountLocation === 'top') {
      aioRadiatorGroup.position.set(0, dims.topY - 0.1, 0);
    } else if (cpu.aioMountLocation === 'front') {
      aioRadiatorGroup.position.set(0, 0.2, dims.frontZ - 0.05);
      aioRadiatorGroup.rotation.x = Math.PI / 2;
    } else {
      aioRadiatorGroup.position.set(mbTrayX + cpuDirX * 0.15, 0.2, 0.6);
      aioRadiatorGroup.rotation.z = Math.PI / 2;
    }
    caseRoot.add(aioRadiatorGroup);

    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
    const curve1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cpuCoolerGroup.position.x, cpuCoolerGroup.position.y + 0.18, cpuCoolerGroup.position.z),
      new THREE.Vector3(0.25, 1.25, 0.05),
      new THREE.Vector3(aioRadiatorGroup.position.x, aioRadiatorGroup.position.y - 0.15, aioRadiatorGroup.position.z + 0.4),
    ]);
    aioTubingMesh = new THREE.Mesh(new THREE.TubeGeometry(curve1, 24, 0.048, 10, false), tubeMat);
    caseRoot.add(aioTubingMesh);
  } else {
    // High-detail Air Cooler Tower (Single / Dual / Low Profile)
    const isDual = cpu.type === 'air_dual_tower';
    const isLowProfile = cpu.type === 'air_low_profile';
    const towerWidth = isLowProfile ? 0.34 : isDual ? 0.9 : 0.62;
    const towerHeight = isLowProfile ? 0.85 : 1.2;
    const towerDepth = isDual ? 0.92 : 0.56;

    // Copper heatpipes with top end-caps
    for (let p = -2; p <= 2; p++) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, towerHeight + 0.06, 12),
        copperMat
      );
      pipe.position.set(cpuDirX * (0.18 + Math.abs(p) * 0.025), 0, p * 0.075);
      cpuCoolerGroup.add(pipe);
    }

    // Layered fin stack plates (more detailed than single solid box)
    const finLayers = 6;
    const finHeight = (towerHeight * 0.92) / finLayers;
    for (let f = 0; f < finLayers; f++) {
      const finPlate = new THREE.Mesh(
        new THREE.BoxGeometry(towerWidth, finHeight * 0.72, towerDepth),
        f === finLayers - 1 ? gunmetalMat : silverMetalMat
      );
      finPlate.position.set(
        cpuDirX * (isLowProfile ? 0.18 : 0.3),
        -towerHeight * 0.42 + f * finHeight,
        0
      );
      cpuCoolerGroup.add(finPlate);
    }

    const coolerFanGroup = createFanUnit(
      isLowProfile ? 95 : 120,
      cpu.fanRpm,
      cpu.rgbColor,
      'exhaust',
      true
    );
    coolerFanGroup.group.position.set(
      cpuDirX * (isLowProfile ? 0.36 : 0.3),
      0.04,
      isDual ? 0.55 : isLowProfile ? 0 : 0.36
    );
    if (isLowProfile) {
      coolerFanGroup.group.rotation.y = cpuDirX * (Math.PI / 2);
    }
    cpuCoolerGroup.add(coolerFanGroup.group);
    cpuFanBlades.push(coolerFanGroup.bladesMesh);

    if (isDual) {
      const midFanGroup = createFanUnit(120, cpu.fanRpm, cpu.rgbColor, 'exhaust', true);
      midFanGroup.group.position.set(cpuDirX * 0.3, 0.04, -0.04);
      cpuCoolerGroup.add(midFanGroup.group);
      cpuFanBlades.push(midFanGroup.bladesMesh);
    }
  }

  cpuCoolerGroup.traverse((child) => {
    child.userData = { isDraggable: true, partType: 'cpu', id: 'cpu' };
  });

  caseRoot.add(cpuCoolerGroup);

  // 4. High-Detail GPU Architectures (Triple, Dual, Founders FE Flow-Through, Blower, Hybrid AIO)
  const gpuGroup = new THREE.Group();
  if (gpu.enabled) {
    buildGpuAssembly({
      gpu,
      gpuGroup,
      gpuFanBlades,
      isInverted,
      isMiniItx,
      metalMat,
      darkAccentMat,
      gunmetalMat,
      pcbMat,
      silverMetalMat,
      copperMat,
      rubberMat,
    });
    caseRoot.add(gpuGroup);
  }

  // 5. Modular Case Fans (Front, Top, Rear, Bottom, Side, Custom)
  let selectedTarget: THREE.Object3D | null =
    selectedPartId === 'cpu'
      ? cpuCoolerGroup
      : selectedPartId === 'gpu' && gpu.enabled
      ? gpuGroup
      : null;

  fans.forEach((f) => {
    if (!f.enabled || f.direction === 'off') return;

    const fanUnit = createFanUnit(f.size, f.rpm, f.rgbColor, f.direction);
    fanUnit.fanId = f.id;
    fanUnit.side = f.position;
    fanUnit.index = f.index;

    fanUnit.group.userData = {
      isDraggable: true,
      partType: 'fan',
      fanId: f.id,
      side: f.position,
      index: f.index,
    };
    fanUnit.group.traverse((child) => {
      child.userData = {
        isDraggable: true,
        partType: 'fan',
        fanId: f.id,
        side: f.position,
        index: f.index,
      };
    });

    const transform = getFanTransform(f, caseStyle);
    fanUnit.group.position.copy(transform.position);
    fanUnit.group.quaternion.copy(transform.quaternion);
    fanUnit.rotationAxis.copy(transform.rotationAxis);

    if (selectedPartId === f.id) {
      selectedTarget = fanUnit.group;
    }

    caseRoot.add(fanUnit.group);
    fanGroups.push(fanUnit);
  });

  let selectionBoxHelper: THREE.BoxHelper | undefined;
  if (selectedTarget) {
    caseRoot.updateMatrixWorld(true);
    selectionBoxHelper = new THREE.BoxHelper(selectedTarget, 0x38bdf8);
    caseRoot.add(selectionBoxHelper);
  }

  const updateMaterials = (glassOpacity: number, wireframe: boolean, showVectors: boolean) => {
    glassMat.opacity = Math.max(0.02, glassOpacity * 0.35);
    glassMat.visible = !isOpenFrame && glassOpacity > 0.01;
    metalMat.wireframe = wireframe;
    darkAccentMat.wireframe = wireframe;
    gunmetalMat.wireframe = wireframe;
    pcbMat.wireframe = wireframe;
    silverMetalMat.wireframe = wireframe;
    copperMat.wireframe = wireframe;

    fanGroups.forEach((f) => {
      if (f.windCone) {
        f.windCone.visible = showVectors && f.direction !== 'off';
      }
    });
  };

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    caseRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        mesh.geometry.dispose();
        disposedGeos.add(mesh.geometry);
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        });
      }
    });
  };

  return {
    caseRoot,
    glassPanel,
    frontGlassPanel,
    fanGroups,
    cpuCoolerGroup,
    cpuFanBlades,
    gpuGroup,
    gpuFanBlades,
    aioRadiatorGroup,
    aioTubingMesh,
    selectionBoxHelper,
    updateMaterials,
    dispose,
  };
}

interface MotherboardBuildOptions {
  mbTrayX: number;
  isInverted: boolean;
  isMiniItx: boolean;
  metalMat: THREE.Material;
  darkAccentMat: THREE.Material;
  gunmetalMat: THREE.Material;
  pcbMat: THREE.Material;
  silverMetalMat: THREE.Material;
  copperMat: THREE.Material;
  rubberMat: THREE.Material;
}

/**
 * Builds a high-detail motherboard assembly: finned VRM heatsinks + copper heatpipe,
 * rear I/O shroud, CPU retention socket, 4 DIMM RAM modules, reinforced PCIe slots,
 * M.2 NVMe heatsink armor, PCH heatsink, CMOS battery, and 24-pin power cabling.
 */
function buildMotherboardGroup(opts: MotherboardBuildOptions): THREE.Group {
  const {
    mbTrayX,
    isInverted,
    isMiniItx,
    metalMat,
    darkAccentMat,
    gunmetalMat,
    pcbMat,
    silverMetalMat,
    copperMat,
    rubberMat,
  } = opts;

  const mbGroup = new THREE.Group();
  const dirX = isInverted ? -1 : 1;
  const dirY = isInverted ? -1 : 1;
  mbGroup.position.set(mbTrayX + dirX * 0.07, 0.2, -0.4);

  const pcbH = isMiniItx ? 1.55 : 2.45;
  const pcbD = isMiniItx ? 1.55 : 2.25;

  // Main 8-layer Matte Obsidian PCB
  const mbPcb = new THREE.Mesh(new THREE.BoxGeometry(0.04, pcbH, pcbD), pcbMat);
  mbGroup.add(mbPcb);

  // Subtle etched PCB bus trace accent lines
  const traceMat = new THREE.MeshBasicMaterial({ color: 0x27272a });
  for (let t = 0; t < 3; t++) {
    const trace = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, pcbD * 0.42), traceMat);
    trace.position.set(0, dirY * (0.12 - t * 0.045), 0.12);
    mbGroup.add(trace);
  }

  // Brass / Steel Standoff Studs at PCB corners
  const standoffGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8);
  [
    [pcbH * 0.45, pcbD * 0.45],
    [pcbH * 0.45, -pcbD * 0.45],
    [-pcbH * 0.45, pcbD * 0.45],
    [-pcbH * 0.45, -pcbD * 0.45],
  ].forEach(([sy, sz]) => {
    const stud = new THREE.Mesh(standoffGeo, silverMetalMat);
    stud.rotation.z = Math.PI / 2;
    stud.position.set(dirX * 0.015, sy, sz);
    mbGroup.add(stud);
  });

  // Rear I/O Anodized Armor Shroud + Top & Side Finned VRM Heatsinks
  const ioShroud = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, isMiniItx ? 0.65 : 0.92, 0.28),
    darkAccentMat
  );
  ioShroud.position.set(dirX * 0.12, dirY * (isMiniItx ? 0.35 : 0.55), -pcbD * 0.43);
  mbGroup.add(ioShroud);

  // VRM Top Block with machined fin tiers
  for (let f = 0; f < 3; f++) {
    const vrmFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, isMiniItx ? 0.65 : 0.92),
      f % 2 === 0 ? gunmetalMat : metalMat
    );
    vrmFin.position.set(
      dirX * 0.1,
      dirY * (isMiniItx ? 0.62 - f * 0.09 : 1.02 - f * 0.095),
      -0.15
    );
    mbGroup.add(vrmFin);
  }

  // Chrome-copper VRM heatpipe linking side and top VRM blocks
  const vrmPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, isMiniItx ? 0.65 : 0.85, 10),
    copperMat
  );
  vrmPipe.rotation.x = Math.PI / 2.6;
  vrmPipe.position.set(dirX * 0.14, dirY * (isMiniItx ? 0.5 : 0.82), -0.45);
  mbGroup.add(vrmPipe);

  // CPU Socket Retention Bracket & Nickel IHS
  const socketBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.42), gunmetalMat);
  socketBase.position.set(dirX * 0.03, dirY * (isMiniItx ? 0.22 : 0.45), -0.02);
  mbGroup.add(socketBase);

  const cpuIhs = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.3), silverMetalMat);
  cpuIhs.position.set(dirX * 0.05, dirY * (isMiniItx ? 0.22 : 0.45), -0.02);
  mbGroup.add(cpuIhs);

  // DDR5 RAM DIMMs (2 slots on Mini-ITX, 4 slots on ATX)
  const dimmCount = isMiniItx ? 2 : 4;
  const dimmStartZ = isMiniItx ? 0.34 : 0.22;
  for (let r = 0; r < dimmCount; r++) {
    const zSlot = dimmStartZ + r * 0.085;
    // DIMM socket slot latch base
    const slotBase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.58, 0.05), darkAccentMat);
    slotBase.position.set(dirX * 0.03, dirY * (isMiniItx ? 0.22 : 0.45), zSlot);
    mbGroup.add(slotBase);

    // Sculpted aluminum RAM heatspreader
    const ramStick = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.036), gunmetalMat);
    ramStick.position.set(dirX * 0.09, dirY * (isMiniItx ? 0.22 : 0.45), zSlot);
    mbGroup.add(ramStick);

    // Brushed top light/accent crest
    const ramTopBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.5, 0.028),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    ramTopBar.position.set(dirX * 0.16, dirY * (isMiniItx ? 0.22 : 0.45), zSlot);
    mbGroup.add(ramTopBar);
  }

  // Primary M.2 NVMe Finned Armor Heatsink (between CPU socket & primary PCIe slot)
  const m2Shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.65), gunmetalMat);
  m2Shield.position.set(dirX * 0.055, dirY * (isMiniItx ? -0.15 : -0.18), -0.08);
  mbGroup.add(m2Shield);

  const m2Trim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.62), copperMat);
  m2Trim.position.set(dirX * 0.1, dirY * (isMiniItx ? -0.15 : -0.18), -0.08);
  mbGroup.add(m2Trim);

  // Reinforced Steel-Armored PCIe x16 Slot(s)
  const pciePrimary = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.88), silverMetalMat);
  pciePrimary.position.set(dirX * 0.055, dirY * (isMiniItx ? -0.45 : -0.58), -0.22);
  mbGroup.add(pciePrimary);

  if (!isMiniItx) {
    const pcieSecondary = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.88), gunmetalMat);
    pcieSecondary.position.set(dirX * 0.05, dirY * -0.95, -0.22);
    mbGroup.add(pcieSecondary);

    // Secondary M.2 + Faceted PCH Chipset Heatsink
    const pchBlock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.48), gunmetalMat);
    pchBlock.position.set(dirX * 0.06, dirY * -0.78, 0.56);
    mbGroup.add(pchBlock);

    const pchAccent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.36), silverMetalMat);
    pchAccent.position.set(dirX * 0.115, dirY * -0.78, 0.56);
    mbGroup.add(pchAccent);

    // Silver CR2032 CMOS Battery
    const cmos = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 18), silverMetalMat);
    cmos.rotation.z = Math.PI / 2;
    cmos.position.set(dirX * 0.035, dirY * -0.76, -0.55);
    mbGroup.add(cmos);
  }

  // 24-Pin ATX Power Header + Braided Cable Loop
  const atxHeader = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.08), darkAccentMat);
  atxHeader.position.set(dirX * 0.065, dirY * 0.2, pcbD * 0.44);
  mbGroup.add(atxHeader);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(dirX * 0.11, dirY * 0.2, pcbD * 0.44),
    new THREE.Vector3(dirX * 0.2, dirY * 0.2, pcbD * 0.56),
    new THREE.Vector3(-dirX * 0.02, dirY * 0.2, pcbD * 0.64),
  ]);
  const cable24Pin = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 12, 0.055, 8, false),
    rubberMat
  );
  mbGroup.add(cable24Pin);

  return mbGroup;
}

interface GpuBuildOptions {
  gpu: GpuConfig;
  gpuGroup: THREE.Group;
  gpuFanBlades: THREE.Group[];
  isInverted: boolean;
  isMiniItx: boolean;
  metalMat: THREE.Material;
  darkAccentMat: THREE.Material;
  gunmetalMat: THREE.Material;
  pcbMat: THREE.Material;
  silverMetalMat: THREE.Material;
  copperMat: THREE.Material;
  rubberMat: THREE.Material;
}

/**
 * Builds distinct high-detail 3D GPU geometries for Triple Axial, Dual Axial,
 * Founders Edition Flow-Through, Radial Turbine Blower, and Liquid Hybrid AIO.
 */
function buildGpuAssembly(opts: GpuBuildOptions): void {
  const {
    gpu,
    gpuGroup,
    gpuFanBlades,
    isInverted,
    isMiniItx,
    metalMat,
    darkAccentMat,
    gunmetalMat,
    pcbMat,
    silverMetalMat,
    copperMat,
    rubberMat,
  } = opts;

  const isTriple = gpu.coolingType === 'open_air_triple';
  const isFE = gpu.coolingType === 'flow_through_fe';
  const isBlower = gpu.coolingType === 'blower';
  const isHybrid = gpu.coolingType === 'hybrid_aio_gpu';

  const gpuLength = isTriple ? (isMiniItx ? 2.45 : 2.85) : isFE || isBlower ? 2.45 : 2.05;
  const gpuWidth = isMiniItx ? 1.0 : 1.15;
  const gpuHeight = isHybrid ? 0.28 : isBlower ? 0.38 : 0.48;

  const gpuX = gpu.offsetX || 0;
  const gpuY = gpu.offsetY || 0;
  const gpuZ = gpu.offsetZ || 0;
  const baseGpuY = isInverted ? 0.75 : isMiniItx ? -0.35 : -0.5;

  if (gpu.mounting === 'horizontal') {
    gpuGroup.position.set(-0.2 + gpuX, baseGpuY + gpuY, -0.3 + gpuZ);
  } else {
    gpuGroup.position.set(0.62 + gpuX, (isInverted ? 0.6 : -0.4) + gpuY, -0.3 + gpuZ);
    gpuGroup.rotation.z = Math.PI / 2;
  }

  gpuGroup.userData = { isDraggable: true, partType: 'gpu', id: 'gpu' };

  // Full-Length Slotted Brushed Backplate
  const backplateLength = isFE ? gpuLength * 0.56 : gpuLength;
  const backplateZ = isFE ? -gpuLength * 0.22 : 0;
  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(gpuWidth, 0.035, backplateLength),
    gunmetalMat
  );
  backplate.position.set(0, 0.035, backplateZ);
  gpuGroup.add(backplate);

  // PCB (Half-length V-PCB for FE flow-through, full-length for others)
  const pcbLen = isFE ? gpuLength * 0.58 : gpuLength * 0.96;
  const pcbZ = isFE ? -gpuLength * 0.2 : 0;
  const gpuPcb = new THREE.Mesh(new THREE.BoxGeometry(gpuWidth * 0.94, 0.045, pcbLen), pcbMat);
  gpuPcb.position.set(0, -0.01, pcbZ);
  gpuGroup.add(gpuPcb);

  if (isHybrid) {
    // Sleek Low-Profile Full-Cover Liquid Block + Copper Inspection Window
    const blockBody = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth, gpuHeight * 0.8, gpuLength),
      darkAccentMat
    );
    blockBody.position.set(0, -gpuHeight * 0.4, 0);
    gpuGroup.add(blockBody);

    const copperCore = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth * 0.5, 0.06, gpuLength * 0.42),
      copperMat
    );
    copperCore.position.set(0.05, -gpuHeight * 0.8, -0.15);
    gpuGroup.add(copperCore);

    // Rotary fittings + dual braided coolant tubes exiting top-front
    for (let f = -1; f <= 1; f += 2) {
      const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 14), silverMetalMat);
      fitting.position.set(gpuWidth * 0.46, -0.1, 0.2 + f * 0.14);
      gpuGroup.add(fitting);

      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(gpuWidth * 0.46, -0.1, 0.2 + f * 0.14),
        new THREE.Vector3(gpuWidth * 0.65, 0.18, 0.6 + f * 0.12),
        new THREE.Vector3(0.45, 0.35, 1.45 + f * 0.12),
      ]);
      const hose = new THREE.Mesh(
        new THREE.TubeGeometry(hoseCurve, 18, 0.042, 8, false),
        rubberMat
      );
      gpuGroup.add(hose);
    }

    // Single auxiliary VRM cooling fan at front tail of card
    const vrmFan = createFanUnit(85, gpu.fanRpm, gpu.rgbColor, 'intake', true);
    vrmFan.group.position.set(0, -gpuHeight * 0.78, gpuLength * 0.3);
    vrmFan.group.rotation.x = Math.PI / 2;
    gpuGroup.add(vrmFan.group);
    gpuFanBlades.push(vrmFan.bladesMesh);
  } else if (isBlower) {
    // Enclosed Turbine Workstation Shroud + Chamfered Ridges + Radial Impeller
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth, gpuHeight * 0.85, gpuLength),
      metalMat
    );
    shroud.position.set(0, -gpuHeight * 0.44, 0);
    gpuGroup.add(shroud);

    // Vapor-chamber recessed top stripe
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth * 0.3, 0.04, gpuLength * 0.72),
      gunmetalMat
    );
    strip.position.set(0, -gpuHeight * 0.88, -0.15);
    gpuGroup.add(strip);

    // Single recessed radial blower impeller at the front end
    const blowerFan = createFanUnit(95, gpu.fanRpm, gpu.rgbColor, 'intake', true);
    blowerFan.group.position.set(0, -gpuHeight * 0.84, gpuLength * 0.28);
    blowerFan.group.rotation.x = Math.PI / 2;
    gpuGroup.add(blowerFan.group);
    gpuFanBlades.push(blowerFan.bladesMesh);
  } else if (isFE) {
    // Iconic Titanium Hourglass X-Frame + Flow-Through Exposed Fin Matrix
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x71717a,
      metalness: 0.92,
      roughness: 0.22,
    });
    const finDarkMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.65,
      roughness: 0.4,
    });

    const finCore = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth * 0.92, gpuHeight * 0.72, gpuLength * 0.92),
      finDarkMat
    );
    finCore.position.set(0, -gpuHeight * 0.42, 0);
    gpuGroup.add(finCore);

    // Titanium outer perimeter unibody frame rails
    const frontRim = new THREE.Mesh(new THREE.BoxGeometry(gpuWidth, gpuHeight * 0.82, 0.14), titaniumMat);
    frontRim.position.set(0, -gpuHeight * 0.42, gpuLength * 0.47);
    gpuGroup.add(frontRim);

    const midSpine = new THREE.Mesh(new THREE.BoxGeometry(gpuWidth, gpuHeight * 0.82, 0.18), titaniumMat);
    midSpine.position.set(0, -gpuHeight * 0.42, 0);
    gpuGroup.add(midSpine);

    // Bottom Intake Fan (rear-half under PCB/fin stack)
    const bottomFeFan = createFanUnit(95, gpu.fanRpm, gpu.rgbColor, 'intake', true);
    bottomFeFan.group.position.set(0, -gpuHeight * 0.8, -gpuLength * 0.24);
    bottomFeFan.group.rotation.x = Math.PI / 2;
    gpuGroup.add(bottomFeFan.group);
    gpuFanBlades.push(bottomFeFan.bladesMesh);

    // Top Flow-Through Fan (front half blowing straight upward through open fin stack!)
    const flowThruFan = createFanUnit(95, gpu.fanRpm, gpu.rgbColor, 'exhaust', true);
    flowThruFan.group.position.set(0, 0.04, gpuLength * 0.24);
    flowThruFan.group.rotation.x = -Math.PI / 2;
    gpuGroup.add(flowThruFan.group);
    gpuFanBlades.push(flowThruFan.bladesMesh);
  } else {
    // Open-Air Dual / Triple Axial Cooler (Segmented Heatsink + 4 Copper Heatpipes + Shroud)
    const finBlock = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth * 0.94, gpuHeight * 0.58, gpuLength * 0.94),
      silverMetalMat
    );
    finBlock.position.set(0, -gpuHeight * 0.34, 0);
    gpuGroup.add(finBlock);

    // 4 visible copper heatpipes along outer card flank
    for (let h = 0; h < 4; h++) {
      const hp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, gpuLength * 0.86, 10),
        copperMat
      );
      hp.rotation.x = Math.PI / 2;
      hp.position.set(gpuWidth * 0.48, -gpuHeight * (0.2 + h * 0.12), 0);
      gpuGroup.add(hp);
    }

    // Gunmetal Shroud Frame
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(gpuWidth, gpuHeight * 0.22, gpuLength),
      metalMat
    );
    shroud.position.set(0, -gpuHeight * 0.7, 0);
    gpuGroup.add(shroud);

    const fanCount = isTriple ? 3 : 2;
    const fanSpan = gpuLength * 0.74;
    for (let f = 0; f < fanCount; f++) {
      const zOffset = -fanSpan / 2 + (fanSpan / (fanCount - 1)) * f;
      const gpuFan = createFanUnit(95, gpu.fanRpm, gpu.rgbColor, 'intake', true);
      gpuFan.group.position.set(0, -gpuHeight * 0.74, zOffset);
      gpuFan.group.rotation.x = Math.PI / 2;
      gpuGroup.add(gpuFan.group);
      gpuFanBlades.push(gpuFan.bladesMesh);
    }
  }

  // Side accent nameplate + 12VHPWR power cable
  const logo = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.1, 0.65),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(gpu.rgbColor) })
  );
  logo.position.set(gpuWidth * 0.51, -gpuHeight * 0.42, 0.05);
  gpuGroup.add(logo);

  const pwrPlug = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), rubberMat);
  pwrPlug.position.set(gpuWidth * 0.46, 0.03, 0.32);
  gpuGroup.add(pwrPlug);

  gpuGroup.traverse((child) => {
    child.userData = { isDraggable: true, partType: 'gpu', id: 'gpu' };
  });
}

/**
 * Builds a realistic hollow-bore fan housing with chamfered cutout, anti-vibration rubber corner pads,
 * rear motor stator struts, central brushed bearing cap, and 9 swept curved airfoil fan blades.
 */
function createFanUnit(
  size: number,
  rpm: number,
  rgbColor: string,
  direction: 'intake' | 'exhaust' | 'off',
  isCompact = false
): FanMeshGroup {
  const group = new THREE.Group();
  const scale = size === 200 ? 1.5 : size === 140 ? 1.15 : size === 95 ? 0.76 : size === 85 ? 0.68 : 1.0;
  const radius = 0.5 * scale;
  const depth = (isCompact ? 0.11 : 0.18) * scale;
  const halfSide = radius * 1.04;
  const boreRadius = radius * 0.92;

  // Hollow Square Shroud Frame via Shape + circular bore hole
  const frameShape = new THREE.Shape();
  const chamfer = 0.08 * scale;
  frameShape.moveTo(-halfSide + chamfer, -halfSide);
  frameShape.lineTo(halfSide - chamfer, -halfSide);
  frameShape.lineTo(halfSide, -halfSide + chamfer);
  frameShape.lineTo(halfSide, halfSide - chamfer);
  frameShape.lineTo(halfSide - chamfer, halfSide);
  frameShape.lineTo(-halfSide + chamfer, halfSide);
  frameShape.lineTo(-halfSide, halfSide - chamfer);
  frameShape.lineTo(-halfSide, -halfSide + chamfer);
  frameShape.closePath();

  const boreHole = new THREE.Path();
  boreHole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
  frameShape.holes.push(boreHole);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 2,
    curveSegments: 24,
  });
  frameGeo.translate(0, 0, -depth * 0.5);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.38,
    metalness: 0.62,
  });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  group.add(frame);

  // 4 Anti-Vibration Corner Rubber Pads
  const padGeo = new THREE.BoxGeometry(0.11 * scale, 0.11 * scale, depth * 1.06);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 });
  [
    [-halfSide * 0.86, -halfSide * 0.86],
    [halfSide * 0.86, -halfSide * 0.86],
    [-halfSide * 0.86, halfSide * 0.86],
    [halfSide * 0.86, halfSide * 0.86],
  ].forEach(([cx, cy]) => {
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(cx, cy, 0);
    group.add(pad);
  });

  // 4 Rear Motor Support Stator Struts
  const strutMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.5, roughness: 0.5 });
  const strutGeo = new THREE.BoxGeometry(boreRadius * 0.95, 0.028 * scale, 0.018 * scale);
  for (let s = 0; s < 4; s++) {
    const strut = new THREE.Mesh(strutGeo, strutMat);
    const ang = (s * Math.PI) / 2 + 0.35;
    strut.position.set(
      Math.cos(ang) * boreRadius * 0.46,
      Math.sin(ang) * boreRadius * 0.46,
      -depth * 0.42
    );
    strut.rotation.z = ang;
    group.add(strut);
  }

  // Slim Perimeter Accent Ring
  const ringGeo = new THREE.RingGeometry(boreRadius * 0.97, boreRadius * 1.01, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(rgbColor),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const ledRing = new THREE.Mesh(ringGeo, ringMat);
  ledRing.position.set(0, 0, depth * 0.52);
  group.add(ledRing);

  // Rotating Rotor Hub + 9 Swept Curved Airfoil Fan Blades
  const bladesMesh = new THREE.Group();

  const hubGeo = new THREE.CylinderGeometry(radius * 0.28, radius * 0.29, depth * 0.78, 24);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    metalness: 0.75,
    roughness: 0.28,
  });
  const hub = new THREE.Mesh(hubGeo, hubMat);
  hub.rotation.x = Math.PI / 2;
  bladesMesh.add(hub);

  // Brushed Aluminum Central Bearing Cap
  const capGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, depth * 0.82, 24);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.rotation.x = Math.PI / 2;
  bladesMesh.add(cap);

  // Swept Curved Blade Profile (1 shared ExtrudeGeometry cloned for 9 blades)
  const bladeLen = boreRadius * 0.66;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.045 * scale);
  bladeShape.quadraticCurveTo(bladeLen * 0.45, 0.04 * scale, bladeLen, 0.11 * scale);
  bladeShape.quadraticCurveTo(bladeLen * 1.03, 0.04 * scale, bladeLen * 0.94, -0.075 * scale);
  bladeShape.quadraticCurveTo(bladeLen * 0.45, -0.095 * scale, 0, -0.045 * scale);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.016 * scale,
    bevelEnabled: false,
    curveSegments: 8,
  });
  bladeGeo.translate(radius * 0.25, 0, -0.008 * scale);

  const bladeCount = 9;
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.22,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
  });

  const pitchSign = direction === 'exhaust' ? -1 : 1;
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = angle;

    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.x = pitchSign * 0.56;
    bladeHolder.add(blade);
    bladesMesh.add(bladeHolder);
  }

  group.add(bladesMesh);

  // Directional wind cone (sleek translucent airflow indicator)
  const coneGeo = new THREE.ConeGeometry(radius * 0.78, 1.1 * scale, 24, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: direction === 'intake' ? 0x38bdf8 : 0xf43f5e,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const windCone = new THREE.Mesh(coneGeo, coneMat);
  windCone.rotation.x = Math.PI / 2;
  windCone.position.set(0, 0, 0.7 * scale);
  windCone.visible = false;
  group.add(windCone);

  return {
    group,
    fanId: '',
    side: '',
    index: 0,
    bladesMesh,
    ledMesh: ledRing,
    windCone,
    rpm,
    direction,
    rotationAxis: new THREE.Vector3(0, 0, 1),
  };
}
