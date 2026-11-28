import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/components/game-shell";

export const Route = createFileRoute("/")({
  head: () => ({ links: [{ rel: "canonical", href: "https://neon-county.vercel.app/" }] }),
  component: Home,
});

function Home() {
  return (
    <main className="h-dvh w-full overflow-hidden bg-bg">
      <GameShell />
    </main>
  );
}
