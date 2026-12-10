"use client";

// Controls for the splash cursor trail, same look as the fog hover panel
// (shares its styles and slider / toggle / section pieces). Shown on the
// splash with ?trail in the address. Settings save in this browser; Export
// / Import move them around as JSON.

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { FogSlider, FogToggle, Section } from "./lab/fog-hover/fog-controls";
import s from "./lab/fog-hover/fog-hover-lab.module.css";
import { DEFAULT_TRAIL, type TrailConfig } from "./splash-trail";

const SLIDERS: { key: keyof TrailConfig; label: string; min: number; max: number; step: number }[] = [
  { key: "spacing", label: "Spacing (px)", min: 10, max: 1000, step: 10 },
  { key: "width", label: "Image width (px)", min: 60, max: 700, step: 10 },
  { key: "maxImages", label: "Max images", min: 1, max: 12, step: 1 },
  { key: "inMs", label: "Appear (ms)", min: 0, max: 1500, step: 10 },
  { key: "lifeMs", label: "Stay (ms)", min: 0, max: 5000, step: 50 },
  { key: "fadeMs", label: "Fade out (ms)", min: 0, max: 3000, step: 25 },
  { key: "startScale", label: "Start scale", min: 0.2, max: 1.5, step: 0.01 },
  { key: "rotation", label: "Random tilt (deg)", min: 0, max: 45, step: 1 },
];

export function parseTrail(raw: unknown, current: TrailConfig): TrailConfig {
  if (!raw || typeof raw !== "object") throw new Error("Not a JSON object");
  const obj = raw as Record<string, unknown>;
  const src = (obj.trail && typeof obj.trail === "object" ? obj.trail : obj) as Record<string, unknown>;
  const next = { ...current };
  for (const key of Object.keys(DEFAULT_TRAIL) as (keyof TrailConfig)[]) {
    const v = src[key];
    if (typeof DEFAULT_TRAIL[key] === "boolean") {
      if (typeof v === "boolean") (next[key] as boolean) = v;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      (next[key] as number) = v;
    }
  }
  return next;
}

export function SplashTrailControls({
  config,
  setConfig,
  imageCount,
}: {
  config: TrailConfig;
  setConfig: Dispatch<SetStateAction<TrailConfig>>;
  imageCount: number;
}) {
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((cur) => (cur === msg ? "" : cur)), 2500);
  };

  const exportFile = () => {
    const blob = new Blob([JSON.stringify({ name: "70oC splash trail", trail: config }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "splash-trail.json";
    a.click();
    URL.revokeObjectURL(url);
    flash("Exported");
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = parseTrail(JSON.parse(await file.text()), config);
      setConfig(parsed);
      flash("Imported");
    } catch (err) {
      flash(`Import failed: ${(err as Error).message}`);
    }
  };

  return (
    // Above the splash itself (z-index 9999).
    <aside className={s.panel} data-open={open} data-lenis-prevent style={{ zIndex: 10001 }}>
      <div className={s.bar}>
        <span className={s.barTitle}>Splash trail</span>
        <span className={s.barButtons}>
          <button type="button" className={s.pill} onClick={() => setOpen((o) => !o)}>
            {open ? "Hide" : "Controls"}
          </button>
        </span>
      </div>

      {open && (
        <div className={s.body}>
          <Section title="Trail">
            {SLIDERS.map(({ key, label, min, max, step }) => (
              <FogSlider
                key={key}
                label={label}
                min={min}
                max={max}
                step={step}
                value={config[key] as number}
                onChange={(v) => setConfig((c) => ({ ...c, [key]: v }))}
              />
            ))}
            <FogToggle
              label="Random order"
              checked={config.random}
              onChange={(v) => setConfig((c) => ({ ...c, random: v }))}
            />
          </Section>
          <button
            type="button"
            className={`${s.pill} ${s.wide}`}
            onClick={() => {
              setConfig({ ...DEFAULT_TRAIL });
              flash("Reset to defaults");
            }}
          >
            Reset to defaults
          </button>
          <p className={s.hint}>
            {imageCount
              ? `${imageCount} image${imageCount === 1 ? "" : "s"} from Site Settings > Entrance Splash Gallery`
              : "No images yet: add them in Site Settings > Entrance Splash Gallery"}
          </p>
        </div>
      )}
      {open && (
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
