import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/components/game-shell";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ property: "og:image", content: "https://neon-county.vercel.app/og.jpg" }, { property: "og:description", content: "Explore Harbor City on your own, then catch a charter flight to Vostra, Kavir or Koryo." }, { title: "NEON COUNTY | Open-World Driving & Action Game" }, { name: "description", content: "Explore Harbor City, drive vehicles and travel across four regions in NEON COUNTY, a single-player open-world action game for the browser." }], links: [
  {
    "rel": "canonical",
    "href": "https://neon-county.vercel.app/"
  },
  {
    "rel": "alternate",
    "type": "application/json",
    "href": "https://neon-county.vercel.app/product.json"
  },
  {
    "rel": "alternate",
    "type": "text/plain",
    "href": "https://neon-county.vercel.app/llms.txt"
  }
], scripts: [{ type: "application/ld+json", children: JSON.stringify({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Neon County",
  "url": "https://neon-county.vercel.app/",
  "description": "Drive through four open-world regions. Explore Harbor City on your own, then catch a charter flight to Vostra, Kavir or Koryo.",
  "applicationCategory": "GameApplication",
  "@id": "https://neon-county.vercel.app/#application"
}) }] }),
  component: Home,
});

function Home() {
  return (
    <main className="h-dvh w-full overflow-hidden bg-bg">
      <GameShell />
    </main>
  );
}
