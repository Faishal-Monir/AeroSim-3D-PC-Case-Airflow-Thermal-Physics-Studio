import React from 'react';
import type {
  SimulationSettings,
  VisualizationMode,
  DetectedHardware,
  ParticleBlurStyle,
} from '../../types/simulator';
import {
  Sliders,
  Sparkles,
  RotateCcw,
  Eye,
} from 'lucide-react';

interface PhysicsSettingsPanelProps {
  settings: SimulationSettings;
  hardware: DetectedHardware | null;
  onChangeSettings: (updated: SimulationSettings) => void;
  onResetToDefaults?: () => void;
}

export const PhysicsSettingsPanel: React.FC<PhysicsSettingsPanelProps> = ({
  settings,
  hardware,
  onChangeSettings,
  onResetToDefaults,
}) => {
  return (
    <div className="space-y-3.5 text-zinc-200">
      {/* Particle Count / GPU Budget */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" />
            <span>Airflow Particle Count</span>
          </label>
          <span className="font-mono text-zinc-200 text-xs font-semibold">
            {settings.particleCount.toLocaleString()}
          </span>
        </div>

        <input
          type="range"
          min="50"
          max="10000"
          step="50"
          value={settings.particleCount}
          onChange={(e) =>
            onChangeSettings({
              ...settings,
              particleCount: parseInt(e.target.value, 10),
            })
          }
          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
        />

        <div className="flex items-center justify-between text-[11px] pt-1">
          <button
            onClick={() =>
              onChangeSettings({
                ...settings,
                particleCount: 100,
              })
            }
            className="text-zinc-500 hover:text-zinc-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset to 100 (Default)
          </button>

          {hardware && (
            <button
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  particleCount: Math.min(10000, hardware.suggestedParticleCount),
                })
              }
              className="text-zinc-400 hover:text-zinc-200 flex items-center gap-1 cursor-pointer font-medium"
            >
              <Sparkles className="w-3 h-3" /> Set Max ({Math.min(10000, hardware.suggestedParticleCount).toLocaleString()})
            </button>
          )}
        </div>
      </div>

      {/* Particle Blurriness / Definition */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-zinc-400" />
            <span>Particle Blur & Texture:</span>
          </label>
          <span className="text-[10px] font-mono text-zinc-400 uppercase">
            {settings.particleBlur || 'crisp'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'crisp', label: 'Crisp (Sharp)', desc: 'Zero blur' },
              { id: 'soft', label: 'Soft (Smoke)', desc: 'Diffuse' },
              { id: 'glow', label: 'Glow (Bloom)', desc: 'Radiant' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  particleBlur: b.id as ParticleBlurStyle,
                })
              }
              className={`py-1.5 px-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer text-center ${
                (settings.particleBlur || 'crisp') === b.id
                  ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850 hover:text-zinc-300'
              }`}
            >
              <div>{b.label}</div>
              <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{b.desc}</div>
            </button>
          ))}
        </div>

        {/* Particle Size */}
        <div className="pt-2 border-t border-zinc-800/80">
          <div className="flex justify-between text-xs text-zinc-400 mb-1">
            <span>Particle Dot Scale:</span>
            <span className="font-mono text-zinc-200">{(settings.particleSize || 1.0).toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0.4"
            max="2.5"
            step="0.1"
            value={settings.particleSize || 1.0}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                particleSize: parseFloat(e.target.value),
              })
            }
            className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
          />
        </div>
      </div>

      {/* Visualization Mode */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <label className="text-xs font-medium text-zinc-300 block">
          Thermal / Velocity Map:
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'temperature', label: 'Thermal' },
              { id: 'velocity', label: 'Velocity' },
              { id: 'smoke', label: 'Smoke' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  visualizationMode: mode.id as VisualizationMode,
                })
              }
              className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                settings.visualizationMode === mode.id
                  ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Speed */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <div className="flex justify-between text-xs text-zinc-400">
          <span>Flow Speed Multiplier:</span>
          <span className="font-mono text-zinc-200">{settings.particleSpeed.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min="0.2"
          max="3.0"
          step="0.1"
          value={settings.particleSpeed}
          onChange={(e) =>
            onChangeSettings({
              ...settings,
              particleSpeed: parseFloat(e.target.value),
            })
          }
          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
        />
      </div>

      {/* Ambient Room Temperature */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <div className="flex justify-between text-xs text-zinc-400">
          <span>Ambient Room Temperature:</span>
          <span className="font-mono text-zinc-200">{settings.ambientTempC}°C</span>
        </div>
        <input
          type="range"
          min="15"
          max="38"
          step="1"
          value={settings.ambientTempC}
          onChange={(e) =>
            onChangeSettings({
              ...settings,
              ambientTempC: parseInt(e.target.value, 10),
            })
          }
          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
        />
      </div>

      {/* Viewport Render Options */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
        <span className="text-xs font-medium text-zinc-300 block">
          Chassis Visibility:
        </span>

        {/* Glass Opacity */}
        <div>
          <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
            <span>Glass Panel Tint:</span>
            <span className="font-mono text-zinc-300">{Math.round(settings.glassOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.glassOpacity}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                glassOpacity: parseFloat(e.target.value),
              })
            }
            className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
          />
        </div>

        {/* Wireframe Toggle */}
        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
          <span className="text-zinc-400">Wireframe Skeleton:</span>
          <button
            onClick={() =>
              onChangeSettings({
                ...settings,
                wireframeMode: !settings.wireframeMode,
              })
            }
            className={`px-2.5 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
              settings.wireframeMode
                ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                : 'bg-zinc-950 text-zinc-500 border-zinc-800'
            }`}
          >
            {settings.wireframeMode ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {/* Airflow Direction Cones */}
        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
          <span className="text-zinc-400">Airflow Vector Cones:</span>
          <button
            onClick={() =>
              onChangeSettings({
                ...settings,
                showAirflowVectors: !settings.showAirflowVectors,
              })
            }
            className={`px-2.5 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
              settings.showAirflowVectors
                ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                : 'bg-zinc-950 text-zinc-500 border-zinc-800'
            }`}
          >
            {settings.showAirflowVectors ? 'Visible' : 'Hidden'}
          </button>
        </div>
      </div>

      {/* Local Cache Persistence & Reset Card */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-300">Local Cache Storage:</span>
          <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Auto-saved
          </span>
        </div>
        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Your fans, coordinates, and custom hardware are saved in browser cache and reload automatically on startup.
        </p>
        {onResetToDefaults && (
          <button
            onClick={onResetToDefaults}
            className="w-full py-1.5 px-3 rounded-lg bg-zinc-950 hover:bg-zinc-850 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
            <span>Reset All to Defaults (Clear Cache)</span>
          </button>
        )}
      </div>
    </div>
  );
};
