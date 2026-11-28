import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/components/game-shell";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "NEON COUNTY | Open-World Driving & Action Game" }, { name: "description", content: "Explore Harbor City, drive vehicles and travel across four regions in NEON COUNTY, a single-player open-world action game for the browser." }], links: [{ rel: "canonical", href: "https://neon-county.vercel.app/" }] }),
  component: Home,
});

function Home() {
  return (
    <main className="h-dvh w-full overflow-hidden bg-bg">
      <GameShell />
    </main>
  );
}
