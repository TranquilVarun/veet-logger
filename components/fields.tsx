"use client";

import { useState } from "react";
import { IconCheck } from "@/components/app-shell";
import { ENVIRONMENT, type EnvironmentKey } from "@/lib/tasks";
import { toLocalInput } from "@/lib/diary";

export type EntryMode = "timer" | "block";

export function ModeToggle({
  mode,
  onChange,
}: {
  mode: EntryMode;
  onChange: (m: EntryMode) => void;
}) {
  const item = ({
    value,
    title,
    sub,
  }: {
    value: EntryMode;
    title: string;
    sub: string;
  }) => {
    const selected = mode === value;
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onChange(value)}
        className={`flex-1 rounded-[10px] px-3 py-2 text-left transition-colors ${
          selected ? "bg-ink text-paper" : "text-muted"
        }`}
      >
        <span className="block text-[15px] font-bold leading-tight">
          {title}
        </span>
        <span
          className={`block font-mono text-[10px] uppercase tracking-wider ${
            selected ? "text-paper/70" : "text-muted/80"
          }`}
        >
          {sub}
        </span>
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Entry type"
      className="flex gap-1 rounded-xl border-2 border-line bg-card p-1"
    >
      {item({value: "timer", title: "Timer", sub: "start now, stop later"})}
      {item({value: "block", title: "Time block", sub: "past start → end"})}
    </div>
  );
}

export function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string; // datetime-local format
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <div className="flex gap-2">
        <input
          type="datetime-local"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-xl border-2 border-line bg-card px-3 font-mono text-[16px] text-ink"
        />
        <button
          type="button"
          onClick={() => onChange(toLocalInput(new Date().toISOString()))}
          className="h-12 rounded-xl border-2 border-line bg-card px-3.5 font-mono text-[12px] uppercase tracking-widest text-muted active:scale-[0.97]"
        >
          Now
        </button>
      </div>
    </label>
  );
}

// Two-step environment picker: big bucket buttons, then detail chips.
// Once a detail is chosen the section collapses to a summary row.

export function EnvDrilldown({
  env,
  detail,
  onChange,
}: {
  env?: string;
  detail?: string;
  onChange: (env?: string, detail?: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const entries = Object.entries(ENVIRONMENT.options) as [
    EnvironmentKey,
    (typeof ENVIRONMENT.options)[EnvironmentKey],
  ][];

  const selectedKey = entries.find(([, o]) => o.label === env)?.[0];

  if (env && detail && !expanded) {
    return (
      <section>
        <h2 className="eyebrow mb-2">{ENVIRONMENT.label}</h2>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex min-h-12 w-full items-center justify-between rounded-xl border-2 border-ink bg-ink px-4 text-paper"
        >
          <span className="flex items-center gap-2.5 text-[15px] font-semibold">
            <IconCheck className="size-4.5" />
            {env} · {detail}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest opacity-70">
            Change
          </span>
        </button>
      </section>
    );
  }

  return (
    <section>
      <h2 className="eyebrow mb-2">{ENVIRONMENT.label}</h2>
      <div className="grid grid-cols-3 gap-2">
        {entries.map(([key, opt]) => {
          const selected = opt.label === env;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (selected) {
                  onChange(undefined, undefined);
                } else {
                  onChange(opt.label, undefined);
                  setExpanded(true);
                }
              }}
              className={`min-h-12 rounded-xl border-2 px-2 text-[15px] font-semibold transition-transform active:scale-[0.97] ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-card text-ink"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {selectedKey && (
        <div className="animate-fade-up mt-2 flex flex-wrap gap-2">
          {ENVIRONMENT.options[selectedKey].details.map((d) => {
            const selected = detail === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  onChange(env, selected ? undefined : d);
                  if (!selected) setExpanded(false);
                }}
                className={`min-h-11 rounded-xl border-2 px-4 text-[15px] font-medium transition-transform active:scale-[0.97] ${
                  selected
                    ? "border-accent bg-accent text-white"
                    : "border-line bg-card text-ink"
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value?: string;
  onChange: (v: string | undefined) => void;
}) {
  return (
    <section>
      <h2 className="eyebrow mb-2">{label}</h2>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const selected = value === opt;
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(selected ? undefined : opt)}
              className={`min-h-11 rounded-xl border-2 px-4 text-[15px] font-medium transition-transform active:scale-[0.97] ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-card text-ink"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Multi-select chip group (used for Screens/devices). "None" is exclusive:
// picking it clears the devices, and picking any device clears "None".
export function MultiChipGroup({
  label,
  hint,
  options,
  values,
  onChange,
}: {
  label: string;
  hint?: string;
  options: readonly string[];
  values: string[];
  onChange: (vals: string[]) => void;
}) {
  function toggle(opt: string) {
    if (values.includes(opt)) {
      onChange(values.filter((v) => v !== opt));
    } else if (opt === "None") {
      onChange(["None"]);
    } else {
      onChange([...values.filter((v) => v !== "None"), opt]);
    }
  }

  return (
    <section>
      <h2 className="eyebrow mb-2">
        {label}
        {hint && (
          <span className="ml-2 lowercase tracking-normal text-muted/70">
            {hint}
          </span>
        )}
      </h2>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const selected = values.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(opt)}
              className={`min-h-11 rounded-xl border-2 px-4 text-[15px] font-medium transition-transform active:scale-[0.97] ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-card text-ink"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </section>
  );
}
