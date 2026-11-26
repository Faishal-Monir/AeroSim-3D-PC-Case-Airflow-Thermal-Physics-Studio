export type FanPosition = 'front' | 'top' | 'rear' | 'bottom' | 'side' | 'psu_shroud' | 'custom';
export type FanDirection = 'intake' | 'exhaust' | 'off';
export type FanPlane = 'xy_front_rear' | 'xz_top_bottom' | 'yz_side';

export interface FanConfig {
  id: string;
  position: FanPosition;
  index: number;
  enabled: boolean;
  direction: FanDirection;
  size: 120 | 140 | 200; // mm
  rpm: number;
  rgbColor: string;
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  rotationAngle?: number; // tilt/rotation angle in degrees (-180 to 180)
  plane?: FanPlane;
  isCustom?: boolean;
}

export type CpuCoolerType = 'air_single_tower' | 'air_dual_tower' | 'air_low_profile' | 'aio_liquid';
export type AioMountLocation = 'top' | 'front' | 'side';
export type AioRadiatorSize = 120 | 240 | 280 | 360;
export type AioPushPull = 'push' | 'pull' | 'push_pull';
export type AirCoolerDirection = 'front_to_back' | 'back_to_front' | 'bottom_to_top';

export interface CpuCoolerConfig {
  type: CpuCoolerType;
  modelName: string;
  tdpWatts: number;
  fanRpm: number;
  flowDirection: AirCoolerDirection;
  fanCount: 1 | 2;
  // AIO specific
  aioRadiatorSize: AioRadiatorSize;
  aioMountLocation: AioMountLocation;
  aioPushPull: AioPushPull;
  aioDirection: 'intake' | 'exhaust';
  rgbColor: string;
  offsetY: number; // draggable rail offset
  offsetZ: number;
}

export type GpuCoolingType =
  | 'open_air_triple'
  | 'open_air_dual'
  | 'flow_through_fe'
  | 'blower'
  | 'hybrid_aio_gpu';
export type GpuMounting = 'horizontal' | 'vertical';
export type GpuFanDirection = 'intake_to_heatsink' | 'exhaust_from_heatsink';

export interface GpuConfig {
  enabled: boolean;
  modelName: string;
  tdpWatts: number;
  coolingType: GpuCoolingType;
  mounting: GpuMounting;
  fanDirection: GpuFanDirection;
  fanRpm: number;
  rgbColor: string;
  offsetX: number; // draggable positioning
  offsetY: number;
  offsetZ: number;
}

export type VisualizationMode = 'temperature' | 'velocity' | 'smoke' | 'streamlines';
export type ParticleBlurStyle = 'crisp' | 'soft' | 'glow';
export type WorkloadState = 'idle' | 'gaming' | 'stress';
export type CaseChassisStyle =
  | 'standard_atx'
  | 'solid_front'
  | 'inverted_layout'
  | 'dual_chamber'
  | 'exposed_bottom_psu'
  | 'mesh_mini_itx'
  | 'open_frame'
  | 'tall_full_tower';

export interface ComponentPositions {
  gpuX: number;
  gpuY: number;
  gpuZ: number;
  cpuY: number;
  cpuZ: number;
  selectedPartId: string | null;
}

export interface SimulationSettings {
  isRunning: boolean;
  workload: WorkloadState;
  caseStyle: CaseChassisStyle;
  particleCount: number;
  particleSpeed: number;
  particleSize: number;
  particleBlur: ParticleBlurStyle; // 'crisp' | 'soft' | 'glow'
  visualizationMode: VisualizationMode;
  showThermalSlice: boolean;
  thermalSliceY: number;
  showDustParticles: boolean;
  ambientTempC: number;
  showCasePanels: boolean;
  glassOpacity: number;
  wireframeMode: boolean;
  showAirflowVectors: boolean;
  showComponentLabels: boolean;
  audioEnabled: boolean;
  thermalCameraMode: boolean;
}

export interface DetectedHardware {
  gpuRenderer: string;
  gpuVendor: string;
  webGpuAvailable: boolean;
  webGlVersion: string;
  estimatedTier: 'Flagship' | 'High-End' | 'Mid-Range' | 'Entry / Integrated';
  suggestedParticleCount: number;
  estimatedTdp: number;
}

export type PressureType = 'High Positive' | 'Slightly Positive' | 'Balanced' | 'Negative' | 'Severe Negative';

export interface SimulationMetrics {
  totalIntakeCFM: number;
  totalExhaustCFM: number;
  cfmRatio: number;
  pressureType: PressureType;
  dustRisk: 'Very Low' | 'Low' | 'Moderate' | 'High' | 'Severe';
  predictedCpuIdleC: number;
  predictedCpuLoadC: number;
  predictedGpuIdleC: number;
  predictedGpuLoadC: number;
  thermalThrottlingRisk: 'None' | 'Low' | 'Moderate' | 'High' | 'Critical';
  noiseLevelDba: number;
  efficiencyScore: number;
  verdictRating: 'Optimal / Enthusiast Grade' | 'Good Airflow' | 'Suboptimal / Hotspots' | 'Poor / Choked';
  summaryVerdict: string;
  recommendations: string[];
  hotspots: string[];
}
