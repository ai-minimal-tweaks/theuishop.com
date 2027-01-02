import type { Metadata } from "next";
import { ProfilePage } from "@/components/library/ProfilePage";

export const metadata: Metadata = { title: "Profile", description: "Change your name and avatar, and back up or reset the data stored in this browser." };

export default function Page() {
  return (
    <>
      <ProfilePage />
    </>
  );
}
