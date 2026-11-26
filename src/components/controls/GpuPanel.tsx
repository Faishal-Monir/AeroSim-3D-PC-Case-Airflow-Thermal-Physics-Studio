import React from 'react';
import type {
  GpuConfig,
  GpuCoolingType,
  GpuMounting,
} from '../../types/simulator';
import { Layers, Gauge, Power, Move, RotateCcw } from 'lucide-react';

interface GpuPanelProps {
  gpu: GpuConfig;
  onChangeGpu: (updated: GpuConfig) => void;
}

const GPU_MODEL_PRESETS = [
  { name: 'RTX 4090 (450W)', tdp: 450, cooling: 'open_air_triple' as GpuCoolingType },
  { name: 'RTX 4080 (320W)', tdp: 320, cooling: 'open_air_triple' as GpuCoolingType },
  { name: 'RTX 4070 Ti (285W)', tdp: 285, cooling: 'open_air_triple' as GpuCoolingType },
  { name: 'RX 7900 XTX (355W)', tdp: 355, cooling: 'open_air_triple' as GpuCoolingType },
  { name: 'RTX 4060 (160W)', tdp: 160, cooling: 'open_air_dual' as GpuCoolingType },
  { name: 'Founders FE (300W)', tdp: 300, cooling: 'flow_through_fe' as GpuCoolingType },
  { name: 'Blower GPU (250W)', tdp: 250, cooling: 'blower' as GpuCoolingType },
  { name: 'RTX 5090 FE (575W)', tdp: 575, cooling: 'flow_through_fe' as GpuCoolingType },
  { name: 'RTX 5080 Trio (360W)', tdp: 360, cooling: 'open_air_triple' as GpuCoolingType },
  { name: 'RTX 4090 Hybrid AIO (450W)', tdp: 450, cooling: 'hybrid_aio_gpu' as GpuCoolingType },
  { name: 'RTX A6000 Ada Blower (300W)', tdp: 300, cooling: 'blower' as GpuCoolingType },
  { name: 'RX 7800 XT Dual (263W)', tdp: 263, cooling: 'open_air_dual' as GpuCoolingType },
];

export const GpuPanel: React.FC<GpuPanelProps> = ({ gpu, onChangeGpu }) => {
  return (
    <div className="space-y-3.5 text-zinc-200">
      {/* Enable GPU Toggle */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span>Dedicated Graphics Card</span>
          </div>
          <div className="text-[11px] text-zinc-500">
            {gpu.enabled ? gpu.modelName : 'Integrated CPU Graphics Only'}
          </div>
        </div>

        <button
          onClick={() => onChangeGpu({ ...gpu, enabled: !gpu.enabled })}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
            gpu.enabled
              ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
              : 'bg-zinc-950 text-zinc-500 border-zinc-800'
          }`}
        >
          <Power className="w-3 h-3" />
          <span>{gpu.enabled ? 'Enabled' : 'Disabled'}</span>
        </button>
      </div>

      {gpu.enabled && (
        <div className="space-y-3">
          {/* Part Position / Draggable Rail Controls */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-zinc-400" />
                <span>PCIe Slot Positioning</span>
              </span>
              <button
                onClick={() => onChangeGpu({ ...gpu, offsetX: 0, offsetY: 0, offsetZ: 0 })}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            <div className="space-y-2 pt-1 text-xs">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Slot Height (Y):</span>
                  <span className="font-mono text-zinc-300">{(gpu.offsetY || 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-0.4"
                  max="0.4"
                  step="0.02"
                  value={gpu.offsetY || 0}
                  onChange={(e) =>
                    onChangeGpu({ ...gpu, offsetY: parseFloat(e.target.value) })
                  }
                  className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Forward / Back (Z):</span>
                  <span className="font-mono text-zinc-300">{(gpu.offsetZ || 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-0.4"
                  max="0.4"
                  step="0.02"
                  value={gpu.offsetZ || 0}
                  onChange={(e) =>
                    onChangeGpu({ ...gpu, offsetZ: parseFloat(e.target.value) })
                  }
                  className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Lateral Offset (X):</span>
                  <span className="font-mono text-zinc-300">{(gpu.offsetX || 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-0.3"
                  max="0.3"
                  step="0.02"
                  value={gpu.offsetX || 0}
                  onChange={(e) =>
                    onChangeGpu({ ...gpu, offsetX: parseFloat(e.target.value) })
                  }
                  className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
                />
              </div>
            </div>
          </div>

          {/* Model Presets */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
            <label className="text-[11px] text-zinc-400 block">
              GPU Model Presets:
            </label>
            {/* Model Presets */}
            <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-0.5">
              {GPU_MODEL_PRESETS.map((p) => {
                const isSelected = gpu.modelName === p.name;
                return (
                  <button
                    key={p.name}
                    onClick={() =>
                      onChangeGpu({
                        ...gpu,
                        modelName: p.name,
                        tdpWatts: p.tdp,
                        coolingType: p.cooling,
                      })
                    }
                    className={`p-1.5 rounded-lg text-left text-[11px] border transition-colors cursor-pointer truncate ${
                      isSelected
                        ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                    }`}
                  >
                    <div className="truncate font-medium">{p.name}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cooler Architecture */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
            <label className="text-[11px] text-zinc-400 block">
              Cooler Shroud Design:
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'open_air_triple', label: 'Triple Axial Fan' },
                  { id: 'open_air_dual', label: 'Dual Axial Fan' },
                  { id: 'flow_through_fe', label: 'Founders Flow-Thru' },
                  { id: 'blower', label: 'Turbine Blower' },
                  { id: 'hybrid_aio_gpu', label: 'Hybrid Liquid Block' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => onChangeGpu({ ...gpu, coolingType: c.id })}
                  className={`py-1.5 px-2 rounded-lg text-left text-[11px] font-medium border transition-colors cursor-pointer ${
                    gpu.coolingType === c.id
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mounting Orientation */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
            <label className="text-[11px] text-zinc-400 block">
              Mounting Orientation:
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'horizontal', label: 'Horizontal (Standard)', desc: 'Faces floor' },
                  { id: 'vertical', label: 'Vertical (Riser)', desc: 'Faces side panel' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChangeGpu({ ...gpu, mounting: m.id as GpuMounting })}
                  className={`p-2 rounded-lg text-xs font-medium text-left border transition-colors cursor-pointer ${
                    gpu.mounting === m.id
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  <div className="font-medium">{m.label}</div>
                  <div className="text-[10px] text-zinc-500">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* GPU Fan Speed */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80">
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span className="text-[11px] flex items-center gap-1">
                <Gauge className="w-3 h-3 text-zinc-500" /> Fan Speed (RPM):
              </span>
              <span className="font-mono text-zinc-200 text-xs">{gpu.fanRpm} RPM</span>
            </div>
            <input
              type="range"
              min="500"
              max="2800"
              step="50"
              value={gpu.fanRpm}
              onChange={(e) =>
                onChangeGpu({ ...gpu, fanRpm: parseInt(e.target.value, 10) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>

          {/* GPU Power / TDP */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80">
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span className="text-[11px]">Power Consumption (TDP):</span>
              <span className="font-mono text-zinc-200 text-xs font-semibold">{gpu.tdpWatts} W</span>
            </div>
            <input
              type="range"
              min="100"
              max="600"
              step="10"
              value={gpu.tdpWatts}
              onChange={(e) =>
                onChangeGpu({ ...gpu, tdpWatts: parseInt(e.target.value, 10) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>
        </div>
      )}
    </div>
  );
};
