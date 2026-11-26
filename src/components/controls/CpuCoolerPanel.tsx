import React from 'react';
import type {
  CpuCoolerConfig,
  CpuCoolerType,
  AioMountLocation,
  AioRadiatorSize,
  AirCoolerDirection,
} from '../../types/simulator';
import { Wind, Droplets, Gauge, Move, RotateCcw } from 'lucide-react';

interface CpuCoolerPanelProps {
  cpu: CpuCoolerConfig;
  onChangeCpu: (updated: CpuCoolerConfig) => void;
}

const CPU_TDP_PRESETS = [
  { label: '65W (Mid-Range)', watts: 65 },
  { label: '120W (High-End)', watts: 120 },
  { label: '180W (Enthusiast)', watts: 180 },
  { label: '250W (Extreme)', watts: 250 },
];

export const CpuCoolerPanel: React.FC<CpuCoolerPanelProps> = ({ cpu, onChangeCpu }) => {
  const isAio = cpu.type === 'aio_liquid';

  return (
    <div className="space-y-3.5 text-zinc-200">
      {/* Category Toggle */}
      <div className="p-1 bg-zinc-950 rounded-xl border border-zinc-800/80 grid grid-cols-2 gap-1">
        <button
          onClick={() =>
            onChangeCpu({
              ...cpu,
              type: 'air_single_tower',
              modelName: 'Tower Air Cooler',
            })
          }
          className={`py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            !isAio
              ? 'bg-zinc-800 text-white font-semibold shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
          }`}
        >
          <Wind className="w-3.5 h-3.5" />
          <span>Air Cooler</span>
        </button>

        <button
          onClick={() =>
            onChangeCpu({
              ...cpu,
              type: 'aio_liquid',
              modelName: '240mm AIO Cooler',
            })
          }
          className={`py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            isAio
              ? 'bg-zinc-800 text-white font-semibold shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" />
          <span>Liquid AIO</span>
        </button>
      </div>

      {/* Part Position / Draggable Rail Controls */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5 text-zinc-400" />
            <span>Cooler Socket Positioning</span>
          </span>
          <button
            onClick={() => onChangeCpu({ ...cpu, offsetY: 0, offsetZ: 0 })}
            className="text-[11px] text-zinc-500 hover:text-zinc-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>

        <div className="space-y-2 pt-1 text-xs">
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
              <span>Vertical Position (Y):</span>
              <span className="font-mono text-zinc-300">{(cpu.offsetY || 0).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-0.4"
              max="0.4"
              step="0.02"
              value={cpu.offsetY || 0}
              onChange={(e) =>
                onChangeCpu({ ...cpu, offsetY: parseFloat(e.target.value) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
              <span>Fore / Aft Position (Z):</span>
              <span className="font-mono text-zinc-300">{(cpu.offsetZ || 0).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-0.4"
              max="0.4"
              step="0.02"
              value={cpu.offsetZ || 0}
              onChange={(e) =>
                onChangeCpu({ ...cpu, offsetZ: parseFloat(e.target.value) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>
        </div>
      </div>

      {/* Air Cooler Sub-Options */}
      {!isAio ? (
        <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-3">
          <div>
            <label className="text-[11px] text-zinc-400 mb-1.5 block">
              Heatsink Architecture:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'air_single_tower', label: 'Single Tower', fans: 1 },
                  { id: 'air_dual_tower', label: 'Dual Tower', fans: 2 },
                  { id: 'air_low_profile', label: 'Low-Profile', fans: 1 },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() =>
                    onChangeCpu({
                      ...cpu,
                      type: t.id as CpuCoolerType,
                      fanCount: t.fans as 1 | 2,
                    })
                  }
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    cpu.type === t.id
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 mb-1.5 block">
              Cooler Airflow Orientation:
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'front_to_back', label: 'Front to Rear' },
                  { id: 'bottom_to_top', label: 'Bottom to Top' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  onClick={() =>
                    onChangeCpu({
                      ...cpu,
                      flowDirection: d.id as AirCoolerDirection,
                    })
                  }
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    cpu.flowDirection === d.id
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span className="text-[11px] flex items-center gap-1">
                <Gauge className="w-3 h-3 text-zinc-500" /> Cooler Fan Speed:
              </span>
              <span className="font-mono text-zinc-200 text-xs">{cpu.fanRpm} RPM</span>
            </div>
            <input
              type="range"
              min="500"
              max="2400"
              step="50"
              value={cpu.fanRpm}
              onChange={(e) =>
                onChangeCpu({ ...cpu, fanRpm: parseInt(e.target.value, 10) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>
        </div>
      ) : (
        /* AIO Liquid Options */
        <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-3">
          <div>
            <label className="text-[11px] text-zinc-400 mb-1.5 block">
              Radiator Size:
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {([120, 240, 280, 360] as const).map((size) => (
                <button
                  key={size}
                  onClick={() =>
                    onChangeCpu({ ...cpu, aioRadiatorSize: size as AioRadiatorSize })
                  }
                  className={`py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                    cpu.aioRadiatorSize === size
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  {size}mm
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 mb-1.5 block">
              Radiator Mounting Location:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'top', label: 'Top' },
                  { id: 'front', label: 'Front' },
                  { id: 'side', label: 'Side' },
                ] as const
              ).map((loc) => (
                <button
                  key={loc.id}
                  onClick={() =>
                    onChangeCpu({
                      ...cpu,
                      aioMountLocation: loc.id as AioMountLocation,
                      aioDirection: loc.id === 'top' ? 'exhaust' : 'intake',
                    })
                  }
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    cpu.aioMountLocation === loc.id
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 mb-1.5 block">
              Radiator Fan Flow Direction:
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onChangeCpu({ ...cpu, aioDirection: 'exhaust' })}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  cpu.aioDirection === 'exhaust'
                    ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                }`}
              >
                Exhaust (Blow Out)
              </button>
              <button
                onClick={() => onChangeCpu({ ...cpu, aioDirection: 'intake' })}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  cpu.aioDirection === 'intake'
                    ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                }`}
              >
                Intake (Pull Room Air)
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span className="text-[11px] flex items-center gap-1">
                <Gauge className="w-3 h-3 text-zinc-500" /> Radiator Fan Speed:
              </span>
              <span className="font-mono text-zinc-200 text-xs">{cpu.fanRpm} RPM</span>
            </div>
            <input
              type="range"
              min="500"
              max="2400"
              step="50"
              value={cpu.fanRpm}
              onChange={(e) =>
                onChangeCpu({ ...cpu, fanRpm: parseInt(e.target.value, 10) })
              }
              className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
            />
          </div>
        </div>
      )}

      {/* CPU TDP Heat Load */}
      <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-300">
            CPU Power Consumption (TDP)
          </label>
          <span className="font-mono text-zinc-200 text-xs font-semibold">
            {cpu.tdpWatts} W
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {CPU_TDP_PRESETS.map((preset) => (
            <button
              key={preset.watts}
              onClick={() => onChangeCpu({ ...cpu, tdpWatts: preset.watts })}
              className={`p-1.5 rounded-lg text-[11px] font-medium border transition-colors truncate cursor-pointer ${
                cpu.tdpWatts === preset.watts
                  ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                  : 'bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <input
          type="range"
          min="45"
          max="320"
          step="5"
          value={cpu.tdpWatts}
          onChange={(e) =>
            onChangeCpu({ ...cpu, tdpWatts: parseInt(e.target.value, 10) })
          }
          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
        />
      </div>
    </div>
  );
};
