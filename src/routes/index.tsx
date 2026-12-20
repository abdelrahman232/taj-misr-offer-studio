import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TAJ MISR | Property Offer Manager" },
      { name: "description", content: "Private workspace for property inventory, payment plans and client offers." },
      { property: "og:title", content: "TAJ MISR | Property Offer Manager" },
      { property: "og:description", content: "Private workspace for property inventory, payment plans and client offers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <p className="eyebrow">Private workspace</p>
        <h1 className="mt-4 text-5xl font-semibold text-gold-gradient">TAJ MISR</h1>
        <p className="mt-2 font-display text-xl text-foreground">Property Offer Manager</p>
        <div className="gold-rule mx-auto my-8 w-40" />
        <p className="text-sm text-muted-foreground">
          Setup in progress. Sign-in and the workspace screens are not built yet.
        </p>
      </div>
    </main>
  );
}