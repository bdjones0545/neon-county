import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GameHandle } from "@/game/engine";
import { useHudStore } from "@/game/hudStore";
import { isTouchClient, loadSettings, type MobileSettings, type PerfMode } from "@/game/mobile";
import { Hud } from "./hud";
import { DealPanel } from "./deal-panel";
import { MobileControls } from "./mobile-controls";
import { StartScreen } from "./start-screen";

export function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const [touch, setTouch] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [portraitWarn, setPortraitWarn] = useState(false);
  const rotateDismissed = useRef(false);
  const [game, setGame] = useState<GameHandle | null>(null);
  const [hint, setHint] = useState<"move" | "drive" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<MobileSettings>(() => loadSettings());
  const mode = useHudStore((s) => s.mode);
  const deal = useHudStore((s) => s.deal);
  const invOpen = useHudStore((s) => s.invOpen);
  const invLines = useHudStore((s) => s.invLines);
  const inVehicle = useHudStore((s) => s.inVehicle);

  useEffect(() => {
    const t = isTouchClient();
    setTouch(t);
    useHudStore.getState().patch({ touch: t });
    const layout = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const land = w > h;
      setLandscape(land);
      setPortraitWarn(t && !land && h / Math.max(1, w) > 1.35 && !rotateDismissed.current);
    };
    layout();
    window.addEventListener("resize", layout);
    window.addEventListener("orientationchange", layout);
    const dismissRotate = window.setTimeout(() => {
      rotateDismissed.current = true;
      setPortraitWarn(false);
    }, 5600);
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;
    let handle: GameHandle | null = null;
    void import("@/game/engine").then(({ createGame }) => {
      if (!alive || !canvasRef.current) return;
      handle = createGame(canvasRef.current);
      gameRef.current = handle;
      setGame(handle);
      setSettings(handle.settings());
    });
    return () => {
      alive = false;
      handle?.dispose();
      gameRef.current = null;
      window.removeEventListener("resize", layout);
      window.removeEventListener("orientationchange", layout);
      window.clearTimeout(dismissRotate);
    };
  }, []);

  useEffect(() => {
    if (mode !== "play" || !touch) return;
    if (!settings.hintSeen) {
      setHint("move");
      const t = window.setTimeout(() => {
        setHint(null);
        const next = { ...settings, hintSeen: true };
        setSettings(next);
        gameRef.current?.applySettings({ hintSeen: true });
      }, 4200);
      return () => window.clearTimeout(t);
    }
  }, [mode, touch, settings.hintSeen]);

  useEffect(() => {
    if (!touch || !inVehicle || settings.driveHintSeen || mode !== "play") return;
    setHint("drive");
    const t = window.setTimeout(() => {
      setHint(null);
      gameRef.current?.applySettings({ driveHintSeen: true });
      setSettings((s) => ({ ...s, driveHintSeen: true }));
    }, 3200);
    return () => window.clearTimeout(t);
  }, [inVehicle, touch, settings.driveHintSeen, mode]);

  const play = () => gameRef.current?.start();
  const resume = () => gameRef.current?.resume();
  const pause = () => gameRef.current?.pause();

  const patchSettings = (p: Partial<MobileSettings>) => {
    const next = { ...settings, ...p };
    setSettings(next);
    gameRef.current?.applySettings(p);
  };

  return (
    <div className={`relative h-dvh w-full touch-none overflow-hidden bg-bg select-none ${touch ? "nc-touch" : ""}`}>
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full touch-none" />

      {mode === "title" ? <StartScreen onPlay={play} touch={touch} /> : null}
      {mode === "play" || mode === "paused" || mode === "busted" || mode === "wasted" ? (
        <Hud />
      ) : null}
      {mode === "play" ? (
        <DealPanel
          deal={deal}
          invOpen={invOpen}
          invLines={invLines}
          onDeal={(id) => gameRef.current?.deal(id)}
        />
      ) : null}
      {mode === "play" && touch && !settingsOpen ? <MobileControls game={game} landscape={landscape} /> : null}

      {mode === "play" && touch ? (
        <div className="pointer-events-auto absolute top-[max(4.8rem,calc(env(safe-area-inset-top)+4.2rem))] right-3 z-40 flex gap-1.5">
          <IconBtn label="Pause" onClick={pause}>
            II
          </IconBtn>
          <IconBtn label="Settings" onClick={() => setSettingsOpen(true)}>
            SET
          </IconBtn>
        </div>
      ) : null}

      {portraitWarn && mode === "play" ? (
        <button
          type="button"
          className="pointer-events-auto absolute top-[max(0.35rem,env(safe-area-inset-top))] left-1/2 z-40 -translate-x-1/2 rounded-full border border-border bg-surface/90 px-3 py-1 text-[10px] tracking-wider text-muted uppercase"
          onClick={() => {
            rotateDismissed.current = true;
            setPortraitWarn(false);
          }}
        >
          Rotate for the best experience
        </button>
      ) : null}

      {hint && mode === "play" ? (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-40 flex justify-center px-4">
          <div className="rounded-hud border border-border bg-surface/90 px-4 py-2 text-center shadow-hud">
            {hint === "move" ? (
              <>
                <p className="font-display text-xl text-fg uppercase">Move · Look · Action</p>
                <p className="text-[11px] tracking-wider text-muted uppercase">Left stick · swipe right · tap button</p>
              </>
            ) : (
              <>
                <p className="font-display text-xl text-fg uppercase">Steer · Gas · Brake</p>
                <p className="text-[11px] tracking-wider text-muted uppercase">Left pad · right thumb</p>
              </>
            )}
          </div>
        </div>
      ) : null}

      {settingsOpen ? (
        <SettingsSheet
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onChange={patchSettings}
        />
      ) : null}

      {mode === "paused" ? (
        <Overlay
          title="Paused"
          body={
            touch
              ? "Left stick moves. Swipe the right side to look. Action changes with what you are near."
              : "WASD move · E enter · T fire · V aim · G equipment · R reset/reload · F drone · I bag · Esc pause"
          }
          action="Resume"
          extra={
            <button
              type="button"
              className="mt-2 min-h-12 w-full rounded-lg border border-border text-sm font-semibold tracking-wide text-fg uppercase"
              onClick={() => setSettingsOpen(true)}
            >
              Settings
            </button>
          }
          onAction={resume}
        />
      ) : null}
      {mode === "busted" ? (
        <Overlay
          title="Busted"
          body="County units boxed you in. Bail takes a cut of your cash."
          action="Walk out"
          onAction={resume}
        />
      ) : null}
      {mode === "wasted" ? (
        <Overlay
          title="Knocked Out"
          body="County medics dump you back at Harbor Court. A little lighter. Heat cools off."
          action="Get up"
          onAction={resume}
        />
      ) : null}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="min-h-11 min-w-11 rounded-xl border border-border bg-surface/80 text-sm font-semibold text-fg"
    >
      {children}
    </button>
  );
}

function Overlay({
  title,
  body,
  action,
  onAction,
  extra,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-overlay px-6">
      <div className="rounded-xl w-full max-w-sm border border-border bg-surface p-6 shadow-hud">
        <h2 className="font-display text-4xl leading-none text-fg uppercase">{title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">{body}</p>
        <button
          type="button"
          onClick={onAction}
          className="mt-6 min-h-12 w-full rounded-lg bg-accent text-sm font-semibold tracking-wide text-bg uppercase"
        >
          {action}
        </button>
        {extra}
      </div>
    </div>
  );
}

function SettingsSheet({
  settings,
  onClose,
  onChange,
}: {
  settings: MobileSettings;
  onClose: () => void;
  onChange: (p: Partial<MobileSettings>) => void;
}) {
  const modes: PerfMode[] = ["auto", "quality", "performance"];
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-overlay sm:items-center">
      <div className="rounded-t-2xl w-full max-w-md border border-border bg-surface p-5 shadow-hud sm:rounded-xl">
        <h2 className="font-display text-3xl leading-none text-fg uppercase">Settings</h2>
        <label className="mt-4 flex min-h-12 items-center justify-between text-sm">
          <span className="text-fg">Audio</span>
          <input
            type="checkbox"
            checked={settings.audio}
            onChange={(e) => onChange({ audio: e.target.checked })}
            className="size-5 accent-accent"
          />
        </label>
        <p className="mt-3 text-[11px] tracking-wider text-muted uppercase">Performance</p>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ perf: m })}
              className={`min-h-11 rounded-lg text-xs font-semibold tracking-wide uppercase ${
                settings.perf === m ? "bg-accent text-bg" : "border border-border text-fg"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm text-fg">
          Camera sensitivity
          <input
            type="range"
            min={0.4}
            max={1.8}
            step={0.05}
            value={settings.camSens}
            onChange={(e) => onChange({ camSens: Number(e.target.value) })}
            className="mt-2 w-full accent-accent"
          />
        </label>
        <label className="mt-3 flex min-h-12 items-center justify-between text-sm">
          <span className="text-fg">Aim assist</span>
          <input
            type="checkbox"
            checked={settings.aimAssist}
            onChange={(e) => onChange({ aimAssist: e.target.checked })}
            className="size-5 accent-accent"
          />
        </label>
        <label className="flex min-h-12 items-center justify-between text-sm">
          <span className="text-fg">Reduced camera shake</span>
          <input
            type="checkbox"
            checked={settings.reducedShake}
            onChange={(e) => onChange({ reducedShake: e.target.checked })}
            className="size-5 accent-accent"
          />
        </label>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 min-h-12 w-full rounded-lg bg-accent text-sm font-semibold tracking-wide text-bg uppercase"
        >
          Done
        </button>
      </div>
    </div>
  );
}
