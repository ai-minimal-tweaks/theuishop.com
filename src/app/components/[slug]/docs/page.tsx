import { Suspense } from "react";
import { ComponentDocsRoute } from "@/components/shell/RouteParam";
import { GridSkeleton } from "@/components/library/Skeletons";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";

export function generateStaticParams() {
  return BUILTIN_COMPONENTS.map((c) => ({ slug: c.id }));
}

export const metadata = { title: "Component documentation", description: "The settings, source code and usage instructions for this component." };

export default function DocsPage() {
  return (
    <>
      <Suspense fallback={<GridSkeleton count={2} />}>
        <ComponentDocsRoute />
      </Suspense>
    </>
  );
}
