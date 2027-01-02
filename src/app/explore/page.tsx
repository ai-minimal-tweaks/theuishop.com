import type { Metadata } from "next";
import { ExplorePage } from "@/components/library/ExplorePage";

export const metadata: Metadata = { title: "Gallery", description: "See our picks, the newest animated components and every category, with live previews." };

export default function Page() {
  return (
    <>
      <ExplorePage />
    </>
  );
}
