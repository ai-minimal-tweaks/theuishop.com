import type { Metadata } from "next";
import { AboutPage } from "@/components/about/AboutPage";

export const metadata: Metadata = {
  title: "About us",
  description: "The UI Shop is made by two childhood friends, Anshul and Aman, to help everyone build great websites and apps, whether or not they write code.",
};

export default function Page() {
  return <AboutPage />;
}
