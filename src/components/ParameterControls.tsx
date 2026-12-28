import { RotateCcw } from "lucide-react";
import type { EffectParam } from "../effects/types";

interface ParameterControlsProps {
  specs: EffectParam[];
  values: Record<string, number>;
  onChange: (key: string, value: number) => void;
  onReset: () => void;
}

export function ParameterControls({ specs, values, onChange, onReset }: ParameterControlsProps) {
  if (specs.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          实时参数调节
        </span>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          重置
        </button>
      </div>

      <div className="space-y-2.5">
        {specs.map((spec) => {
          const current = values[spec.key] ?? spec.defaultValue;
          return (
            <label key={spec.key} className="block space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{spec.label}</span>
                <span className="font-mono text-[11px] text-cyan-300">
                  {Number.isInteger(spec.step) ? current : current.toFixed(2)}
                  {spec.unit ?? ""}
                </span>
              </div>
              <input
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={current}
                onChange={(e) => onChange(spec.key, Number(e.target.value))}
                className="fx-slider w-full"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}
