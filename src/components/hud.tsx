import { useEffect, useRef } from "react";
import { useHudStore } from "@/game/hudStore";
import { ROAD_W, ROAD_XS, ROAD_ZS, WORLD_EDGE } from "@/game/world";
import { isTouchClient } from "@/game/mobile";

function WantedStars({ n }: { n: number }) {
  return (
    <div className="flex gap-1" aria-label={`Wanted level ${n}`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={`size-4 sm:size-5 ${i < n ? "fill-wanted" : "fill-transparent stroke-muted"}`}
        >
          <path
            strokeWidth="1.6"
            d="M12 2.6l2.7 6.1 6.6.7-5 4.6 1.4 6.5L12 16.8 6.3 20.5 7.7 14 2.7 9.4l6.6-.7z"
          />
        </svg>
      ))}
    </div>
  );
}

function blipFill(kind: string) {
  if (kind === "mission") return "#ffd24a";
  if (kind === "objective") return "#3ee0d0";
  if (kind === "police") return "#ff5a6a";
  if (kind === "garage") return "#3ee0d0";
  if (kind === "hot") return "#ff8ad4";
  if (kind === "event") return "#7dffb3";
  if (kind === "token") return "#7ec8ff";
  if (kind === "drone") return "#e8eef4";
  if (kind === "vendor") return "#e8eef4";
  if (kind === "sport") return "#ffd24a";
  if (kind === "supply") return "#ff8ad4";
  if (kind === "player") return "#3ee0d0";
  return "#8b98a8";
}

function Minimap({ compact }: { compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimap = useHudStore((s) => s.minimap);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0c141c";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    const scale = 0.62;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-minimap.yaw);
    ctx.translate(-minimap.x * scale, -minimap.z * scale);

    ctx.strokeStyle = "#2a3340";
    ctx.lineWidth = ROAD_W * scale;
    ctx.lineCap = "square";
    ctx.beginPath();
    for (const x of ROAD_XS) {
      ctx.moveTo(x * scale, -WORLD_EDGE * scale);
      ctx.lineTo(x * scale, WORLD_EDGE * scale);
    }
    for (const z of ROAD_ZS) {
      ctx.moveTo(-WORLD_EDGE * scale, z * scale);
      ctx.lineTo(WORLD_EDGE * scale, z * scale);
    }
    ctx.stroke();

    ctx.fillStyle = "#1a7a88";
    ctx.fillRect(176 * scale, -WORLD_EDGE * scale, 80 * scale, WORLD_EDGE * 2 * scale);

    for (const b of minimap.blips) {
      ctx.fillStyle = blipFill(b.kind);
      ctx.beginPath();
      ctx.arc(b.x * scale, b.z * scale, b.kind === "police" ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = "#3ee0d0";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#3ee0d0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }, [minimap]);

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={160}
        height={160}
        className={`${compact ? "size-16" : "size-24 sm:size-36"} rounded-full`}
      />
      <span className="absolute top-1 left-1/2 -translate-x-1/2 font-display text-xs tracking-widest text-accent">
        N
      </span>
    </div>
  );
}

export function Hud() {
  const health = useHudStore((s) => s.health);
  const money = useHudStore((s) => s.money);
  const streetRep = useHudStore((s) => s.streetRep);
  const wanted = useHudStore((s) => s.wanted);
  const heatStatus = useHudStore((s) => s.heatStatus);
  const speed = useHudStore((s) => s.speed);
  const inVehicle = useHudStore((s) => s.inVehicle);
  const vehicleName = useHudStore((s) => s.vehicleName);
  const vehicleHealth = useHudStore((s) => s.vehicleHealth);
  const missionTitle = useHudStore((s) => s.missionTitle);
  const objective = useHudStore((s) => s.objective);
  const prompt = useHudStore((s) => s.prompt);
  const promptSub = useHudStore((s) => s.promptSub);
  const toast = useHudStore((s) => s.toast);
  const toastKind = useHudStore((s) => s.toastKind);
  const district = useHudStore((s) => s.district);
  const regionName = useHudStore((s) => s.regionName);

  const timeLabel = useHudStore((s) => s.timeLabel);
  const countdown = useHudStore((s) => s.countdown);
  const delivery = useHudStore((s) => s.delivery);
  const droneHud = useHudStore((s) => s.droneHud);
  const tokensFound = useHudStore((s) => s.tokensFound);
  const tokenTotal = useHudStore((s) => s.tokenTotal);
  const payoutFlash = useHudStore((s) => s.payoutFlash);
  const sport = useHudStore((s) => s.sport);
  const athleteRep = useHudStore((s) => s.athleteRep);
  const combat = useHudStore((s) => s.combat);
  const touchFlag = useHudStore((s) => s.touch);
  const touch = touchFlag || (typeof window !== "undefined" && isTouchClient());

  const toastClass =
    toastKind === "money" || toastKind === "ok"
      ? "text-money border-money/40"
      : toastKind === "heat"
        ? "text-wanted border-wanted/40"
        : toastKind === "fail"
          ? "text-danger border-danger/40"
          : "text-accent border-accent/40";

  const heatLabel =
    heatStatus === "pursuit"
      ? "Lose the heat"
      : heatStatus === "searching"
        ? "Searching..."
        : heatStatus === "escaped"
          ? "Escaped"
          : "Heat";

  return (
    <div className="pointer-events-none absolute inset-0 z-20 p-3 pt-[max(0.65rem,env(safe-area-inset-top))] sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="rounded-hud border border-border bg-surface/80 px-2.5 py-1.5 shadow-hud backdrop-blur-sm sm:px-3 sm:py-2">
          <p className={`font-display leading-none text-money tabular-nums ${touch ? "text-2xl" : "text-3xl sm:text-4xl"}`}>
            ${money.toLocaleString()}
          </p>
          {!touch || streetRep > 0 || athleteRep > 0 ? (
            <p className="mt-0.5 text-[10px] tracking-wider text-muted uppercase sm:text-[11px]">
              {streetRep > 0 || !touch ? (
                <>
                  Rep <span className="text-fg tabular-nums">{streetRep}</span>
                </>
              ) : null}
              {athleteRep > 0 ? (
                <>
                  {"  "}Athlete <span className="text-accent tabular-nums">{athleteRep}</span>
                </>
              ) : null}
            </p>
          ) : null}
          {payoutFlash ? (
            <p className="font-display text-xl text-money" style={{ animation: "pay-pop 1.6s ease-out both" }}>
              {payoutFlash}
            </p>
          ) : null}
          <div className={`mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2 ${touch ? "w-24" : "w-36"}`}>
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
            />
          </div>
        </div>

        <div className="hidden min-w-0 flex-1 justify-center sm:flex">
          {missionTitle && !touch ? (
            <div className="rounded-hud max-w-sm border border-border bg-surface/80 px-4 py-2 text-center shadow-hud backdrop-blur-sm">
              <p className="font-display text-lg leading-none tracking-wide text-accent uppercase">
                {missionTitle}
              </p>
              <p className="mt-1 text-sm text-fg">{objective}</p>
            </div>
          ) : (
            <div className="rounded-hud border border-border bg-surface/70 px-4 py-2 text-center shadow-hud backdrop-blur-sm">
              <p className="text-xs tracking-[0.2em] text-muted uppercase">{regionName}</p>
              <p className="text-[11px] tracking-wider text-fg uppercase">{district}</p>

              <p className="font-display text-xl leading-none text-fg">{timeLabel}</p>
            </div>
          )}
        </div>

        <div className="rounded-hud border border-border bg-surface/80 px-2 py-1.5 shadow-hud backdrop-blur-sm sm:px-3 sm:py-2">
          <div
            style={
              heatStatus === "pursuit" ? { animation: "heat-pulse 0.9s ease-in-out infinite" } : undefined
            }
          >
            <WantedStars n={wanted} />
          </div>
          <p
            className={`mt-0.5 text-right text-[10px] tracking-wider uppercase sm:text-[11px] ${
              heatStatus === "escaped"
                ? "text-money"
                : heatStatus === "pursuit"
                  ? "text-wanted"
                  : "text-muted"
            }`}
          >
            {heatLabel}
          </p>
        </div>
      </div>

      {missionTitle && touch ? (
        <div className="mt-2 flex justify-center">
          <div className="rounded-hud max-w-[78%] border border-border bg-surface/80 px-3 py-1.5 text-center shadow-hud">
            <p className="font-display text-sm leading-none text-accent uppercase">
              {missionTitle}
            </p>
            {objective ? <p className="mt-0.5 truncate text-[11px] text-fg">{objective}</p> : null}
          </div>
        </div>
      ) : null}

      {sport ? (
        <div className="mt-2 flex justify-center">
          <div className="rounded-hud min-w-44 border border-border bg-surface/88 px-3 py-1.5 text-center shadow-hud backdrop-blur-sm sm:min-w-56 sm:px-4 sm:py-2">
            <p className="font-display text-lg leading-none tracking-wide text-accent uppercase">
              {sport.title}
            </p>
            <p className={`mt-1 font-display leading-none text-fg tabular-nums ${touch ? "text-2xl" : "text-3xl"}`}>
              {sport.scoreHome}
              <span className="mx-2 text-muted">–</span>
              {sport.scoreAway}
            </p>
            <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">
              {sport.home}  ·  {sport.clock}  ·  {sport.away}
            </p>
            {sport.meter != null ? (
              <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full bg-accent" style={{ width: `${Math.max(4, sport.meter * 100)}%` }} />
              </div>
            ) : null}
            {sport.meterLabel ? (
              <p className="mt-1 text-[11px] tracking-wider text-accent uppercase">{sport.meterLabel}</p>
            ) : null}
            <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">
              {sport.archetype}  ·  Skill {Math.round(sport.skill)}
            </p>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="mt-4 flex justify-center">
          <p
            className={`rounded-md border bg-surface px-4 py-2 font-display text-xl tracking-wide uppercase ${toastClass}`}
            style={{ animation: "toast-in 180ms ease-out" }}
          >
            {toast}
          </p>
        </div>
      ) : null}

      {delivery ? (
        <div className="mt-3 flex justify-center sm:hidden">
          <div className="rounded-hud w-56 border border-border bg-surface/90 px-3 py-2 shadow-hud">
            <p className="font-display text-lg leading-none text-accent uppercase">{delivery.name}</p>
            <p className="mt-1 text-xs text-fg">
              Cond {delivery.condition}% · Payout ${delivery.payout.toLocaleString()}
            </p>
          </div>
        </div>
      ) : null}

      {droneHud ? (
        <div className="mt-3 flex justify-center">
          <div className="rounded-hud w-56 border border-border bg-surface/85 px-3 py-2 shadow-hud backdrop-blur-sm">
            <div className="flex items-center justify-between text-[11px] tracking-wider text-muted uppercase">
              <span>Signal</span>
              <span className="text-fg tabular-nums">{Math.round(droneHud.signal * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className={`h-full ${droneHud.signal < 0.22 ? "bg-wanted" : "bg-accent"}`}
                style={{ width: `${Math.max(4, droneHud.signal * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">
              Alt {Math.round(droneHud.altitude)}m
            </p>
          </div>
        </div>
      ) : null}

      {countdown ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="font-display text-7xl text-fg">{countdown}</p>
        </div>
      ) : null}

      <div
        className={`absolute ${
          touch ? "bottom-44 left-3" : "bottom-28 left-4 sm:bottom-6"
        }`}
      >
        <Minimap compact={touch} />
        {touch ? null : <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">{regionName} · {district}</p>}

        {tokensFound > 0 ? (
          <p className="text-[11px] tracking-wider text-accent uppercase">
            Tokens {tokensFound}/{tokenTotal}
          </p>
        ) : null}
      </div>

      {prompt ? (
        <div className={`nc-kbd-prompt absolute bottom-28 left-1/2 -translate-x-1/2 text-center sm:bottom-8 ${touch ? "hidden" : ""}`}>
          <p className="rounded-md border border-border bg-surface/90 px-4 py-2 text-sm font-medium tracking-wide text-fg uppercase">
            {prompt}
          </p>
          {promptSub ? (
            <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">{promptSub}</p>
          ) : null}
        </div>
      ) : null}

      {delivery ? (
        <div className="absolute top-1/2 right-4 hidden -translate-y-1/2 sm:block">
          <div className="rounded-hud w-56 border border-border bg-surface/90 px-4 py-3 shadow-hud backdrop-blur-sm">
            <p className="font-display text-2xl leading-none text-accent uppercase">
              {delivery.name}
            </p>
            {delivery.hot ? (
              <p className="mt-1 text-[11px] tracking-wider text-wanted uppercase">Hot vehicle</p>
            ) : null}
            {delivery.demand ? (
              <p className="mt-1 text-[11px] tracking-wider text-accent uppercase">{delivery.demand}</p>
            ) : null}
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Vehicle value</dt>
                <dd className="text-fg tabular-nums">${delivery.value.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Condition</dt>
                <dd className="text-fg tabular-nums">{delivery.condition}%</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Delivery payout</dt>
                <dd className="font-medium text-money tabular-nums">
                  ${delivery.payout.toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      ) : null}

      {inVehicle && !droneHud ? (
        <div className={`absolute ${touch ? "right-3 bottom-36" : "right-4 bottom-28 sm:right-6 sm:bottom-6"}`}>
          <div className="rounded-hud border border-border bg-surface/80 px-3 py-1.5 text-right shadow-hud backdrop-blur-sm sm:py-2">
            <p className="text-[10px] tracking-wider text-muted uppercase sm:text-[11px]">{vehicleName}</p>
            <p className={`font-display leading-none text-fg tabular-nums ${touch ? "text-2xl" : "text-4xl"}`}>
              {Math.round(speed * 4.2)}
              <span className="ml-1 text-base text-muted">km</span>
            </p>
            <div className="mt-1 ml-auto h-1 w-24 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full bg-danger"
                style={{ width: `${Math.max(0, Math.min(100, vehicleHealth))}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {combat && !inVehicle && !droneHud && !sport && (!touch || combat.equipped !== "Unarmed" || combat.aiming) ? (
        <div className={`absolute ${touch ? "right-3 bottom-40" : "right-4 bottom-28 sm:right-6 sm:bottom-6"}`}>
          <div className="rounded-hud min-w-28 border border-border bg-surface/80 px-3 py-2 text-right shadow-hud backdrop-blur-sm">
            <p className="text-[11px] tracking-wider text-muted uppercase">{combat.slot}</p>
            <p className="font-display text-2xl leading-none text-fg">{combat.equipped}</p>
            {combat.ranged ? (
              <p className="mt-1 font-display text-xl leading-none text-accent tabular-nums">
                {combat.reloading ? "REL" : combat.mag}
                <span className="ml-1 text-sm text-muted">/{combat.reserve}</span>
              </p>
            ) : (
              <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">Melee</p>
            )}
          </div>
        </div>
      ) : null}

      {combat?.aiming && !inVehicle ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative size-8">
            <span className="absolute top-0 left-1/2 h-2 w-px -translate-x-1/2 bg-accent" />
            <span className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 bg-accent" />
            <span className="absolute top-1/2 left-0 h-px w-2 -translate-y-1/2 bg-accent" />
            <span className="absolute top-1/2 right-0 h-px w-2 -translate-y-1/2 bg-accent" />
          </div>
        </div>
      ) : null}

      {combat && combat.hitDir !== 0 ? (
        <div
          className="pointer-events-none absolute inset-y-0 w-10 bg-wanted/30"
          style={{
            left: combat.hitDir < 0 ? 0 : undefined,
            right: combat.hitDir > 0 ? 0 : undefined,
          }}
        />
      ) : null}

      {combat?.wheel && !touch ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-hud grid w-64 grid-cols-1 gap-1 border border-border bg-surface/90 p-3 shadow-hud">
            <p className="text-center text-[11px] tracking-wider text-muted uppercase">Equipment</p>
            {["1 Unarmed", "2 Melee", "3 Compact", "4 Primary", "5 Special"].map((l) => (
              <p key={l} className="text-center text-sm text-fg">
                {l}
              </p>
            ))}
            <p className="text-center text-[11px] tracking-wider text-muted uppercase">Hold Gear</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
