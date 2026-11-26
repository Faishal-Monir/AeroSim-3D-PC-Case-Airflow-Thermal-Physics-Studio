import { useState, useEffect } from 'react';
import type {
  FanConfig,
  FanPosition,
  FanDirection,
  FanPlane,
  CpuCoolerConfig,
  GpuConfig,
  SimulationSettings,
  DetectedHardware,
  WorkloadState,
  CaseChassisStyle,
} from './types/simulator';
import { Header } from './components/ui/Header';
import { SimulatorCanvas } from './components/scene/SimulatorCanvas';
import { FanConfigPanel } from './components/controls/FanConfigPanel';
import { CpuCoolerPanel } from './components/controls/CpuCoolerPanel';
import { GpuPanel } from './components/controls/GpuPanel';
import { PhysicsSettingsPanel } from './components/controls/PhysicsSettingsPanel';
import { AirflowVerdictCard } from './components/verdict/AirflowVerdictCard';
import { evaluateSystemAirflow } from './utils/physicsEngine';
import { detectLocalHardware } from './utils/hardwareDetector';
import { AIRFLOW_PRESETS, type AirflowPreset } from './utils/presets';
import {
  loadSimulatorCache,
  saveSimulatorCache,
  clearSimulatorCache,
} from './utils/cacheManager';
import {
  Fan,
  Cpu,
  Layers,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Activity,
  Play,
  Pause,
  Power,
} from 'lucide-react';

declare global {
  interface Window {
    __AEROSIM_STANDALONE__?: { token: string };
  }
}

export function App() {
  // 1. Initial State: Load from localStorage cache if present; otherwise default clean slate
  const defaultPreset = AIRFLOW_PRESETS[0];
  const cached = loadSimulatorCache();

  const [fans, setFans] = useState<FanConfig[]>(cached ? cached.fans : defaultPreset.fans);
  const [cpu, setCpu] = useState<CpuCoolerConfig>(cached ? cached.cpu : defaultPreset.cpu);
  const [gpu, setGpu] = useState<GpuConfig>(cached ? cached.gpu : defaultPreset.gpu);

  // Simulation settings with particleCount: 100 by default (loaded from cache if available)
  const [settings, setSettings] = useState<SimulationSettings>(
    cached
      ? cached.settings
      : {
          isRunning: true,
          workload: 'gaming',
          caseStyle: 'standard_atx',
          particleCount: 100, // Starts with 100 particles only
          particleSpeed: 1.2,
          particleSize: 1.0,
          particleBlur: 'crisp',
          visualizationMode: 'temperature',
          showThermalSlice: false,
          thermalSliceY: 0.2,
          showDustParticles: true,
          ambientTempC: 22,
          showCasePanels: true,
          glassOpacity: 0.25,
          wireframeMode: false,
          showAirflowVectors: true,
          showComponentLabels: true,
          audioEnabled: false,
          thermalCameraMode: false,
        }
  );

  const [hasCacheSaved, setHasCacheSaved] = useState<boolean>(!!cached);

  // Auto-persist all modifications to cache (unless user clicks reset)
  useEffect(() => {
    saveSimulatorCache(fans, cpu, gpu, settings);
    setHasCacheSaved(true);
  }, [fans, cpu, gpu, settings]);

  // Local GPU Hardware Detection
  const [hardware, setHardware] = useState<DetectedHardware | null>(null);
  const [isExited, setIsExited] = useState(false);

  const standaloneToken =
    typeof window !== 'undefined' ? window.__AEROSIM_STANDALONE__?.token : undefined;

  const handleExitApp = async () => {
    saveSimulatorCache(fans, cpu, gpu, settings);
    setIsExited(true);
    if (standaloneToken) {
      try {
        await fetch('/api/shutdown', {
          method: 'POST',
          headers: { 'X-Exit-Token': standaloneToken },
          keepalive: true,
        });
      } catch {
        // Server closes immediately after acknowledging shutdown
      }
    }
    setTimeout(() => {
      try {
        window.close();
      } catch {
        // Ignore browser tab close restrictions
      }
    }, 150);
  };

  // Part Selection & Dragging state
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  // Active side tab for fan configuration
  const [activeSide, setActiveSide] = useState<FanPosition>('front');

  // UI Active Tabs & Collapsible panels
  const [activeTab, setActiveTab] = useState<'fans' | 'cpu' | 'gpu' | 'physics'>('fans');
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  // Detect local GPU on mount
  useEffect(() => {
    detectLocalHardware().then((hw) => {
      setHardware(hw);
    });
  }, []);

  // Compute thermal metrics dynamically
  const metrics = evaluateSystemAirflow(fans, cpu, gpu, settings);

  // Fan manipulation helpers
  const handleUpdateFan = (updatedFan: FanConfig) => {
    setFans((prev) => prev.map((f) => (f.id === updatedFan.id ? updatedFan : f)));
  };

  const handleSetFansForSide = (position: FanPosition, count: number) => {
    setFans((prev) => {
      const otherFans = prev.filter((f) => f.position !== position);
      const existingInSide = prev.filter((f) => f.position === position);

      const newFansForSide: FanConfig[] = [];
      const defaultDirection: FanDirection =
        position === 'front' || position === 'bottom' || position === 'side'
          ? 'intake'
          : 'exhaust';

      for (let i = 0; i < count; i++) {
        if (i < existingInSide.length) {
          newFansForSide.push(existingInSide[i]);
        } else {
          newFansForSide.push({
            id: `f_${position}_${i}`,
            position,
            index: i,
            enabled: true,
            direction: defaultDirection,
            size: 120,
            rpm: 1000,
            rgbColor: defaultDirection === 'intake' ? '#38bdf8' : '#f43f5e',
            offsetY: 0,
            offsetZ: 0,
          });
        }
      }

      return [...otherFans, ...newFansForSide];
    });
  };

  const handleBulkDirectionForSide = (position: FanPosition, direction: FanDirection) => {
    setFans((prev) =>
      prev.map((f) =>
        f.position === position
          ? {
              ...f,
              direction,
              rgbColor: direction === 'intake' ? '#38bdf8' : '#f43f5e',
            }
          : f
      )
    );
  };

  const handleAddCustomFan = (plane: FanPlane = 'xy_front_rear') => {
    const customFans = fans.filter((f) => f.position === 'custom');
    const newFan: FanConfig = {
      id: `f_custom_${Date.now()}`,
      position: 'custom',
      index: customFans.length,
      enabled: true,
      direction: 'intake',
      size: 120,
      rpm: 1000,
      rgbColor: '#38bdf8',
      offsetX: 0,
      offsetY: plane === 'xz_top_bottom' ? 0.3 : 0,
      offsetZ: 0,
      rotationAngle: 0,
      plane: plane,
      isCustom: true,
    };
    setFans((prev) => [...prev, newFan]);
  };

  const handleRemoveCustomFan = (id: string) => {
    setFans((prev) => prev.filter((f) => f.id !== id));
  };

  // Movable Parts Handling - Extended boundaries allow moving bottom fan past -60
  const handleMoveComponent = (
    type: 'gpu' | 'cpu' | 'fan',
    id: string,
    deltaX: number,
    deltaY: number,
    deltaZ: number
  ) => {
    if (type === 'gpu') {
      setGpu((prev) => ({
        ...prev,
        offsetX: Math.max(-0.6, Math.min(0.6, (prev.offsetX || 0) + deltaX)),
        offsetY: Math.max(-0.8, Math.min(0.8, (prev.offsetY || 0) + deltaY)),
        offsetZ: Math.max(-1.0, Math.min(1.0, (prev.offsetZ || 0) + deltaZ)),
      }));
    } else if (type === 'cpu') {
      setCpu((prev) => ({
        ...prev,
        offsetY: Math.max(-0.8, Math.min(0.8, (prev.offsetY || 0) + deltaY)),
        offsetZ: Math.max(-1.0, Math.min(1.0, (prev.offsetZ || 0) + deltaZ)),
      }));
    } else if (type === 'fan') {
      setFans((prev) =>
        prev.map((f) => {
          if (f.id !== id) return f;
          return {
            ...f,
            offsetX: Math.max(-1.8, Math.min(1.8, (f.offsetX || 0) + deltaX)),
            offsetY: Math.max(-2.0, Math.min(2.0, (f.offsetY || 0) + deltaY)),
            offsetZ: Math.max(-2.5, Math.min(2.5, (f.offsetZ || 0) + deltaZ)),
          };
        })
      );
    }
  };

  const handleResetToDefaults = () => {
    clearSimulatorCache();
    setFans(defaultPreset.fans);
    setCpu(defaultPreset.cpu);
    setGpu(defaultPreset.gpu);
    setSettings({
      isRunning: true,
      workload: 'gaming',
      caseStyle: 'standard_atx',
      particleCount: 100,
      particleSpeed: 1.2,
      particleSize: 1.0,
      particleBlur: 'crisp',
      visualizationMode: 'temperature',
      showThermalSlice: false,
      thermalSliceY: 0.2,
      showDustParticles: true,
      ambientTempC: 22,
      showCasePanels: true,
      glassOpacity: 0.25,
      wireframeMode: false,
      showAirflowVectors: true,
      showComponentLabels: true,
      audioEnabled: false,
      thermalCameraMode: false,
    });
    setSelectedPartId(null);
    setActiveSide('front');
    setHasCacheSaved(false);
  };

  const handleResetPosition = (type: 'gpu' | 'cpu') => {
    if (type === 'gpu') {
      setGpu((prev) => ({ ...prev, offsetX: 0, offsetY: 0, offsetZ: 0 }));
    } else if (type === 'cpu') {
      setCpu((prev) => ({ ...prev, offsetY: 0, offsetZ: 0 }));
    }
  };

  const handleLoadPreset = (preset: AirflowPreset) => {
    setFans(preset.fans);
    setCpu(preset.cpu);
    setGpu(preset.gpu);
    setSettings((s) => ({ ...s, caseStyle: preset.caseStyle }));
    setSelectedPartId(null);
  };

  const handleAdoptDetectedGpu = () => {
    if (!hardware) return;
    setGpu((prev) => ({
      ...prev,
      enabled: true,
      modelName: hardware.gpuRenderer,
      tdpWatts: hardware.estimatedTdp,
      fanRpm: 1000,
      coolingType:
        hardware.estimatedTier === 'Flagship' || hardware.estimatedTier === 'High-End'
          ? 'open_air_triple'
          : 'open_air_dual',
    }));
  };

  const handleExportConfig = () => {
    const configData = {
      timestamp: new Date().toISOString(),
      caseStyle: settings.caseStyle,
      workload: settings.workload,
      fans,
      cpu,
      gpu,
      metrics,
    };
    const blob = new Blob([JSON.stringify(configData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AeroSim3D-Config-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isExited) {
    return (
      <div className="flex flex-col items-center justify-center h-screen w-screen bg-zinc-950 text-zinc-200 px-6 select-none">
        <div className="max-w-sm w-full p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-center space-y-3 shadow-2xl">
          <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center mx-auto">
            <Power className="w-4 h-4 text-zinc-300" />
          </div>
          <h1 className="text-sm font-semibold text-zinc-100">AeroSim 3D Closed</h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Your configuration was saved locally and the standalone simulator server has shut down cleanly. You can close this browser tab.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans select-none">
      {/* Top Navigation */}
      <Header
        isRunning={settings.isRunning}
        workload={settings.workload}
        caseStyle={settings.caseStyle}
        hardware={hardware}
        hasCacheSaved={hasCacheSaved}
        isStandalone={Boolean(standaloneToken)}
        onExitApp={handleExitApp}
        onTogglePlay={() => setSettings((s) => ({ ...s, isRunning: !s.isRunning }))}
        onResetSimulation={() => {
          setSettings((s) => ({ ...s, isRunning: false }));
          setTimeout(() => setSettings((s) => ({ ...s, isRunning: true })), 40);
        }}
        onResetToDefaults={handleResetToDefaults}
        onLoadPreset={handleLoadPreset}
        onAdoptDetectedGpu={handleAdoptDetectedGpu}
        onChangeWorkload={(w: WorkloadState) =>
          setSettings((s) => ({ ...s, workload: w }))
        }
        onChangeCaseStyle={(c: CaseChassisStyle) =>
          setSettings((s) => ({ ...s, caseStyle: c }))
        }
        onExportConfig={handleExportConfig}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Side: Hardware Configuration Panel */}
        <aside
          className={`relative transition-all duration-200 ease-out border-r border-zinc-800 bg-zinc-950/95 backdrop-blur-xl z-20 flex flex-col shrink-0 ${
            leftPanelOpen ? 'w-80 md:w-88' : 'w-0 border-r-0'
          }`}
        >
          {/* Collapse Toggle Tab */}
          <button
            onClick={() => setLeftPanelOpen(!leftPanelOpen)}
            className="absolute -right-6 top-1/2 -translate-y-1/2 z-30 p-1 rounded-r-lg bg-zinc-900 hover:bg-zinc-850 border-y border-r border-zinc-700 text-zinc-400 hover:text-zinc-200 shadow-md cursor-pointer"
            title={leftPanelOpen ? 'Collapse Configuration Panel' : 'Open Hardware Configuration'}
          >
            {leftPanelOpen ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {leftPanelOpen && (
            <div className="flex flex-col h-full overflow-hidden w-80 md:w-88">
              {/* Tab Navigation */}
              <div className="p-1.5 border-b border-zinc-800 grid grid-cols-4 gap-1 bg-zinc-950">
                <button
                  onClick={() => setActiveTab('fans')}
                  className={`py-1.5 px-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'fans'
                      ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                  title="Configure Chassis Fans"
                >
                  <Fan className="w-3.5 h-3.5" />
                  <span>Fans</span>
                </button>

                <button
                  onClick={() => setActiveTab('cpu')}
                  className={`py-1.5 px-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'cpu'
                      ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                  title="Configure CPU Cooler"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>CPU</span>
                </button>

                <button
                  onClick={() => setActiveTab('gpu')}
                  className={`py-1.5 px-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'gpu'
                      ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                  title="Configure Graphics Card"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>GPU</span>
                </button>

                <button
                  onClick={() => setActiveTab('physics')}
                  className={`py-1.5 px-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'physics'
                      ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                  title="Physics & Simulation Settings"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Physics</span>
                </button>
              </div>

              {/* Tab Contents */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                {activeTab === 'fans' && (
                  <FanConfigPanel
                    fans={fans}
                    activeSide={activeSide}
                    onSelectSide={setActiveSide}
                    onUpdateFan={handleUpdateFan}
                    onSetFansForSide={handleSetFansForSide}
                    onBulkDirectionForSide={handleBulkDirectionForSide}
                    onAddCustomFan={handleAddCustomFan}
                    onRemoveCustomFan={handleRemoveCustomFan}
                  />
                )}

                {activeTab === 'cpu' && (
                  <CpuCoolerPanel cpu={cpu} onChangeCpu={setCpu} />
                )}

                {activeTab === 'gpu' && (
                  <GpuPanel gpu={gpu} onChangeGpu={setGpu} />
                )}

                {activeTab === 'physics' && (
                  <PhysicsSettingsPanel
                    settings={settings}
                    hardware={hardware}
                    onChangeSettings={setSettings}
                    onResetToDefaults={handleResetToDefaults}
                  />
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Center: 3D Simulation Viewport with 3D Dragging */}
        <main className="flex-1 h-full relative overflow-hidden bg-zinc-950 flex flex-col min-w-0">
          <SimulatorCanvas
            fans={fans}
            cpu={cpu}
            gpu={gpu}
            settings={settings}
            hardware={hardware}
            selectedPartId={selectedPartId}
            onSelectPart={setSelectedPartId}
            onMoveComponent={handleMoveComponent}
            onResetPosition={handleResetPosition}
            onTogglePlay={() => setSettings((s) => ({ ...s, isRunning: !s.isRunning }))}
            onToggleAudio={() => setSettings((s) => ({ ...s, audioEnabled: !s.audioEnabled }))}
            onSelectFanSide={(side) => {
              setActiveSide(side);
              setActiveTab('fans');
              setLeftPanelOpen(true);
            }}
            onUpdateFan={handleUpdateFan}
          />
        </main>

        {/* Right Side: Airflow Verdict & Thermal Dashboard */}
        <aside
          className={`relative transition-all duration-200 ease-out border-l border-zinc-800 bg-zinc-950/95 backdrop-blur-xl z-20 flex flex-col shrink-0 ${
            rightPanelOpen ? 'w-80 md:w-88' : 'w-0 border-l-0'
          }`}
        >
          {/* Collapse Toggle Tab */}
          <button
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className="absolute -left-6 top-1/2 -translate-y-1/2 z-30 p-1 rounded-l-lg bg-zinc-900 hover:bg-zinc-850 border-y border-l border-zinc-700 text-zinc-400 hover:text-zinc-200 shadow-md cursor-pointer"
            title={rightPanelOpen ? 'Collapse Verdict Panel' : 'Open Thermal Verdict Dashboard'}
          >
            {rightPanelOpen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>

          {rightPanelOpen && (
            <div className="flex flex-col h-full overflow-hidden w-80 md:w-88">
              <div className="p-2.5 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                    Airflow Verdict
                  </span>
                </div>

                <button
                  onClick={() => setSettings((s) => ({ ...s, isRunning: !s.isRunning }))}
                  className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-medium transition-colors flex items-center gap-1 border border-zinc-800 cursor-pointer"
                >
                  {settings.isRunning ? (
                    <>
                      <Pause className="w-3 h-3 text-amber-400" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-emerald-400" /> Run
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                <AirflowVerdictCard metrics={metrics} />
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default App;
