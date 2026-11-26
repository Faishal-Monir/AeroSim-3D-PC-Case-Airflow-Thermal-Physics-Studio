import * as THREE from 'three';
import type {
  FanConfig,
  CpuCoolerConfig,
  GpuConfig,
  SimulationSettings,
  ParticleBlurStyle,
  CaseChassisStyle,
} from '../../types/simulator';
import { getFanTransform, getCaseDimensions } from '../../utils/fanTransform';

export class ParticleSimulator {
  public points: THREE.Points;
  public trails: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private trailGeometry: THREE.BufferGeometry;
  private trailMaterial: THREE.LineBasicMaterial;

  private maxParticles: number;
  private activeCount: number;

  // Float32 arrays for particle physics
  private positions: Float32Array;
  private prevPositions: Float32Array;
  private velocities: Float32Array;
  private temperatures: Float32Array;
  private lifetimes: Float32Array;
  private maxLifetimes: Float32Array;
  private isDustArray: Float32Array;
  private colors: Float32Array;

  // 3-point curved streamline trails (2 connected segments = 4 vertices = 12 floats per particle)
  private trailPositions: Float32Array;
  private trailColors: Float32Array;

  // Cached color gradients for instant lookup
  private colorGradient: THREE.Color[] = [];
  private currentBlurStyle: ParticleBlurStyle = 'crisp';
  private simTime = 0;

  constructor(maxParticles = 60000) {
    this.maxParticles = maxParticles;
    this.activeCount = 100;

    this.positions = new Float32Array(this.maxParticles * 3);
    this.prevPositions = new Float32Array(this.maxParticles * 3);
    this.velocities = new Float32Array(this.maxParticles * 3);
    this.temperatures = new Float32Array(this.maxParticles);
    this.lifetimes = new Float32Array(this.maxParticles);
    this.maxLifetimes = new Float32Array(this.maxParticles);
    this.isDustArray = new Float32Array(this.maxParticles);
    this.colors = new Float32Array(this.maxParticles * 3);

    this.trailPositions = new Float32Array(this.maxParticles * 12);
    this.trailColors = new Float32Array(this.maxParticles * 12);

    this.initColorLut();

    this.geometry = new THREE.BufferGeometry();

    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);

    const colAttr = new THREE.BufferAttribute(this.colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('color', colAttr);

    const texture = this.generateParticleTexture('crisp');

    this.material = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      map: texture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 26;

    // 2-segment (3-point) curved fluid streamline trails
    this.trailGeometry = new THREE.BufferGeometry();
    const trailPosAttr = new THREE.BufferAttribute(this.trailPositions, 3);
    trailPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailGeometry.setAttribute('position', trailPosAttr);

    const trailColAttr = new THREE.BufferAttribute(this.trailColors, 3);
    trailColAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailGeometry.setAttribute('color', trailColAttr);

    this.trailMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });

    this.trails = new THREE.LineSegments(this.trailGeometry, this.trailMaterial);
    this.trails.frustumCulled = false;
    this.trails.renderOrder = 25;

    for (let i = 0; i < this.maxParticles; i++) {
      this.resetParticle(i, true);
    }

    this.geometry.setDrawRange(0, this.activeCount);
    this.trailGeometry.setDrawRange(0, this.activeCount * 4);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.trailGeometry.attributes.position.needsUpdate = true;
    this.trailGeometry.attributes.color.needsUpdate = true;
  }

  public generateParticleTexture(style: ParticleBlurStyle): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 64, 64);
      if (style === 'crisp') {
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 24);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.75, 'rgba(255, 255, 255, 0.95)');
        gradient.addColorStop(0.92, 'rgba(255, 255, 255, 0.5)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(32, 32, 24, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'soft') {
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
        gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.45)');
        gradient.addColorStop(0.65, 'rgba(255, 255, 255, 0.12)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(32, 32, 31, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.9)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
        gradient.addColorStop(0.85, 'rgba(255, 255, 255, 0.08)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(32, 32, 31, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private initColorLut() {
    const stops = [
      { temp: 0.0, color: new THREE.Color(0x38bdf8) },
      { temp: 0.25, color: new THREE.Color(0x2dd4bf) },
      { temp: 0.5, color: new THREE.Color(0xfbbf24) },
      { temp: 0.75, color: new THREE.Color(0xfb923c) },
      { temp: 1.0, color: new THREE.Color(0xf43f5e) },
    ];

    const lutResolution = 100;
    this.colorGradient = [];
    for (let i = 0; i <= lutResolution; i++) {
      const t = i / lutResolution;
      let c = new THREE.Color();
      for (let s = 0; s < stops.length - 1; s++) {
        if (t >= stops[s].temp && t <= stops[s + 1].temp) {
          const range = stops[s + 1].temp - stops[s].temp;
          const factor = (t - stops[s].temp) / range;
          c = stops[s].color.clone().lerp(stops[s + 1].color, factor);
          break;
        }
      }
      this.colorGradient.push(c);
    }
  }

  public setParticleCount(count: number) {
    this.activeCount = Math.min(this.maxParticles, Math.max(10, count));
    this.geometry.setDrawRange(0, this.activeCount);
    this.trailGeometry.setDrawRange(0, this.activeCount * 4);
  }

  public updateSettings(settings: SimulationSettings) {
    this.material.size = Math.max(0.08, settings.particleSize * 0.15);

    if (settings.particleBlur && settings.particleBlur !== this.currentBlurStyle) {
      this.currentBlurStyle = settings.particleBlur;
      this.material.map?.dispose();
      this.material.map = this.generateParticleTexture(settings.particleBlur);
      this.material.needsUpdate = true;
    }

    if (settings.visualizationMode === 'smoke') {
      this.material.opacity = 0.52;
      this.material.blending = THREE.NormalBlending;
      this.trailMaterial.opacity = 0.24;
      this.trailMaterial.blending = THREE.NormalBlending;
    } else {
      this.material.opacity = 0.9;
      this.material.blending = THREE.AdditiveBlending;
      this.trailMaterial.opacity = 0.48;
      this.trailMaterial.blending = THREE.AdditiveBlending;
    }
  }

  public reseedParticles(fans: FanConfig[], caseStyle: CaseChassisStyle = 'standard_atx') {
    const isNegativePressure =
      fans.filter((f) => f.enabled && f.direction === 'exhaust').length >
      fans.filter((f) => f.enabled && f.direction === 'intake').length;

    const reseedQuota = Math.min(this.activeCount, 150);
    for (let i = 0; i < reseedQuota; i++) {
      this.resetParticle(i, false, fans, isNegativePressure, caseStyle);
    }
  }

  private syncRibbonSegment(
    i: number,
    px: number,
    py: number,
    pz: number,
    mx: number,
    my: number,
    mz: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number
  ) {
    const i12 = i * 12;
    const trailScale = 2.6;
    const tx = mx - vx * trailScale;
    const ty = my - vy * trailScale;
    const tz = mz - vz * trailScale;

    // Segment 1: Head -> Damped Midpoint
    this.trailPositions[i12] = px;
    this.trailPositions[i12 + 1] = py;
    this.trailPositions[i12 + 2] = pz;
    this.trailPositions[i12 + 3] = mx;
    this.trailPositions[i12 + 4] = my;
    this.trailPositions[i12 + 5] = mz;

    // Segment 2: Midpoint -> Smooth Tail
    this.trailPositions[i12 + 6] = mx;
    this.trailPositions[i12 + 7] = my;
    this.trailPositions[i12 + 8] = mz;
    this.trailPositions[i12 + 9] = tx;
    this.trailPositions[i12 + 10] = ty;
    this.trailPositions[i12 + 11] = tz;

    this.trailColors[i12] = r * 0.92;
    this.trailColors[i12 + 1] = g * 0.92;
    this.trailColors[i12 + 2] = b * 0.92;
    this.trailColors[i12 + 3] = r * 0.45;
    this.trailColors[i12 + 4] = g * 0.45;
    this.trailColors[i12 + 5] = b * 0.45;

    this.trailColors[i12 + 6] = r * 0.45;
    this.trailColors[i12 + 7] = g * 0.45;
    this.trailColors[i12 + 8] = b * 0.45;
    this.trailColors[i12 + 9] = r * 0.04;
    this.trailColors[i12 + 10] = g * 0.04;
    this.trailColors[i12 + 11] = b * 0.04;
  }

  private resetParticle(
    i: number,
    randomInside = false,
    intakeFans: FanConfig[] = [],
    isNegativePressure = false,
    caseStyle: CaseChassisStyle = 'standard_atx'
  ) {
    const i3 = i * 3;
    const lutLength = this.colorGradient.length - 1;
    const dims = getCaseDimensions(caseStyle);

    if (randomInside) {
      const px = (Math.random() - 0.5) * (dims.width * 0.72);
      const py = -dims.height * 0.25 + Math.random() * (dims.height * 0.65);
      const pz = (Math.random() - 0.5) * (dims.depth * 0.78);
      const vx = (Math.random() - 0.5) * 0.015;
      const vy = 0.005 + Math.random() * 0.015;
      const vz = -0.02 - Math.random() * 0.02;

      this.positions[i3] = px;
      this.positions[i3 + 1] = py;
      this.positions[i3 + 2] = pz;
      this.prevPositions[i3] = px;
      this.prevPositions[i3 + 1] = py;
      this.prevPositions[i3 + 2] = pz;
      this.velocities[i3] = vx;
      this.velocities[i3 + 1] = vy;
      this.velocities[i3 + 2] = vz;

      const t = Math.random() * 0.35;
      this.temperatures[i] = t;
      this.lifetimes[i] = Math.random() * 120;
      this.maxLifetimes[i] = 100 + Math.random() * 100;
      this.isDustArray[i] = 0;

      const lutIdx = Math.min(lutLength, Math.max(0, Math.floor(t * lutLength)));
      const col = this.colorGradient[lutIdx] || this.colorGradient[0];
      this.colors[i3] = col.r;
      this.colors[i3 + 1] = col.g;
      this.colors[i3 + 2] = col.b;
      this.syncRibbonSegment(i, px, py, pz, px, py, pz, vx, vy, vz, col.r, col.g, col.b);
      return;
    }

    // Negative pressure dust intrusion at rear seams
    if (isNegativePressure && caseStyle !== 'open_frame' && Math.random() < 0.22) {
      const px = 0.1 + (Math.random() - 0.5) * 0.7;
      const py = -0.5 + (Math.random() - 0.5) * 0.7;
      const pz = dims.rearZ + Math.random() * 0.08;
      const vx = (Math.random() - 0.5) * 0.01;
      const vy = (Math.random() - 0.5) * 0.01;
      const vz = 0.035 + Math.random() * 0.025;

      this.positions[i3] = px;
      this.positions[i3 + 1] = py;
      this.positions[i3 + 2] = pz;
      this.prevPositions[i3] = px;
      this.prevPositions[i3 + 1] = py;
      this.prevPositions[i3 + 2] = pz;
      this.velocities[i3] = vx;
      this.velocities[i3 + 1] = vy;
      this.velocities[i3 + 2] = vz;

      this.temperatures[i] = 0.1;
      this.lifetimes[i] = 0;
      this.maxLifetimes[i] = 90 + Math.random() * 60;
      this.isDustArray[i] = 1;

      this.colors[i3] = 0.15;
      this.colors[i3 + 1] = 0.14;
      this.colors[i3 + 2] = 0.11;
      this.syncRibbonSegment(i, px, py, pz, px, py, pz, 0, 0, 0, 0.15, 0.14, 0.11);
      return;
    }

    const activeIntakes = intakeFans.filter((f) => f.enabled && f.direction === 'intake');
    if (activeIntakes.length > 0) {
      const chosenFan = activeIntakes[Math.floor(Math.random() * activeIntakes.length)];
      const fanTransform = getFanTransform(chosenFan, caseStyle);

      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * (fanTransform.radius * 0.88);

      const dir = fanTransform.directionVector.clone().normalize();
      const arbitrary = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(dir, arbitrary).normalize();
      const v = new THREE.Vector3().crossVectors(dir, u).normalize();

      const spawnPos = fanTransform.position
        .clone()
        .addScaledVector(u, Math.cos(angle) * radius)
        .addScaledVector(v, Math.sin(angle) * radius)
        .addScaledVector(dir, 0.06);

      const speed = (chosenFan.rpm / 1000) * 0.065 * (0.85 + Math.random() * 0.3);
      const swirlSpeed = (chosenFan.rpm / 1000) * 0.014;
      const tangent = new THREE.Vector3()
        .addScaledVector(u, -Math.sin(angle) * swirlSpeed)
        .addScaledVector(v, Math.cos(angle) * swirlSpeed);

      const vx = dir.x * speed + tangent.x;
      const vy = dir.y * speed + tangent.y;
      const vz = dir.z * speed + tangent.z;

      this.positions[i3] = spawnPos.x;
      this.positions[i3 + 1] = spawnPos.y;
      this.positions[i3 + 2] = spawnPos.z;
      this.prevPositions[i3] = spawnPos.x;
      this.prevPositions[i3 + 1] = spawnPos.y;
      this.prevPositions[i3 + 2] = spawnPos.z;
      this.velocities[i3] = vx;
      this.velocities[i3 + 1] = vy;
      this.velocities[i3 + 2] = vz;

      this.temperatures[i] = 0.02;
      this.lifetimes[i] = 0;
      this.maxLifetimes[i] = 120 + Math.random() * 80;
      this.isDustArray[i] = 0;

      const col = this.colorGradient[0];
      this.colors[i3] = col.r * 0.15;
      this.colors[i3 + 1] = col.g * 0.15;
      this.colors[i3 + 2] = col.b * 0.15;
      this.syncRibbonSegment(
        i,
        spawnPos.x,
        spawnPos.y,
        spawnPos.z,
        spawnPos.x,
        spawnPos.y,
        spawnPos.z,
        0,
        0,
        0,
        col.r * 0.15,
        col.g * 0.15,
        col.b * 0.15
      );
    } else {
      this.resetParticle(i, true, [], false, caseStyle);
    }
  }

  public updatePhysics(
    fans: FanConfig[],
    cpu: CpuCoolerConfig,
    gpu: GpuConfig,
    settings: SimulationSettings,
    delta: number
  ) {
    if (!settings.isRunning) return;

    const timeScale = Math.max(0.1, settings.particleSpeed * Math.min(delta, 0.05) * 60);
    this.simTime += delta;
    const dragFactor = Math.pow(0.985, timeScale);
    const trailLagFactor = Math.min(1, 0.32 * timeScale);

    const isNegativePressure =
      fans.filter((f) => f.enabled && f.direction === 'exhaust').length >
      fans.filter((f) => f.enabled && f.direction === 'intake').length;

    const exhaustFans = fans.filter((f) => f.enabled && f.direction === 'exhaust');

    const isInverted = settings.caseStyle === 'inverted_layout';
    const isMiniItx = settings.caseStyle === 'mesh_mini_itx';
    const isOpenFrame = settings.caseStyle === 'open_frame';
    const dims = getCaseDimensions(settings.caseStyle);

    const boundXMax = (isOpenFrame ? dims.width * 0.8 : dims.width * 0.46);
    const boundXMin = -dims.width * 0.45;
    const boundYMax = (isOpenFrame ? dims.height * 0.65 : dims.height * 0.48);
    const boundYMin = dims.bottomY + 0.03;
    const boundZMax = (isOpenFrame ? dims.depth * 0.68 : dims.depth * 0.46);
    const boundZMin = (isOpenFrame ? -dims.depth * 0.68 : -dims.depth * 0.466);

    const cpuYBase = isInverted ? -0.45 : isMiniItx ? 0.5 : 0.65;
    const cpuPos = new THREE.Vector3(-0.7, cpuYBase + (cpu.offsetY || 0), -0.6 + (cpu.offsetZ || 0));

    const baseGpuY = isInverted ? 0.75 : isMiniItx ? -0.35 : -0.5;
    const gpuPos =
      gpu.mounting === 'horizontal'
        ? new THREE.Vector3(-0.2 + (gpu.offsetX || 0), baseGpuY + (gpu.offsetY || 0), -0.3 + (gpu.offsetZ || 0))
        : new THREE.Vector3(0.62 + (gpu.offsetX || 0), (isInverted ? 0.6 : -0.4) + (gpu.offsetY || 0), -0.3 + (gpu.offsetZ || 0));

    const gpuLength = gpu.coolingType === 'open_air_triple' ? 2.8 : 2.1;

    const pos = this.positions;
    const prevPos = this.prevPositions;
    const vel = this.velocities;
    const temp = this.temperatures;
    const life = this.lifetimes;
    const maxLife = this.maxLifetimes;
    const cols = this.colors;
    const isDust = this.isDustArray;

    const lutLength = this.colorGradient.length - 1;
    const count = this.activeCount;

    const exhaustTransforms = exhaustFans.map((ef) => ({
      fan: ef,
      transform: getFanTransform(ef, settings.caseStyle),
    }));

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      life[i] += timeScale;
      if (life[i] >= maxLife[i]) {
        this.resetParticle(i, false, fans, isNegativePressure, settings.caseStyle);
        continue;
      }

      let px = pos[i3];
      let py = pos[i3 + 1];
      let pz = pos[i3 + 2];
      let vx = vel[i3];
      let vy = vel[i3 + 1];
      let vz = vel[i3 + 2];
      let t = temp[i];

      // Smooth midpoint history for quadratic-curved streamlines
      const mx = prevPos[i3] + (px - prevPos[i3]) * trailLagFactor;
      const my = prevPos[i3 + 1] + (py - prevPos[i3 + 1]) * trailLagFactor;
      const mz = prevPos[i3 + 2] + (pz - prevPos[i3 + 2]) * trailLagFactor;
      prevPos[i3] = mx;
      prevPos[i3 + 1] = my;
      prevPos[i3 + 2] = mz;

      // 1. Natural Thermal Buoyancy + Smooth Curl Streamline Flow
      const buoyancy = (t - 0.15) * 0.0038 * timeScale;
      vy += buoyancy;

      const curlPhase = this.simTime * 1.35;
      vx += Math.sin(py * 2.1 + pz * 1.4 + curlPhase) * 0.0005 * timeScale;
      vy += Math.cos(pz * 2.0 + px * 1.6 + curlPhase) * 0.00042 * timeScale;

      // 2. Heat transfer & specialized GPU airflow characteristics
      if (gpu.enabled) {
        const dxGpu = px - gpuPos.x;
        const dyGpu = py - gpuPos.y;
        const dzGpu = pz - gpuPos.z;

        if (
          Math.abs(dxGpu) < 0.62 &&
          Math.abs(dyGpu) < 0.38 &&
          Math.abs(dzGpu) < gpuLength * 0.52
        ) {
          if (gpu.coolingType === 'flow_through_fe' && dzGpu > 0) {
            // Founders Edition front flow-through vents heat directly upward
            vy += 0.016 * timeScale;
          } else if (gpu.coolingType === 'blower') {
            // Workstation blower accelerates exhaust straight toward rear bracket
            vz -= 0.018 * timeScale;
          } else if (gpu.mounting === 'horizontal') {
            vy += (dyGpu >= 0 ? 0.014 : -0.014) * timeScale;
            vx += Math.sign(dxGpu || 0.1) * 0.009 * timeScale;
          } else {
            vx += (dxGpu >= 0 ? 0.014 : -0.014) * timeScale;
            vy += Math.sign(dyGpu || 0.1) * 0.009 * timeScale;
          }
        }

        const distGpuSq = dxGpu * dxGpu + dyGpu * dyGpu * 2.2 + dzGpu * dzGpu;
        if (distGpuSq < 1.8) {
          const heatScale = gpu.coolingType === 'hybrid_aio_gpu' ? 0.012 : 0.022;
          t = Math.min(1.0, t + (gpu.tdpWatts / 320) * heatScale * timeScale);
        }
      }

      // 3. CPU Cooler heat zone & fin stack channeling
      const dxCpu = px - cpuPos.x;
      const dyCpu = py - cpuPos.y;
      const dzCpu = pz - cpuPos.z;
      const distCpuSq = dxCpu * dxCpu + dyCpu * dyCpu + dzCpu * dzCpu;

      if (distCpuSq < 1.4) {
        const heatAdd = (cpu.tdpWatts / 180) * 0.026 * timeScale;
        t = Math.min(1.0, t + heatAdd);

        if (cpu.type !== 'aio_liquid') {
          vz -= 0.012 * timeScale;
        }
      }

      // 4. Exhaust Fans Suction Sink effect
      let expelled = false;
      for (let e = 0; e < exhaustTransforms.length; e++) {
        const ef = exhaustTransforms[e].fan;
        const efPos = exhaustTransforms[e].transform.position;

        const dx = efPos.x - px;
        const dy = efPos.y - py;
        const dz = efPos.z - pz;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < 3.4) {
          const suction = ((ef.rpm / 1000) * 0.008) / Math.max(0.22, distSq);
          vx += dx * suction * timeScale;
          vy += dy * suction * timeScale;
          vz += dz * suction * timeScale;

          if (distSq < 0.28) {
            this.resetParticle(i, false, fans, isNegativePressure, settings.caseStyle);
            expelled = true;
            break;
          }
        }
      }

      if (expelled) continue;

      // 5. Frame-rate independent viscous aerodynamic drag
      vx *= dragFactor;
      vy *= dragFactor;
      vz *= dragFactor;

      px += vx * timeScale;
      py += vy * timeScale;
      pz += vz * timeScale;

      // 6. Dynamic Case Boundary Collision & Deflection
      if (px > boundXMax) {
        px = boundXMax;
        vx = -Math.abs(vx) * 0.4;
      } else if (px < boundXMin) {
        px = boundXMin;
        vx = Math.abs(vx) * 0.4;
      }

      if (py < boundYMin) {
        py = boundYMin;
        vy = Math.abs(vy) * 0.5;
      } else if (py > boundYMax) {
        py = boundYMax;
        vy = -Math.abs(vy) * 0.3;
      }

      if (pz < boundZMin) {
        pz = boundZMin;
        vz = Math.abs(vz) * 0.4;
      } else if (pz > boundZMax) {
        pz = boundZMax;
        vz = -Math.abs(vz) * 0.4;
      }

      pos[i3] = px;
      pos[i3 + 1] = py;
      pos[i3 + 2] = pz;
      vel[i3] = vx;
      vel[i3 + 1] = vy;
      vel[i3 + 2] = vz;
      temp[i] = t;

      const lifeRatio = life[i] / Math.max(1, maxLife[i]);
      const fadeIn = Math.min(1.0, lifeRatio / 0.12);
      const fadeOut = Math.min(1.0, (1.0 - lifeRatio) / 0.2);
      const fade = Math.max(0.05, Math.min(fadeIn, fadeOut));

      let r = 0.22;
      let g = 0.74;
      let b = 0.97;

      if (isDust[i] === 1 && settings.showDustParticles) {
        r = 0.75;
        g = 0.7;
        b = 0.55;
      } else if (settings.visualizationMode === 'velocity') {
        const speed = Math.sqrt(vx * vx + vy * vy + vz * vz) * 22;
        const sNorm = Math.min(1.0, Math.max(0.0, speed));
        r = 0.2 + sNorm * 0.8;
        g = 0.95 - sNorm * 0.3;
        b = 1.0;
      } else if (settings.visualizationMode === 'smoke') {
        r = 0.88;
        g = 0.94;
        b = 1.0;
      } else {
        const lutIdx = Math.min(lutLength, Math.max(0, Math.floor(t * lutLength)));
        const col = this.colorGradient[lutIdx] || this.colorGradient[0];
        r = col.r;
        g = col.g;
        b = col.b;
      }

      r *= fade;
      g *= fade;
      b *= fade;

      cols[i3] = r;
      cols[i3 + 1] = g;
      cols[i3 + 2] = b;

      this.syncRibbonSegment(i, px, py, pz, mx, my, mz, vx, vy, vz, r, g, b);
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.trailGeometry.attributes.position.needsUpdate = true;
    this.trailGeometry.attributes.color.needsUpdate = true;
  }

  public dispose() {
    this.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
    this.trailGeometry.dispose();
    this.trailMaterial.dispose();
  }
}
