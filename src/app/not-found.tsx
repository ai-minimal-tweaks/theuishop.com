import type { Metadata } from "next";
import { LostPage } from "@/components/lost/LostPage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <LostPage />;
}
