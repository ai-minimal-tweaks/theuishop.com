import type { Metadata } from "next";
import { SavedPage } from "@/components/library/SavedPage";

export const metadata: Metadata = { title: "Saved & recent" };

export default function Page() {
  return (
    <>
      <SavedPage />
    </>
  );
}
