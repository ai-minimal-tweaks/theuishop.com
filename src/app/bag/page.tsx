import type { Metadata } from "next";
import { BagPage } from "@/components/library/BagPage";

export const metadata: Metadata = { title: "Your bag", description: "Download the components you have added and find the ones you have saved." };

export default function Page() {
  return (
    <>
      <BagPage />
    </>
  );
}
