import React, { useState, useEffect, useRef } from 'react';
import type {
  DetectedHardware,
  WorkloadState,
  CaseChassisStyle,
} from '../../types/simulator';
import { AIRFLOW_PRESETS, type AirflowPreset } from '../../utils/presets';
import {
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  Sparkles,
  ChevronDown,
  Layers,
  Cpu,
  Monitor,
  Download,
  Box,
  LogOut,
} from 'lucide-react';

interface HeaderProps {
  isRunning: boolean;
  workload: WorkloadState;
  caseStyle: CaseChassisStyle;
  hardware: DetectedHardware | null;
  onTogglePlay: () => void;
  onResetSimulation: () => void;
  onResetToDefaults: () => void;
  hasCacheSaved?: boolean;
  isStandalone?: boolean;
  onExitApp?: () => void;
  onLoadPreset: (preset: AirflowPreset) => void;
  onAdoptDetectedGpu: () => void;
  onChangeWorkload: (w: WorkloadState) => void;
  onChangeCaseStyle: (c: CaseChassisStyle) => void;
  onExportConfig: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isRunning,
  workload,
  caseStyle,
  hardware,
  onTogglePlay,
  onResetSimulation,
  onResetToDefaults,
  hasCacheSaved = true,
  isStandalone = false,
  onExitApp,
  onLoadPreset,
  onAdoptDetectedGpu,
  onChangeWorkload,
  onChangeCaseStyle,
  onExportConfig,
}) => {
  const [showPresetsMenu, setShowPresetsMenu] = useState(false);
  const [showGpuMenu, setShowGpuMenu] = useState(false);
  const [showCaseMenu, setShowCaseMenu] = useState(false);
  const headerControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (headerControlsRef.current && !headerControlsRef.current.contains(e.target as Node)) {
        setShowCaseMenu(false);
        setShowPresetsMenu(false);
        setShowGpuMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCaseMenu(false);
        setShowPresetsMenu(false);
        setShowGpuMenu(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getCaseLabel = () => {
    switch (caseStyle) {
      case 'standard_atx':
        return 'Standard ATX (Mesh)';
      case 'solid_front':
        return 'Solid Front (Silent)';
      case 'inverted_layout':
        return 'Inverted (Reverse)';
      case 'dual_chamber':
        return 'Dual Chamber (Panoramic)';
      case 'exposed_bottom_psu':
        return 'Exposed Bottom PSU';
      case 'mesh_mini_itx':
        return 'Compact Mesh Mini-ITX';
      case 'open_frame':
        return 'Open-Air Bench Frame';
      case 'tall_full_tower':
        return 'Full-Tower Extended';
    }
  };

  return (
    <header className="h-14 border-b border-zinc-800 bg-zinc-950 px-4 flex items-center justify-between z-30 select-none">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm tracking-tight text-zinc-100">
            AeroSim
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
            3D Studio
          </span>
          <a
            href="https://github.com/Faishal-Monir/AeroSim-3D-PC-Case-Airflow-Thermal-Physics-Studio"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-colors"
            title="View source & releases by @Faishal-Monir on GitHub"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span>@Faishal-Monir</span>
          </a>
        </div>
        <span className="text-zinc-700">/</span>
        <span className="text-xs text-zinc-400 hidden sm:inline">
          PC Airflow & Thermal Physics
        </span>
      </div>

      {/* Center & Action Controls */}
      <div ref={headerControlsRef} className="flex items-center gap-2">
        {/* Workload Segmented Control */}
        <div className="hidden sm:flex items-center p-0.5 bg-zinc-900 rounded-lg border border-zinc-800 text-xs">
          {(
            [
              { id: 'idle', label: 'Idle' },
              { id: 'gaming', label: 'Gaming' },
              { id: 'stress', label: 'Stress' },
            ] as const
          ).map((w) => (
            <button
              key={w.id}
              onClick={() => onChangeWorkload(w.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                workload === w.id
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {/* Chassis Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowCaseMenu(!showCaseMenu);
              setShowPresetsMenu(false);
              setShowGpuMenu(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-medium border border-zinc-800 transition-colors cursor-pointer"
          >
            <Box className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline text-zinc-400">Case:</span>
            <span>{getCaseLabel()}</span>
            <ChevronDown className="w-3 h-3 text-zinc-500" />
          </button>

          {showCaseMenu && (
            <div className="absolute top-full left-0 mt-1.5 w-64 p-1.5 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl z-50 animate-in fade-in">
              <div className="text-[10px] font-mono text-zinc-500 uppercase px-2 py-1 mb-1">
                Chassis Configuration
              </div>
              {(
                [
                  { id: 'standard_atx', label: 'Standard ATX Mid-Tower', desc: 'Mesh front, bottom PSU shroud' },
                  { id: 'solid_front', label: 'Solid Front Panel (Silent)', desc: 'No front opening, side gills only' },
                  { id: 'inverted_layout', label: 'Inverted Layout (Reverse)', desc: 'Motherboard flipped, GPU at top' },
                  { id: 'exposed_bottom_psu', label: 'Exposed Bottom PSU', desc: 'Floor intake, no shroud barrier' },
                  { id: 'dual_chamber', label: 'Panoramic Dual Chamber', desc: 'Side chamber PSU, glass front & side' },
                  { id: 'mesh_mini_itx', label: 'Compact Mesh Mini-ITX', desc: 'High-density SFF mesh chassis' },
                  { id: 'open_frame', label: 'Open-Air Test Bench Frame', desc: 'Exposed rails, zero panel choke' },
                  { id: 'tall_full_tower', label: 'Full-Tower E-ATX Showcase', desc: 'Extended vertical thermal chamber' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    onChangeCaseStyle(c.id);
                    setShowCaseMenu(false);
                  }}
                  className={`w-full text-left p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    caseStyle === c.id
                      ? 'bg-zinc-800 text-zinc-100 font-medium'
                      : 'hover:bg-zinc-800/60 text-zinc-300'
                  }`}
                >
                  <div className="font-medium text-xs">{c.label}</div>
                  <div className="text-[10px] text-zinc-500">{c.desc}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Presets Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowPresetsMenu(!showPresetsMenu);
              setShowGpuMenu(false);
              setShowCaseMenu(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-medium border border-zinc-800 transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span>Presets</span>
            <ChevronDown className="w-3 h-3 text-zinc-500" />
          </button>

          {showPresetsMenu && (
            <div className="absolute top-full left-0 mt-1.5 w-72 p-1.5 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl z-50 animate-in fade-in">
              <div className="text-[10px] font-mono text-zinc-500 uppercase px-2 py-1 mb-1">
                Airflow Configurations
              </div>
              <div className="space-y-1 max-h-80 overflow-y-auto">
                {AIRFLOW_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onLoadPreset(p);
                      setShowPresetsMenu(false);
                    }}
                    className="w-full text-left p-2 rounded-lg hover:bg-zinc-800/60 text-xs transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-medium text-zinc-200">{p.name}</span>
                      <span className="text-[10px] text-zinc-500 font-mono">{p.category}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">{p.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Local Hardware Info Badge */}
        {hardware && (
          <div className="relative hidden lg:block">
            <button
              onClick={() => {
                setShowGpuMenu(!showGpuMenu);
                setShowPresetsMenu(false);
                setShowCaseMenu(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 text-xs border border-zinc-800 text-zinc-300 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-zinc-400" />
              <span className="truncate max-w-[140px] font-mono text-[11px] text-zinc-300">
                {hardware.gpuRenderer}
              </span>
              <ChevronDown className="w-3 h-3 text-zinc-500" />
            </button>

            {showGpuMenu && (
              <div className="absolute top-full right-0 mt-1.5 w-72 p-3 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl z-50">
                <div className="flex items-center gap-2 mb-2 pb-2 border-b border-zinc-800">
                  <Monitor className="w-4 h-4 text-zinc-400" />
                  <div className="text-xs font-medium text-zinc-200">Hardware Detection</div>
                </div>

                <div className="space-y-1.5 text-[11px] font-mono text-zinc-400 mb-3">
                  <div className="flex justify-between">
                    <span>GPU:</span>
                    <span className="text-zinc-200 text-right truncate max-w-[150px]">
                      {hardware.gpuRenderer}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tier:</span>
                    <span className="text-zinc-200">{hardware.estimatedTier}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target TDP:</span>
                    <span className="text-zinc-200">~{hardware.estimatedTdp}W</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    onAdoptDetectedGpu();
                    setShowGpuMenu(false);
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5" /> Apply to Simulation
                </button>
              </div>
            )}
          </div>
        )}

        {/* Auto-saved in cache indicator */}
        {hasCacheSaved && (
          <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900/80 border border-zinc-800 text-[10px] text-zinc-400 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Cached
          </span>
        )}

        {/* Reset to Defaults (Clears Cache) */}
        <button
          onClick={onResetToDefaults}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-medium transition-colors cursor-pointer"
          title="Reset to Factory Defaults (Clears Local Cache)"
        >
          <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        {/* Restart Airflow Particles */}
        <button
          onClick={onResetSimulation}
          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
          title="Respawn Particles"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        {/* Export JSON Config */}
        <button
          onClick={onExportConfig}
          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
          title="Export Config JSON"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        {/* Primary Simulate / Pause */}
        <button
          onClick={onTogglePlay}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            isRunning
              ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700'
              : 'bg-zinc-100 text-zinc-950 hover:bg-white font-semibold'
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="w-3 h-3 fill-current text-amber-400" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3 h-3 fill-current text-emerald-600" />
              <span>Simulate</span>
            </>
          )}
        </button>

        {/* Standalone EXE Clean Exit Button */}
        {isStandalone && onExitApp && (
          <button
            onClick={onExitApp}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-rose-950/70 text-zinc-300 hover:text-rose-200 border border-zinc-800 hover:border-rose-800/60 text-xs font-medium transition-colors cursor-pointer"
            title="Stop standalone simulator server and exit"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        )}
      </div>
    </header>
  );
};
