import type { Metadata } from "next";
import { Suspense } from "react";
import { Library, LibraryStill } from "@/components/library/Library";

export const metadata: Metadata = { title: "Components", description: "Search and filter every animated component on The UI Shop." };

export default function ComponentsPage() {
  return (
    <>
      <Suspense fallback={<LibraryStill />}>
        <Library />
      </Suspense>
    </>
  );
}
