"use client";

// Controls panel shared by the lab page and the ?fog-hover site overlay:
// sliders, steam/clear, preset name, JSON export/import/copy/paste, reset.
// "Hide" collapses it to a small tab; Option/Alt + F hides it completely.

import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { FogConfig } from "./sauna-fog";
import { parsePreset, type FogPreset, type SliderGroup } from "./fog-presets";
import s from "./fog-hover-lab.module.css";

type Props = {
  title: string;
  preset: FogPreset;
  setPreset: Dispatch<SetStateAction<FogPreset>>;
  groups: SliderGroup[];
  defaults: () => FogPreset;
  onSteam: () => void;
  onClear: () => void;
  /** Extra buttons next to Steam now / Clear */
  actions?: ReactNode;
  /** Extra sections after the sliders */
  children?: ReactNode;
  /** Optional close button (e.g. turn the overlay off) */
  onClose?: () => void;
  startOpen?: boolean;
};

const fmt = (v: number, step: number) =>
  step >= 1 ? String(Math.round(v)) : v.toFixed(Math.min(3, String(step).split(".")[1]?.length ?? 2));

export function FogControls({ title, preset, setPreset, groups, defaults, onSteam, onClear, actions, children, onClose, startOpen = true }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [hidden, setHidden] = useState(false);
  const [status, setStatus] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Option/Alt + F: hide/show the whole panel (Option + G is the grid overlay)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "KeyF") {
        e.preventDefault();
        setHidden((h) => !h);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((cur) => (cur === msg ? "" : cur)), 2500);
  };

  const setFog = <K extends keyof FogConfig>(key: K, value: FogConfig[K]) =>
    setPreset((p) => ({ ...p, fog: { ...p.fog, [key]: value } }));

  const json = () => JSON.stringify(preset, null, 2);

  const exportFile = () => {
    const blob = new Blob([json()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = preset.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "fog-hover";
    a.href = url;
    a.download = `${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Exported");
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(json());
      flash("Copied JSON");
    } catch {
      flash("Couldn't copy");
    }
  };

  const importText = (text: string) => {
    try {
      setPreset((p) => parsePreset(JSON.parse(text), p));
      flash("Imported");
    } catch (err) {
      flash(`Import failed: ${(err as Error).message}`);
    }
  };

  const pasteJson = async () => {
    try {
      importText(await navigator.clipboard.readText());
    } catch {
      flash("Couldn't read clipboard");
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) importText(await file.text());
  };

  if (hidden) return null;

  return (
    <aside className={s.panel} data-open={open} data-lenis-prevent data-fog-ignore>
      <div className={s.bar}>
        <span className={s.barTitle}>{title}</span>
        <span className={s.barButtons}>
          <button type="button" className={s.pill} onClick={() => setOpen((o) => !o)}>
            {open ? "Hide" : "Controls"}
          </button>
          {onClose && (
            <button type="button" className={s.pill} onClick={onClose} aria-label="Turn fog off">
              Off
            </button>
          )}
        </span>
      </div>

      {open && (
        <div className={s.body}>
          <div className={s.buttonRow}>
            <button type="button" className={s.pill} onClick={onSteam}>Steam now</button>
            <button type="button" className={s.pill} onClick={onClear}>Clear</button>
            {actions}
          </div>

          {groups.map((group) => (
            <Section key={group.title} title={group.title}>
              {group.toggles?.map(({ key, label }) => (
                <FogToggle
                  key={key}
                  label={label}
                  checked={!!preset.fog[key]}
                  onChange={(v) => setFog(key, v as never)}
                />
              ))}
              {group.sliders.map(({ key, label, min, max, step }) => (
                <FogSlider
                  key={key}
                  label={label}
                  min={min}
                  max={max}
                  step={step}
                  value={preset.fog[key] as number}
                  onChange={(v) => setFog(key, v as never)}
                />
              ))}
              {group.title === "Steam" && (
                <div className={s.field}>
                  <span className={s.fieldLabel}>Steam colour</span>
                  <label className={s.colorField}>
                    <input
                      type="color"
                      value={preset.fog.steamColor}
                      onChange={(e) => setFog("steamColor", e.target.value)}
                    />
                    <span>{preset.fog.steamColor.toUpperCase()}</span>
                  </label>
                </div>
              )}
            </Section>
          ))}

          {children}

          <Section title="Preset">
            <div className={s.field}>
              <span className={s.fieldLabel}>Name</span>
              <input
                className={s.textField}
                value={preset.name}
                onChange={(e) => setPreset((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className={s.buttonRow}>
              <button type="button" className={s.pill} onClick={copyJson}>Copy</button>
              <button type="button" className={s.pill} onClick={pasteJson}>Paste</button>
            </div>
            <button
              type="button"
              className={`${s.pill} ${s.wide}`}
              onClick={() => {
                setPreset(defaults());
                flash("Reset to defaults");
              }}
            >
              Reset to defaults
            </button>
          </Section>

          <p className={s.hint}>Option/Alt + F hides this panel</p>
        </div>
      )}
      {open && (
        // Pinned under the scrolling settings so it's always in view.
        <div className={s.footerRow}>
          <button type="button" className={s.secondary} onClick={() => fileRef.current?.click()}>
            Import
          </button>
          <button type="button" className={s.primary} onClick={exportFile}>
            Export
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </div>
      )}
      {status && <p className={s.status}>{status}</p>}
    </aside>
  );
}

/** Collapsible section: bold title + chevron. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={s.section}>
      <button
        type="button"
        className={s.sectionHead}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <svg className={s.chevron} data-open={open} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      {open && <div className={s.sectionBody}>{children}</div>}
    </section>
  );
}

/** Label above, thick rounded track with value on the right. */
export function FogSlider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <label className={s.slider}>
      <span className={s.fieldLabel}>{label}</span>
      <span className={s.sliderRow}>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          style={{ ["--pct" as string]: `${Math.min(100, Math.max(0, pct))}%` }}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className={s.sliderValue}>{fmt(value, step)}</span>
      </span>
    </label>
  );
}

/** Uppercase label left, switch right. */
export function FogToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className={s.toggle}>
      <span className={s.fieldLabel}>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={s.switch} aria-hidden="true" />
    </label>
  );
}
