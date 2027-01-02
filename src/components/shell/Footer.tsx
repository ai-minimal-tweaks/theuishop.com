import Link from "next/link";
import { Troupe } from "../people/Troupe";
import { Sign } from "./Sign";

const GROUPS: { title: string; links: [string, string][] }[] = [
  {
    title: "Browse",
    links: [
      ["/components?category=text", "Text and typography"],
      ["/components?category=3d", "3D and advanced"],
      ["/components?category=navigation", "Navigation"],
      ["/components", "Browse more"],
    ],
  },
  {
    title: "Shop",
    links: [
      ["/components", "All components"],
      ["/bag", "Your bag"],
      ["/about", "About us"],
    ],
  },
  {
    title: "Help",
    links: [
      ["/docs#getting-started", "Documentation"],
      ["/docs#react", "Use in React"],
      ["/docs#export", "Export formats"],
      ["/docs#schema", "Component schema"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-paper pt-[170px] md:pt-[200px]">
      <div className="relative mx-auto w-full max-w-[1440px]">
        <Troupe
          className="top-0"
          height={124}
          cast={[
            { who: "noor", at: 0.3, does: ["stand", "look"], cross: true },
            { who: "theo", at: 0.72, does: ["stand", "wave", "think"], stroll: [0.55, 0.95], face: -1 },
          ]}
        />
        <div className="mx-5 grid grid-cols-2 gap-x-6 gap-y-9 border-t border-line py-10 md:mx-8 md:grid-cols-3">
          {GROUPS.map((col, i) => (
            <nav key={col.title} aria-label={col.title} className={i === 0 ? "col-span-2 md:col-span-1" : undefined}>
              <p className="mb-1.5 text-[17px] font-bold tracking-[-0.03em]">{col.title}</p>
              <ul className={i === 0 ? "grid grid-cols-2 gap-x-6 md:grid-cols-1" : undefined}>
                {col.links.map(([href, label]) => (
                  <li key={label}>
                    <Link href={href} className="block w-fit py-[7px] text-[16px] text-muted transition-colors hover:text-accent">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <Sign />
    </footer>
  );
}
