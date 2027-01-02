import type { Metadata } from "next";
import { Suspense } from "react";
import { Library, LibraryStill } from "@/components/library/Library";

export const metadata: Metadata = { title: "Components", description: "Browse animated text, backgrounds, cards, navigation, buttons, layouts, forms and 3D components. Preview each one and copy the code." };

export default function ComponentsPage() {
  return (
    <>
      <Suspense fallback={<LibraryStill />}>
        <Library />
      </Suspense>
    </>
  );
}
