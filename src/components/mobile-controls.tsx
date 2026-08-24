import { useCallback, useEffect, useRef, useState } from "react";
import type { GameHandle } from "@/game/engine";
import { useHudStore } from "@/game/hudStore";
import { sportActions } from "@/game/mobile";
import type { TouchState } from "@/game/types";

type Props = { game: GameHandle | null; landscape: boolean };

const WHEEL = [
  { n: 1, label: "Unarmed", ang: -90 },
  { n: 2, label: "Melee", ang: -18 },
  { n: 3, label: "Compact", ang: 54 },
  { n: 4, label: "Primary", ang: 126 },
  { n: 5, label: "Special", ang: 198 },
];

function Pad({
  label,
  sub,
  onDown,
  onUp,
  accent,
  solid,
  wide,
  huge,
}: {
  label: string;
  sub?: string;
  onDown: () => void;
  onUp: () => void;
  accent?: boolean;
  solid?: boolean;
  wide?: boolean;
  huge?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`touch-none select-none rounded-2xl border px-3 text-xs font-semibold tracking-wide uppercase transition-[transform,opacity] duration-100 active:scale-95 ${
        huge ? "min-h-16 min-w-20" : wide ? "min-h-14 min-w-24" : "min-h-12 min-w-14"
      } ${
        solid
          ? "border-accent/40 bg-accent text-bg"
          : accent
            ? "border-accent/50 bg-surface/80 text-accent"
            : "border-border bg-surface/78 text-fg"
      }`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onUp();
      }}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      <span className="block leading-none">{label}</span>
      {sub ? <span className="mt-0.5 block text-[10px] tracking-wider text-muted normal-case">{sub}</span> : null}
    </button>
  );
}

export function MobileControls({ game, landscape }: Props) {
  const inVehicle = useHudStore((s) => s.inVehicle);
  const droneHud = useHudStore((s) => s.droneHud);
  const interactLabel = useHudStore((s) => s.interactLabel);
  const prompt = useHudStore((s) => s.prompt);
  const canReset = useHudStore((s) => s.canReset);
  const deal = useHudStore((s) => s.deal);
  const invOpen = useHudStore((s) => s.invOpen);
  const sport = useHudStore((s) => s.sport);
  const combat = useHudStore((s) => s.combat);
  const mode = useHudStore((s) => s.mode);

  const stickRef = useRef<HTMLDivElement>(null);
  const lookPid = useRef<number | null>(null);
  const stickPid = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [wheel, setWheel] = useState(false);
  const [wheelPick, setWheelPick] = useState(1);
  const [pressed, setPressed] = useState<string | null>(null);

  const flying = !!droneHud;
  const paused = mode !== "play";
  const modal = !!deal || invOpen || paused;
  const onFoot = !flying && !inVehicle && !sport && !deal;
  const armed = onFoot && !!combat && combat.equipped !== "Unarmed";
  const brawl = onFoot && !!combat?.brawl;
  const showCombat = armed || brawl || (onFoot && interactLabel === "Rob");
  const acts = sportActions(sport?.title);
  const actionLabel = flying
    ? "Scan"
    : sport
      ? acts.primary
      : interactLabel || (inVehicle ? "Exit" : "Enter");

  const setStick = useCallback(
    (clientX: number, clientY: number, driving: boolean) => {
      const el = stickRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = (clientX - cx) / (r.width * 0.42);
      let dy = (cy - clientY) / (r.height * 0.42);
      if (driving) dy *= 0.15;
      const m = Math.hypot(dx, dy);
      if (m > 1) {
        dx /= m;
        dy /= m;
      }
      setKnob({ x: dx, y: dy });
      game?.setTouch({ x: dx, y: driving ? 0 : dy, sprint: !driving && m > 0.82 });
    },
    [game],
  );

  const clearStick = useCallback(() => {
    stickPid.current = null;
    setKnob({ x: 0, y: 0 });
    game?.setTouch({ x: 0, y: 0, sprint: false });
  }, [game]);

  const clearLook = useCallback(() => {
    lookPid.current = null;
    game?.setTouch({ lookX: 0, lookY: 0 });
  }, [game]);

  useEffect(() => {
    const dump = () => {
      clearStick();
      clearLook();
      game?.setTouch({
        jump: false,
        interact: false,
        brake: false,
        deploy: false,
        droneDown: false,
        reset: false,
        bag: false,
        action: false,
        aim: false,
        attack: false,
        wheel: false,
        gas: 0,
        handbrake: false,
      });
      setWheel(false);
      setPressed(null);
    };
    window.addEventListener("blur", dump);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) dump();
    });
    window.addEventListener("orientationchange", dump);
    return () => {
      window.removeEventListener("blur", dump);
      dump();
    };
  }, [clearLook, clearStick, game]);

  const press = <K extends keyof TouchState>(key: K, v: TouchState[K]) => {
    game?.setTouch({ [key]: v } as Partial<TouchState>);
  };

  if (modal) return null;

  const stickSize = landscape ? "size-28" : "size-36";

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      <div
        className="pointer-events-auto absolute inset-y-0 right-0 w-[58%]"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          lookPid.current = e.pointerId;
          lastLook.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPid.current !== e.pointerId) return;
          const dx = e.clientX - lastLook.current.x;
          const dy = e.clientY - lastLook.current.y;
          lastLook.current = { x: e.clientX, y: e.clientY };
          game?.setTouch({ lookX: dx, lookY: dy });
        }}
        onPointerUp={clearLook}
        onPointerCancel={clearLook}
        onLostPointerCapture={clearLook}
      />

      <div
        className={`pointer-events-none absolute bottom-0 left-0 right-0 flex items-end justify-between px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8 ${
          landscape ? "gap-4" : "gap-2"
        }`}
      >
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          {inVehicle && !sport && !flying ? (
            <p className="ml-2 text-[10px] tracking-[0.2em] text-muted uppercase">Steer</p>
          ) : null}
          <div
            ref={stickRef}
            className={`relative ${stickSize} touch-none rounded-full border border-border bg-surface/55`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              stickPid.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setStick(e.clientX, e.clientY, inVehicle && !sport && !flying);
            }}
            onPointerMove={(e) => {
              if (stickPid.current !== e.pointerId) return;
              e.preventDefault();
              setStick(e.clientX, e.clientY, inVehicle && !sport && !flying);
            }}
            onPointerUp={clearStick}
            onPointerCancel={clearStick}
            onLostPointerCapture={clearStick}
          >
            <div
              className="absolute top-1/2 left-1/2 size-14 rounded-full bg-fg/80 shadow-hud"
              style={{
                transform: `translate(calc(-50% + ${knob.x * (landscape ? 36 : 48)}px), calc(-50% + ${-knob.y * (landscape ? 36 : 48)}px))`,
              }}
            />
          </div>
        </div>

        <div className={`pointer-events-auto flex flex-col items-end ${landscape ? "gap-2" : "gap-2.5"}`}>
          {canReset ? (
            <Pad label="Reset" accent onDown={() => press("reset", true)} onUp={() => press("reset", false)} />
          ) : null}

          {onFoot ? (
            <Pad
              label="Gear"
              onDown={() => {
                setWheel(true);
                press("wheel", true);
              }}
              onUp={() => {
                setWheel(false);
                press("wheel", false);
                game?.equipSlot(wheelPick);
                press("slotPick", 0);
              }}
            />
          ) : null}

          {flying || (!inVehicle && !sport && (interactLabel === "Deploy" || prompt?.includes("DEPLOY"))) ? (
            <Pad
              label={flying ? "Land" : "Drone"}
              onDown={() => press("deploy", true)}
              onUp={() => press("deploy", false)}
            />
          ) : null}

          {sport && acts.alt ? (
            <Pad label={acts.alt} onDown={() => press("action", true)} onUp={() => press("action", false)} />
          ) : null}

          {onFoot && showCombat ? (
            <div className="flex items-end gap-2">
              <Pad
                label={
                  combat?.ranged
                    ? combat.aiming
                      ? "Aiming"
                      : "Aim"
                    : combat?.aiming
                      ? "Blocking"
                      : "Block"
                }
                accent
                onDown={() => press("aim", true)}
                onUp={() => press("aim", false)}
              />
              <Pad
                label={combat?.ranged ? (combat.reloading ? "Rel" : "Fire") : "Attack"}
                solid
                huge
                onDown={() => press("attack", true)}
                onUp={() => press("attack", false)}
              />
            </div>
          ) : null}

          {brawl ? (
            <Pad label="Dodge" onDown={() => press("dodge", true)} onUp={() => press("dodge", false)} />
          ) : null}

          {inVehicle && !sport && !flying ? (
            <div className="flex items-end gap-2">
              <Pad
                label="Brake"
                wide
                onDown={() => press("brake", true)}
                onUp={() => press("brake", false)}
              />
              <Pad
                label="Gas"
                solid
                huge
                onDown={() => {
                  setPressed("gas");
                  press("gas", 1);
                }}
                onUp={() => {
                  setPressed(null);
                  press("gas", 0);
                }}
              />
            </div>
          ) : null}

          {flying ? (
            <div className="flex gap-2">
              <Pad label="Down" onDown={() => press("droneDown", true)} onUp={() => press("droneDown", false)} />
              <Pad label="Up" solid onDown={() => press("jump", true)} onUp={() => press("jump", false)} />
            </div>
          ) : null}

          <div className="flex items-end gap-2">
            <div className="flex flex-col items-center">
              <Pad
                label={actionLabel}
                solid={!inVehicle || !!sport}
                wide
                onDown={() => press("interact", true)}
                onUp={() => press("interact", false)}
              />
            </div>
            {flying ? null : inVehicle && !sport ? (
              <Pad
                label="Handbrake"
                onDown={() => press("handbrake", true)}
                onUp={() => press("handbrake", false)}
              />
            ) : (
              <Pad
                label={sport ? acts.secondary : "Jump"}
                wide
                onDown={() => press("jump", true)}
                onUp={() => press("jump", false)}
              />
            )}
          </div>
        </div>
      </div>

      {wheel ? (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center">
          <div className="relative size-64">
            {WHEEL.map((w) => {
              const rad = (w.ang * Math.PI) / 180;
              const x = Math.cos(rad) * 88;
              const y = Math.sin(rad) * 88;
              const on = wheelPick === w.n;
              return (
                <button
                  key={w.n}
                  type="button"
                  className={`absolute min-h-12 min-w-20 -translate-x-1/2 -translate-y-1/2 rounded-xl border px-2 text-xs font-semibold tracking-wide uppercase ${
                    on ? "border-accent bg-accent text-bg" : "border-border bg-surface/90 text-fg"
                  }`}
                  style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
                  onPointerEnter={() => {
                    setWheelPick(w.n);
                    press("slotPick", w.n);
                  }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setWheelPick(w.n);
                    press("slotPick", w.n);
                  }}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {pressed === "gas" ? <span className="sr-only">Accelerating</span> : null}
    </div>
  );
}
