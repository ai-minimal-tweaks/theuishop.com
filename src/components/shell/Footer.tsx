import Link from "next/link";
import { CATEGORIES } from "@/lib/model";
import { Troupe } from "../people/Troupe";

const GROUPS: { title: string; links: [string, string][] }[] = [
  { title: "Browse", links: CATEGORIES.map((c) => [`/components?category=${c.id}`, c.label]) },
  {
    title: "Shop",
    links: [
      ["/components", "All components"],
      ["/explore", "Gallery"],
      ["/create", "Create"],
      ["/saved", "Your bag"],
    ],
  },
  {
    title: "Help",
    links: [
      ["/docs", "Documentation"],
      ["/docs#react", "Use in React"],
      ["/docs#export", "Export formats"],
      ["/docs#schema", "Component schema"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-paper">
      <div className="mx-auto w-full max-w-[1440px] px-5 pb-8 pt-[170px] md:px-8 md:pt-[200px]">
        <div className="relative grid gap-12 border-t border-line pt-12 lg:grid-cols-[1.2fr_2fr]">
          <Troupe
            className="top-0"
            height={124}
            cast={[
              { who: "noor", at: 0.3, does: ["stand", "look"], cross: true },
              { who: "theo", at: 0.72, does: ["stand", "wave", "think"], stroll: [0.55, 0.95], face: -1 },
            ]}
          />
          <div>
            <p className="max-w-xs text-[24px] font-bold leading-[1.1] tracking-[-0.045em]">Take it for a spin. Then take it home.</p>
            <p className="mt-3 max-w-xs text-[16px] leading-6 text-muted">Animated components you can try, tune and carry off as real code.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {GROUPS.map((col) => (
              <div key={col.title} className={col.title === "Browse" ? "col-span-2 sm:col-span-1" : ""}>
                <p className="mb-2 text-[16px] font-bold">{col.title}</p>
                <ul className={col.title === "Browse" ? "grid grid-cols-2 gap-x-6 sm:grid-cols-1" : ""}>
                  {col.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className="block py-[6px] text-[16px] text-muted transition-colors hover:text-accent">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <Link href="/" aria-label="The UI Shop home" className="group mt-14 block overflow-hidden md:mt-20">
          <span data-pick="The UI Shop" className="wordmark display block whitespace-nowrap text-center text-[16.8vw] leading-[1.06] text-fg min-[1440px]:text-[250px]">The UI Shop</span>
        </Link>
      </div>
    </footer>
  );
}
