import { useHudStore } from "@/game/hudStore";

type Props = { onPlay: () => void; touch?: boolean };

export function StartScreen({ onPlay, touch }: Props) {
  const ready = useHudStore((s) => s.ready);

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-end bg-overlay sm:justify-center">
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-bg to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-bg to-transparent" />

      <div className="relative mb-10 flex w-full max-w-xl flex-col items-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-center sm:mb-0">
        <p className="text-sm font-medium tracking-[0.35em] text-accent uppercase">
          The Neon World
        </p>
        <h1 className="font-display mt-1 text-6xl leading-none font-semibold tracking-tight text-fg uppercase sm:text-8xl">
          Neon
          <span className="block text-accent">County</span>
        </h1>
        <p className="mt-4 max-w-md text-base leading-snug text-muted">
          One player. Four regions. Drive to Harbor Air and charter to Vostra, Kavir, or Koryo — ice, desert, and mountain cities with the same sandbox.
        </p>


        <button
          type="button"
          disabled={!ready}
          onClick={onPlay}
          className="mt-8 min-h-12 rounded-xl bg-accent px-10 py-3 text-base font-semibold tracking-wide text-bg uppercase transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {ready ? "Enter the city" : "Loading city…"}
        </button>

        <a href="/about.html" className="mt-3 text-sm text-muted underline">About Neon County</a>

        {touch ? (
          <dl className="mt-8 grid w-full grid-cols-2 gap-x-6 gap-y-2 text-left text-sm text-muted">
            <div>
              <dt className="text-xs tracking-wider uppercase">Move</dt>
              <dd className="font-medium text-fg">Left stick</dd>
            </div>
            <div>
              <dt className="text-xs tracking-wider uppercase">Look</dt>
              <dd className="font-medium text-fg">Swipe right</dd>
            </div>
            <div>
              <dt className="text-xs tracking-wider uppercase">Action</dt>
              <dd className="font-medium text-fg">Context button</dd>
            </div>
            <div>
              <dt className="text-xs tracking-wider uppercase">Drive</dt>
              <dd className="font-medium text-fg">Steer · Gas · Brake</dd>
            </div>
          </dl>
        ) : (
          <>
            <dl className="mt-8 grid w-full grid-cols-2 gap-x-6 gap-y-2 text-left text-sm text-muted sm:grid-cols-4">
              <div>
                <dt className="text-xs tracking-wider uppercase">Move</dt>
                <dd className="font-medium text-fg">WASD</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wider uppercase">Take / Enter</dt>
                <dd className="font-medium text-fg">E</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wider uppercase">Handbrake</dt>
                <dd className="font-medium text-fg">Space</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wider uppercase">Pause</dt>
                <dd className="font-medium text-fg">Esc</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs tracking-wider text-muted uppercase">
              I inventory · T fire · V aim · G wheel · Q tackle · sports at Coastal Park
            </p>
          </>
        )}
      </div>
    </div>
  );
}
