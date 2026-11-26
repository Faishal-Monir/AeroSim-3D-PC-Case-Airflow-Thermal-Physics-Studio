import React, { useState } from 'react';
import type { FanConfig, FanPosition, FanDirection, FanPlane } from '../../types/simulator';
import { calculateFanCfm } from '../../utils/physicsEngine';
import {
  Power,
  Gauge,
  Sliders,
  RotateCw,
  Plus,
  Trash2,
  Compass,
} from 'lucide-react';

interface FanConfigPanelProps {
  fans: FanConfig[];
  activeSide: FanPosition;
  onSelectSide: (side: FanPosition) => void;
  onUpdateFan: (updatedFan: FanConfig) => void;
  onSetFansForSide: (position: FanPosition, count: number) => void;
  onBulkDirectionForSide: (position: FanPosition, direction: FanDirection) => void;
  onAddCustomFan: (plane: FanPlane) => void;
  onRemoveCustomFan: (id: string) => void;
}

const CASE_SIDES: { id: FanPosition; label: string; maxFans: number; defaultDirection: FanDirection }[] = [
  { id: 'front', label: 'Front', maxFans: 3, defaultDirection: 'intake' },
  { id: 'top', label: 'Top', maxFans: 3, defaultDirection: 'exhaust' },
  { id: 'rear', label: 'Rear', maxFans: 1, defaultDirection: 'exhaust' },
  { id: 'bottom', label: 'Bottom', maxFans: 3, defaultDirection: 'intake' },
  { id: 'side', label: 'Side', maxFans: 3, defaultDirection: 'intake' },
  { id: 'custom', label: '+ Extra', maxFans: 6, defaultDirection: 'intake' },
];

export const FanConfigPanel: React.FC<FanConfigPanelProps> = ({
  fans,
  activeSide,
  onSelectSide,
  onUpdateFan,
  onSetFansForSide,
  onBulkDirectionForSide,
  onAddCustomFan,
  onRemoveCustomFan,
}) => {
  const currentSideConfig = CASE_SIDES.find((s) => s.id === activeSide) || CASE_SIDES[0];
  const sideFans = fans.filter((f) => f.position === activeSide);
  const [selectedPlaneForNew, setSelectedPlaneForNew] = useState<FanPlane>('xy_front_rear');

  const isCustomSide = activeSide === 'custom';

  return (
    <div className="space-y-3.5 text-zinc-200">
      {/* Side Selector Tabs (Front, Top, Rear, Bottom, Side, + Extra) */}
      <div className="grid grid-cols-6 gap-1 p-1 bg-zinc-950 rounded-xl border border-zinc-800/80">
        {CASE_SIDES.map((side) => {
          const count = fans.filter((f) => f.position === side.id && f.enabled && f.direction !== 'off').length;
          const isActive = activeSide === side.id;
          return (
            <button
              key={side.id}
              onClick={() => onSelectSide(side.id)}
              className={`py-1.5 px-0.5 text-center rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              <div className="truncate">{side.label}</div>
              <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{count}</div>
            </button>
          );
        })}
      </div>

      {/* Custom Extra Fans Section */}
      {isCustomSide ? (
        <div className="space-y-3">
          {/* Add New Custom Fan Card */}
          <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-zinc-400" />
                Add Extra Fan in Any Plane
              </span>
              <span className="text-[10px] font-mono text-zinc-500">{sideFans.length}/6 active</span>
            </div>

            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Mount auxiliary fans anywhere in 3D space. Rotate their tilt angle to redirect airflow vectors in real time.
            </p>

            <div className="space-y-1.5">
              <span className="text-[11px] text-zinc-400 font-medium block">Mounting Orientation Plane:</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'xy_front_rear', label: 'XY (Front/Back)' },
                    { id: 'xz_top_bottom', label: 'XZ (Top/Bottom)' },
                    { id: 'yz_side', label: 'YZ (Side Panel)' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlaneForNew(p.id)}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer text-center ${
                      selectedPlaneForNew === p.id
                        ? 'bg-zinc-800 text-white border-zinc-600 font-semibold'
                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-900'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => onAddCustomFan(selectedPlaneForNew)}
              disabled={sideFans.length >= 6}
              className={`w-full py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                sideFans.length >= 6
                  ? 'bg-zinc-900 text-zinc-600 border border-zinc-800 cursor-not-allowed'
                  : 'bg-zinc-100 hover:bg-white text-zinc-950 font-semibold shadow-sm'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Fan ({selectedPlaneForNew.replace(/_/g, ' ').toUpperCase()})</span>
            </button>
          </div>
        </div>
      ) : (
        /* Standard Fan Quantity Selector */
        <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">
              {currentSideConfig.label} Fan Quantity
            </span>
            <span className="text-[10px] font-mono text-zinc-500">Max {currentSideConfig.maxFans}</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: currentSideConfig.maxFans + 1 }).map((_, count) => {
              const isSelected = sideFans.length === count;
              return (
                <button
                  key={count}
                  onClick={() => onSetFansForSide(activeSide, count)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-200 text-zinc-950 border-zinc-100 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850 hover:text-zinc-300'
                  }`}
                >
                  {count === 0 ? 'None (0)' : `${count} Fan${count > 1 ? 's' : ''}`}
                </button>
              );
            })}
          </div>

          {/* Bulk Direction Toggle */}
          {sideFans.length > 1 && (
            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
              <span className="text-[11px]">Set all:</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => onBulkDirectionForSide(activeSide, 'intake')}
                  className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  All Intake
                </button>
                <button
                  onClick={() => onBulkDirectionForSide(activeSide, 'exhaust')}
                  className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  All Exhaust
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fan Units in Active View */}
      {sideFans.length === 0 ? (
        <div className="p-6 text-center bg-zinc-950/60 rounded-xl border border-dashed border-zinc-800 text-zinc-500 text-xs">
          {isCustomSide
            ? 'No extra custom fans installed yet. Click "Add Custom Fan" above to create an auxiliary fan in any plane.'
            : `No fans installed on the ${currentSideConfig.label}. Select a quantity above to install fans.`}
        </div>
      ) : (
        <div className="space-y-3">
          {sideFans.map((fan, idx) => {
            const fanCfm = calculateFanCfm(fan);
            const currentAngle = fan.rotationAngle || 0;

            return (
              <div
                key={fan.id}
                className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/90 space-y-2.5"
              >
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-200">
                      {isCustomSide ? `Extra Fan #${idx + 1}` : `${fan.size}mm Fan #${idx + 1}`}
                    </span>
                    {isCustomSide && fan.plane && (
                      <span className="text-[10px] font-mono text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                        {fan.plane.split('_')[0].toUpperCase()} Plane
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                      {fan.enabled && fan.direction !== 'off' ? `${fanCfm} CFM` : '0 CFM'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Delete Custom Fan */}
                    {isCustomSide && (
                      <button
                        onClick={() => onRemoveCustomFan(fan.id)}
                        className="p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/30 transition-colors cursor-pointer"
                        title="Delete Extra Fan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Power Toggle */}
                    <button
                      onClick={() => onUpdateFan({ ...fan, enabled: !fan.enabled })}
                      className={`p-1 rounded-md transition-colors cursor-pointer ${
                        fan.enabled ? 'text-zinc-200 hover:text-white' : 'text-zinc-600 hover:text-zinc-400'
                      }`}
                      title={fan.enabled ? 'Disable Fan' : 'Enable Fan'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {fan.enabled && (
                  <div className="space-y-2.5 pt-1 border-t border-zinc-800/80">
                    {/* Plane Selector for Custom Fan */}
                    {isCustomSide && (
                      <div className="space-y-1">
                        <span className="text-[11px] text-zinc-400">Mounting Plane:</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'xy_front_rear', label: 'XY (Front/Back)' },
                              { id: 'xz_top_bottom', label: 'XZ (Top/Bottom)' },
                              { id: 'yz_side', label: 'YZ (Side)' },
                            ] as const
                          ).map((p) => (
                            <button
                              key={p.id}
                              onClick={() => onUpdateFan({ ...fan, plane: p.id })}
                              className={`py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer text-center ${
                                fan.plane === p.id
                                  ? 'bg-zinc-800 text-white border-zinc-600 font-semibold'
                                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-900'
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Direction Toggle */}
                    <div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() =>
                            onUpdateFan({
                              ...fan,
                              direction: 'intake',
                              rgbColor: '#38bdf8',
                            })
                          }
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            fan.direction === 'intake'
                              ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                          }`}
                        >
                          Inward (Intake)
                        </button>
                        <button
                          onClick={() =>
                            onUpdateFan({
                              ...fan,
                              direction: 'exhaust',
                              rgbColor: '#f43f5e',
                            })
                          }
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            fan.direction === 'exhaust'
                              ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850'
                          }`}
                        >
                          Outward (Exhaust)
                        </button>
                      </div>
                    </div>

                    {/* Airflow Orientation & Tilt Angle Slider */}
                    <div className="p-2 bg-zinc-950/70 rounded-lg border border-zinc-800/80 space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[11px] text-zinc-300 flex items-center gap-1 font-medium">
                          <RotateCw className="w-3 h-3 text-zinc-400" />
                          Airflow Tilt / Rotation Angle:
                        </span>
                        <span className="font-mono text-xs font-semibold text-zinc-200">
                          {currentAngle > 0 ? `+${currentAngle}°` : `${currentAngle}°`}
                        </span>
                      </div>

                      <input
                        type="range"
                        min="-90"
                        max="90"
                        step="5"
                        value={currentAngle}
                        onChange={(e) =>
                          onUpdateFan({
                            ...fan,
                            rotationAngle: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full h-1 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-zinc-300"
                      />

                      {/* Quick Angle Presets */}
                      <div className="flex items-center justify-between text-[10px] gap-1 pt-0.5">
                        {[-45, -30, 0, 30, 45].map((ang) => (
                          <button
                            key={ang}
                            onClick={() => onUpdateFan({ ...fan, rotationAngle: ang })}
                            className={`px-1.5 py-0.5 rounded font-mono transition-colors cursor-pointer ${
                              currentAngle === ang
                                ? 'bg-zinc-700 text-white font-semibold'
                                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                            }`}
                          >
                            {ang === 0 ? '0° (Flat)' : `${ang > 0 ? `+${ang}` : ang}°`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Diameter / Size */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] text-zinc-400">Diameter:</span>
                      <div className="flex gap-1">
                        {([120, 140, 200] as const).map((s) => (
                          <button
                            key={s}
                            onClick={() => onUpdateFan({ ...fan, size: s })}
                            className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                              fan.size === s
                                ? 'bg-zinc-800 text-zinc-100 border-zinc-600 font-semibold'
                                : 'bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300'
                            }`}
                          >
                            {s}mm
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* RPM Slider */}
                    <div>
                      <div className="flex justify-between text-xs text-zinc-400 mb-1">
                        <span className="text-[11px] flex items-center gap-1">
                          <Gauge className="w-3 h-3 text-zinc-500" /> Speed (RPM):
                        </span>
                        <span className="font-mono text-zinc-200 text-xs">{fan.rpm} RPM</span>
                      </div>
                      <input
                        type="range"
                        min="500"
                        max="2400"
                        step="50"
                        value={fan.rpm}
                        onChange={(e) =>
                          onUpdateFan({ ...fan, rpm: parseInt(e.target.value, 10) })
                        }
                        className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-300"
                      />
                    </div>

                    {/* 3D Coordinate Position Sliders (X, Y, Z) for ALL fans */}
                    <div className="space-y-2 pt-1.5 border-t border-zinc-800/60">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-zinc-300 flex items-center gap-1">
                          <Sliders className="w-3 h-3 text-zinc-400" />
                          3D Position (X, Y, Z Coordinates):
                        </span>
                        {((fan.offsetX || 0) !== 0 || (fan.offsetY || 0) !== 0 || (fan.offsetZ || 0) !== 0) && (
                          <button
                            onClick={() =>
                              onUpdateFan({
                                ...fan,
                                offsetX: 0,
                                offsetY: 0,
                                offsetZ: 0,
                              })
                            }
                            className="text-[10px] text-zinc-500 hover:text-zinc-300 flex items-center gap-0.5 cursor-pointer"
                            title="Reset position offsets to 0"
                          >
                            <RotateCw className="w-2.5 h-2.5" /> Center (0,0,0)
                          </button>
                        )}
                      </div>

                      {/* X Coordinate Slider */}
                      <div>
                        <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                          <span>X Axis (Left / Right):</span>
                          <span className="font-mono text-zinc-200">
                            {(fan.offsetX || 0) > 0 ? `+${(fan.offsetX || 0).toFixed(2)}` : (fan.offsetX || 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.8"
                          max="1.8"
                          step="0.02"
                          value={fan.offsetX || 0}
                          onChange={(e) =>
                            onUpdateFan({ ...fan, offsetX: parseFloat(e.target.value) })
                          }
                          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-400"
                        />
                      </div>

                      {/* Y Coordinate Slider */}
                      <div>
                        <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                          <span>Y Axis (Vertical / Height):</span>
                          <span className="font-mono text-zinc-200">
                            {(fan.offsetY || 0) > 0 ? `+${(fan.offsetY || 0).toFixed(2)}` : (fan.offsetY || 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-2.0"
                          max="2.0"
                          step="0.02"
                          value={fan.offsetY || 0}
                          onChange={(e) =>
                            onUpdateFan({ ...fan, offsetY: parseFloat(e.target.value) })
                          }
                          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-400"
                        />
                      </div>

                      {/* Z Coordinate Slider - Allows moving bottom fan past -60 (-0.60) */}
                      <div>
                        <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                          <span>Z Axis (Front / Back):</span>
                          <span className="font-mono text-zinc-200">
                            {(fan.offsetZ || 0) > 0 ? `+${(fan.offsetZ || 0).toFixed(2)}` : (fan.offsetZ || 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-2.5"
                          max="2.5"
                          step="0.02"
                          value={fan.offsetZ || 0}
                          onChange={(e) =>
                            onUpdateFan({ ...fan, offsetZ: parseFloat(e.target.value) })
                          }
                          className="w-full h-1 bg-zinc-950 rounded-lg appearance-none cursor-pointer accent-zinc-400"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
