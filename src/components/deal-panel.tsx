import type { DealBtn, DealCard, InvLine } from "@/game/types";

function toneClass(t: DealBtn["tone"]) {
  if (t === "primary") return "bg-accent text-bg";
  if (t === "alt") return "border border-border bg-surface-2 text-fg";
  if (t === "danger") return "border border-wanted/50 bg-surface-2 text-wanted";
  return "border border-border bg-transparent text-muted";
}

export function DealPanel({
  deal,
  onDeal,
  invOpen,
  invLines,
}: {
  deal: DealCard;
  onDeal: (id: string) => void;
  invOpen: boolean;
  invLines: InvLine[];
}) {
  if (!deal && !invOpen) return null;
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-10 sm:pb-0">
      <div className="rounded-t-2xl w-full max-w-md border border-border bg-surface/97 p-4 shadow-hud backdrop-blur-sm sm:rounded-xl">
        {deal ? (
          <>
            <p className="text-[11px] tracking-[0.2em] text-muted uppercase">{deal.vendor}</p>
            <h2 className="font-display text-2xl leading-none text-fg uppercase">{deal.title}</h2>
            <p className="mt-1 text-sm text-muted">{deal.body}</p>
            {deal.result ? (
              <p
                className={`mt-2 font-display text-xl ${
                  deal.resultTone === "fail"
                    ? "text-wanted"
                    : deal.resultTone === "ok"
                      ? "text-money"
                      : "text-accent"
                }`}
              >
                {deal.result}
              </p>
            ) : null}
            {deal.lines.length ? (
              <dl className="mt-3 space-y-1 text-sm">
                {deal.lines.map((l) => (
                  <div key={l.k} className="flex justify-between gap-3">
                    <dt className="text-muted">{l.k}</dt>
                    <dd className="text-fg tabular-nums">{l.v}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <div className="mt-4 grid grid-cols-1 gap-2">
              {deal.buttons.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`min-h-12 rounded-lg px-3 text-sm font-semibold tracking-wide uppercase ${toneClass(b.tone)}`}
                  onClick={() => onDeal(b.id)}
                >
                  {b.label}
                </button>
              ))}
            </div>
            {deal.invHint ? (
              <p className="mt-3 text-[11px] tracking-wider text-muted uppercase">{deal.invHint}</p>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-[11px] tracking-[0.2em] text-muted uppercase">Inventory</p>
            <h2 className="font-display text-2xl leading-none text-fg uppercase">Bag</h2>
            {invLines.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing on you.</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {invLines.map((l) => (
                  <li key={l.name} className="flex justify-between gap-3">
                    <span className="text-fg">
                      {l.name}
                      {l.hot ? <span className="ml-2 text-[11px] tracking-wider text-wanted uppercase">Hot</span> : null}
                    </span>
                    <span className="text-muted tabular-nums">×{l.qty}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
