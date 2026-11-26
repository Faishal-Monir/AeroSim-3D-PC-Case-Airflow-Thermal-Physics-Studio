import React from 'react';
import type { SimulationMetrics } from '../../types/simulator';
import {
  Thermometer,
  Wind,
  ShieldCheck,
  ShieldAlert,
  Volume2,
  AlertTriangle,
  Lightbulb,
} from 'lucide-react';

interface AirflowVerdictCardProps {
  metrics: SimulationMetrics;
}

export const AirflowVerdictCard: React.FC<AirflowVerdictCardProps> = ({ metrics }) => {
  const totalCfm = Math.max(1, metrics.totalIntakeCFM + metrics.totalExhaustCFM);
  const intakePercent = Math.round((metrics.totalIntakeCFM / totalCfm) * 100);
  const exhaustPercent = 100 - intakePercent;

  return (
    <div className="space-y-3 text-zinc-200">
      {/* Primary Thermal Verdict Box */}
      <div className="p-3.5 bg-zinc-900/90 rounded-xl border border-zinc-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-zinc-400">
            System Thermal Verdict
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-700/60 font-medium">
            {metrics.verdictRating}
          </span>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">
          {metrics.summaryVerdict}
        </p>

        {/* Efficiency Score Progress */}
        <div className="pt-2 border-t border-zinc-800/80">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-zinc-400 text-[11px]">Cooling Efficiency</span>
            <span className="font-mono text-xs font-semibold text-zinc-200">
              {metrics.efficiencyScore}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-zinc-950 overflow-hidden border border-zinc-800">
            <div
              className="h-full bg-zinc-200 rounded-full transition-all duration-300"
              style={{ width: `${metrics.efficiencyScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* Case Pressure & CFM Balance */}
      <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-zinc-400" />
            <span>Chassis Pressure</span>
          </div>
          <span className="text-[11px] font-mono font-medium text-zinc-300">
            {metrics.pressureType} ({metrics.cfmRatio}x)
          </span>
        </div>

        {/* CFM Ratio Split Bar */}
        <div>
          <div className="flex justify-between text-[11px] font-mono mb-1 text-zinc-400">
            <span>Intake: {metrics.totalIntakeCFM} CFM</span>
            <span>Exhaust: {metrics.totalExhaustCFM} CFM</span>
          </div>
          <div className="w-full h-2 rounded-full bg-zinc-950 overflow-hidden flex border border-zinc-800">
            <div
              className="h-full bg-sky-500/80 transition-all duration-300"
              style={{ width: `${intakePercent}%` }}
              title={`Intake: ${metrics.totalIntakeCFM} CFM`}
            />
            <div
              className="h-full bg-zinc-600 transition-all duration-300"
              style={{ width: `${exhaustPercent}%` }}
              title={`Exhaust: ${metrics.totalExhaustCFM} CFM`}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-zinc-500 mt-1">
            <span>
              Net Differential:{' '}
              {metrics.totalIntakeCFM - metrics.totalExhaustCFM > 0 ? '+' : ''}
              {Math.round((metrics.totalIntakeCFM - metrics.totalExhaustCFM) * 10) / 10} CFM
            </span>
            <span>Intake {intakePercent}% / Exhaust {exhaustPercent}%</span>
          </div>
        </div>

        {/* Dust Risk */}
        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
          <span className="text-zinc-400 flex items-center gap-1.5 text-[11px]">
            {metrics.dustRisk === 'Very Low' || metrics.dustRisk === 'Low' ? (
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            )}
            Dust Intrusion Risk:
          </span>
          <span className="font-mono text-xs text-zinc-300">{metrics.dustRisk}</span>
        </div>
      </div>

      {/* Component Temperatures (CPU & GPU) */}
      <div className="grid grid-cols-2 gap-2">
        {/* CPU Temp */}
        <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-zinc-300 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-zinc-400" /> CPU
            </span>
            <span className="text-[10px] font-mono text-zinc-500">
              Idle {metrics.predictedCpuIdleC}°C
            </span>
          </div>

          <div className="flex items-baseline justify-between">
            <span className="text-[11px] text-zinc-400">Load:</span>
            <span
              className={`font-mono text-base font-semibold ${
                metrics.predictedCpuLoadC < 75
                  ? 'text-zinc-100'
                  : metrics.predictedCpuLoadC < 85
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {metrics.predictedCpuLoadC}°C
            </span>
          </div>
        </div>

        {/* GPU Temp */}
        <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-zinc-300 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-zinc-400" /> GPU
            </span>
            <span className="text-[10px] font-mono text-zinc-500">
              Idle {metrics.predictedGpuIdleC}°C
            </span>
          </div>

          <div className="flex items-baseline justify-between">
            <span className="text-[11px] text-zinc-400">Load:</span>
            <span
              className={`font-mono text-base font-semibold ${
                metrics.predictedGpuLoadC < 72
                  ? 'text-zinc-100'
                  : metrics.predictedGpuLoadC < 82
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {metrics.predictedGpuLoadC}°C
            </span>
          </div>
        </div>
      </div>

      {/* Acoustics */}
      <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
          <div className="text-xs text-zinc-300">Acoustic Noise Level</div>
        </div>
        <div className="font-mono text-xs font-semibold text-zinc-200">
          ~{metrics.noiseLevelDba} dBA
        </div>
      </div>

      {/* Hotspots */}
      {metrics.hotspots.length > 0 && (
        <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800 space-y-1.5">
          <div className="text-xs font-medium text-amber-400/90 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Thermal Considerations:</span>
          </div>
          <ul className="space-y-1 text-[11px] text-zinc-400 pl-1">
            {metrics.hotspots.map((h, i) => (
              <li key={i} className="flex items-start gap-1.5 leading-snug">
                <span className="text-zinc-600">•</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recommendations */}
      {metrics.recommendations.length > 0 && (
        <div className="p-3 bg-zinc-900/90 rounded-xl border border-zinc-800 space-y-1.5">
          <div className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-zinc-400" />
            <span>Optimization Notes:</span>
          </div>
          <div className="space-y-1.5 text-[11px] text-zinc-400">
            {metrics.recommendations.map((rec, i) => (
              <div key={i} className="leading-snug">
                {rec}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
