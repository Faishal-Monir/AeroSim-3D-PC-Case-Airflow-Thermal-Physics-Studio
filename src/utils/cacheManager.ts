import type {
  FanConfig,
  CpuCoolerConfig,
  GpuConfig,
  SimulationSettings,
  FanPosition,
  FanDirection,
  FanPlane,
  CaseChassisStyle,
  ParticleBlurStyle,
  VisualizationMode,
  WorkloadState,
  CpuCoolerType,
  AioMountLocation,
  AioRadiatorSize,
  AioPushPull,
  AirCoolerDirection,
  GpuCoolingType,
  GpuMounting,
  GpuFanDirection,
} from '../types/simulator';

export const CACHE_STORAGE_KEY = 'aerosim_pc_simulator_state_v2';

export interface CachedState {
  version: number;
  savedAt: string;
  fans: FanConfig[];
  cpu: CpuCoolerConfig;
  gpu: GpuConfig;
  settings: SimulationSettings;
}

const VALID_POSITIONS: Set<FanPosition> = new Set(['front', 'top', 'rear', 'bottom', 'side', 'psu_shroud', 'custom']);
const VALID_DIRECTIONS: Set<FanDirection> = new Set(['intake', 'exhaust', 'off']);
const VALID_PLANES: Set<FanPlane> = new Set(['xy_front_rear', 'xz_top_bottom', 'yz_side']);
const VALID_CASES: Set<CaseChassisStyle> = new Set([
  'standard_atx',
  'solid_front',
  'inverted_layout',
  'dual_chamber',
  'exposed_bottom_psu',
  'mesh_mini_itx',
  'open_frame',
  'tall_full_tower',
]);
const VALID_BLUR: Set<ParticleBlurStyle> = new Set(['crisp', 'soft', 'glow']);
const VALID_VIZ: Set<VisualizationMode> = new Set(['temperature', 'velocity', 'smoke', 'streamlines']);
const VALID_WORKLOAD: Set<WorkloadState> = new Set(['idle', 'gaming', 'stress']);
const VALID_CPU_TYPE: Set<CpuCoolerType> = new Set(['air_single_tower', 'air_dual_tower', 'air_low_profile', 'aio_liquid']);
const VALID_AIO_LOC: Set<AioMountLocation> = new Set(['top', 'front', 'side']);
const VALID_AIO_PUSH_PULL: Set<AioPushPull> = new Set(['push', 'pull', 'push_pull']);
const VALID_AIR_DIR: Set<AirCoolerDirection> = new Set(['front_to_back', 'back_to_front', 'bottom_to_top']);
const VALID_GPU_COOLING: Set<GpuCoolingType> = new Set(['open_air_triple', 'open_air_dual', 'flow_through_fe', 'blower', 'hybrid_aio_gpu']);
const VALID_GPU_MOUNT: Set<GpuMounting> = new Set(['horizontal', 'vertical']);
const VALID_GPU_FAN_DIR: Set<GpuFanDirection> = new Set(['intake_to_heatsink', 'exhaust_from_heatsink']);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function safeColor(val: unknown, fallback = '#38bdf8'): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return fallback;
}

function safeEnum<T extends string>(val: unknown, allowed: Set<T>, fallback: T): T {
  if (typeof val === 'string' && allowed.has(val as T)) return val as T;
  return fallback;
}

function safeStr(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Loads and strictly sanitizes cached configuration from localStorage.
 * Guards against malformed types, prototype keys, or extreme particle/RPM bounds.
 */
export function loadSimulatorCache(): CachedState | null {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw || raw.length > 512_000) return null;

    const parsed = JSON.parse(raw, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
      return value;
    });

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.fans) ||
      !parsed.cpu ||
      typeof parsed.cpu !== 'object' ||
      !parsed.gpu ||
      typeof parsed.gpu !== 'object' ||
      !parsed.settings ||
      typeof parsed.settings !== 'object'
    ) {
      return null;
    }

    const rawFans = parsed.fans.slice(0, 32);
    const fans: FanConfig[] = rawFans
      .filter((f: unknown): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
      .map((f: Record<string, unknown>, idx: number) => ({
        id: safeStr(f.id, `f_cached_${idx}`, 64),
        position: safeEnum(f.position, VALID_POSITIONS, 'custom'),
        index: Math.floor(clampNum(f.index, 0, 20, idx)),
        enabled: typeof f.enabled === 'boolean' ? f.enabled : true,
        direction: safeEnum(f.direction, VALID_DIRECTIONS, 'intake'),
        size: f.size === 140 ? 140 : f.size === 200 ? 200 : 120,
        rpm: Math.round(clampNum(f.rpm, 500, 2400, 1000)),
        rgbColor: safeColor(f.rgbColor, '#38bdf8'),
        offsetX: clampNum(f.offsetX, -2.5, 2.5, 0),
        offsetY: clampNum(f.offsetY, -2.5, 2.5, 0),
        offsetZ: clampNum(f.offsetZ, -3.0, 3.0, 0),
        rotationAngle: Math.round(clampNum(f.rotationAngle, -180, 180, 0)),
        plane: f.plane ? safeEnum(f.plane, VALID_PLANES, 'xy_front_rear') : undefined,
        isCustom: typeof f.isCustom === 'boolean' ? f.isCustom : undefined,
      }));

    const c = parsed.cpu as Record<string, unknown>;
    const aioSize: AioRadiatorSize =
      c.aioRadiatorSize === 120 || c.aioRadiatorSize === 240 || c.aioRadiatorSize === 280 || c.aioRadiatorSize === 360
        ? c.aioRadiatorSize
        : 240;

    const cpu: CpuCoolerConfig = {
      type: safeEnum(c.type, VALID_CPU_TYPE, 'air_single_tower'),
      modelName: safeStr(c.modelName, 'Single Tower Air Cooler'),
      tdpWatts: Math.round(clampNum(c.tdpWatts, 35, 350, 125)),
      fanRpm: Math.round(clampNum(c.fanRpm, 500, 2400, 1000)),
      flowDirection: safeEnum(c.flowDirection, VALID_AIR_DIR, 'front_to_back'),
      fanCount: c.fanCount === 2 ? 2 : 1,
      aioRadiatorSize: aioSize,
      aioMountLocation: safeEnum(c.aioMountLocation, VALID_AIO_LOC, 'top'),
      aioPushPull: safeEnum(c.aioPushPull, VALID_AIO_PUSH_PULL, 'push'),
      aioDirection: c.aioDirection === 'intake' ? 'intake' : 'exhaust',
      rgbColor: safeColor(c.rgbColor, '#d4d4d8'),
      offsetY: clampNum(c.offsetY, -1.0, 1.0, 0),
      offsetZ: clampNum(c.offsetZ, -1.0, 1.0, 0),
    };

    const g = parsed.gpu as Record<string, unknown>;
    const gpu: GpuConfig = {
      enabled: typeof g.enabled === 'boolean' ? g.enabled : true,
      modelName: safeStr(g.modelName, 'RTX 4070 Dual Fan'),
      tdpWatts: Math.round(clampNum(g.tdpWatts, 75, 650, 200)),
      coolingType: safeEnum(g.coolingType, VALID_GPU_COOLING, 'open_air_dual'),
      mounting: safeEnum(g.mounting, VALID_GPU_MOUNT, 'horizontal'),
      fanDirection: safeEnum(g.fanDirection, VALID_GPU_FAN_DIR, 'intake_to_heatsink'),
      fanRpm: Math.round(clampNum(g.fanRpm, 500, 2800, 1000)),
      rgbColor: safeColor(g.rgbColor, '#d4d4d8'),
      offsetX: clampNum(g.offsetX, -1.0, 1.0, 0),
      offsetY: clampNum(g.offsetY, -1.0, 1.0, 0),
      offsetZ: clampNum(g.offsetZ, -1.0, 1.0, 0),
    };

    const s = parsed.settings as Record<string, unknown>;
    const settings: SimulationSettings = {
      isRunning: typeof s.isRunning === 'boolean' ? s.isRunning : true,
      workload: safeEnum(s.workload, VALID_WORKLOAD, 'gaming'),
      caseStyle: safeEnum(s.caseStyle, VALID_CASES, 'standard_atx'),
      particleCount: Math.round(clampNum(s.particleCount, 50, 10000, 100)),
      particleSpeed: clampNum(s.particleSpeed, 0.2, 3.0, 1.2),
      particleSize: clampNum(s.particleSize, 0.4, 2.5, 1.0),
      particleBlur: safeEnum(s.particleBlur, VALID_BLUR, 'crisp'),
      visualizationMode: safeEnum(s.visualizationMode, VALID_VIZ, 'temperature'),
      showThermalSlice: typeof s.showThermalSlice === 'boolean' ? s.showThermalSlice : false,
      thermalSliceY: clampNum(s.thermalSliceY, -1.5, 1.8, 0.2),
      showDustParticles: typeof s.showDustParticles === 'boolean' ? s.showDustParticles : true,
      ambientTempC: Math.round(clampNum(s.ambientTempC, 15, 38, 22)),
      showCasePanels: typeof s.showCasePanels === 'boolean' ? s.showCasePanels : true,
      glassOpacity: clampNum(s.glassOpacity, 0, 1, 0.25),
      wireframeMode: typeof s.wireframeMode === 'boolean' ? s.wireframeMode : false,
      showAirflowVectors: typeof s.showAirflowVectors === 'boolean' ? s.showAirflowVectors : true,
      showComponentLabels: typeof s.showComponentLabels === 'boolean' ? s.showComponentLabels : true,
      audioEnabled: typeof s.audioEnabled === 'boolean' ? s.audioEnabled : false,
      thermalCameraMode: typeof s.thermalCameraMode === 'boolean' ? s.thermalCameraMode : false,
    };

    return {
      version: 2,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      fans,
      cpu,
      gpu,
      settings,
    };
  } catch (err) {
    console.warn('Unable to load cached simulator state:', err);
    return null;
  }
}

/**
 * Automatically persists current hardware, fan coordinates, and settings into cache.
 */
export function saveSimulatorCache(
  fans: FanConfig[],
  cpu: CpuCoolerConfig,
  gpu: GpuConfig,
  settings: SimulationSettings
): boolean {
  try {
    const payload: CachedState = {
      version: 2,
      savedAt: new Date().toISOString(),
      fans,
      cpu,
      gpu,
      settings,
    };
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Unable to persist simulator state to cache:', err);
    return false;
  }
}

/**
 * Clears the cache so that default factory presets are restored.
 */
export function clearSimulatorCache(): void {
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch (err) {
    console.warn('Unable to clear cache:', err);
  }
}
