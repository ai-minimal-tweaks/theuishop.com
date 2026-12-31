import Link from "next/link";
import { LogoMark } from "@/components/shell/Logo";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <LogoMark size={110} />
      <h1 className="display mt-10 text-6xl">Sold out, or never stocked</h1>
      <p className="mt-5 text-[17px] text-muted">There is no page at this address.</p>
      <Link href="/" className="slab mt-8 px-7 py-3 text-[16px]">
        Back to the shop
      </Link>
    </div>
  );
}
