import type { Metadata } from "next";
import { BagPage } from "@/components/library/BagPage";

export const metadata: Metadata = { title: "Your bag" };

export default function Page() {
  return (
    <>
      <BagPage />
    </>
  );
}
