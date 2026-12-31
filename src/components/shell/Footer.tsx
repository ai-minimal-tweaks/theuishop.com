import Link from "next/link";
import { CATEGORIES } from "@/lib/schema";
import { LogoMark } from "./Logo";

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
    <footer className="on-ink bg-ink">
      <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-16 md:px-8 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <p className="display max-w-sm text-4xl md:text-5xl">Take it for a spin. Then take it home.</p>
            <p className="mt-5 max-w-sm text-[15px] leading-7 text-muted">Animated components you can try, tune and carry off as real code.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {GROUPS.map((col) => (
              <div key={col.title} className={col.title === "Browse" ? "col-span-2 sm:col-span-1" : ""}>
                <p className="mb-4 text-[15px] font-bold text-fg">{col.title}</p>
                <ul className={col.title === "Browse" ? "grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-1" : "space-y-2.5"}>
                  {col.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className="text-[15px] text-muted transition-colors hover:text-lime">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <Link href="/" aria-label="The UI Shop home" className="group mt-16 flex items-center gap-[2vw] border-t border-line pt-10 md:mt-24">
          <LogoMark size={120} className="h-[13vw] max-h-[190px] w-[13vw] max-w-[190px] shrink-0" />
          <span className="display whitespace-nowrap text-[13.6vw] leading-none text-fg min-[1440px]:text-[196px]">The UI Shop</span>
        </Link>
      </div>
    </footer>
  );
}
