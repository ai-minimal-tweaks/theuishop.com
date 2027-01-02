import { Suspense } from "react";
import { PlaygroundRoute } from "@/components/shell/RouteParam";
import { PlaygroundSkeleton } from "@/components/library/Skeletons";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";

export function generateStaticParams() {
  return BUILTIN_COMPONENTS.map((c) => ({ slug: c.id }));
}

export const metadata = { title: "Component playground", description: "Preview this animated component, change its settings and copy the code." };

export default function ComponentPage() {
  return (
    <Suspense fallback={<PlaygroundSkeleton />}>
      <PlaygroundRoute />
    </Suspense>
  );
}
