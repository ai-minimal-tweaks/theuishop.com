"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { Logo } from "./Logo";
import { actions, toast, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { CATEGORIES } from "@/lib/schema";
import { LiveThumbnail } from "../library/ComponentCard";
import { cn } from "../ui";
import { NAV, openCommandPalette, TONE_CLASS, toneOf } from "./nav";

export function Avatar({ size = 32 }: { size?: number }) {
  const profile = useStore((s) => s.profile);
  return (
    <span
      className="grid place-items-center rounded-full border-[1.5px] border-ink font-bold text-ink"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${profile.hue} 90% 82%)` }}
      aria-hidden
    >
      {profile.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const profile = useStore((s) => s.profile);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-mist hover:text-fg";
  return (
    <div className="relative" ref={ref}>
      <button aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid h-11 w-11 place-items-center rounded-full transition-transform hover:-rotate-6">
        <Avatar />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 z-50 w-60 rounded-2xl border-[1.5px] border-ink bg-panel p-2 shadow-[0_6px_0_-0.5px_var(--mist),0_6px_0_1px_var(--ink)]"
          >
            <div className="border-b border-line px-3 pb-3 pt-1.5">
              <p className="truncate text-sm font-bold">{profile.name}</p>
              <p className="truncate text-xs text-subtle">@{profile.handle}</p>
            </div>
            <div className="pt-1.5">
              {[
                ["/profile", "Profile"],
                ["/saved#recent", "Recently viewed"],
                ["/profile#settings", "Settings"],
              ].map(([href, label]) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className={item}>
                  {label}
                </Link>
              ))}
              <button
                onClick={() => {
                  actions.clearRecent();
                  toast("Recently viewed cleared");
                  setOpen(false);
                }}
                className={item}
              >
                Clear history
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Bag link. The bag hops each time something lands in it. */
function Bag() {
  const count = useStore((s) => s.saved.length);
  return (
    <Link href="/saved" aria-label={`Your bag, ${count} item${count === 1 ? "" : "s"}`} className="relative grid h-11 w-11 place-items-center rounded-full text-fg transition-colors hover:bg-mist">
      <motion.span key={count} initial={count ? { y: -7, rotate: -12 } : false} animate={{ y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 11 }}>
        <ShoppingBag size={21} strokeWidth={1.9} />
      </motion.span>
      {count > 0 && <span className="absolute right-1 top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full border-[1.5px] border-ink bg-lime px-1 text-[10.5px] font-bold leading-none text-ink">{count}</span>}
    </Link>
  );
}

function useCategories() {
  const all = useComponents();
  return useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = all.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        return { ...c, count: items.length, hero: items[0] };
      }).filter((c) => c.count),
    [all],
  );
}

/** The Browse panel: every category, with a live look at whichever one you point to. */
function BrowsePanel({ onNavigate }: { onNavigate: () => void }) {
  const cats = useCategories();
  const [active, setActive] = useState("3d");
  const shown = cats.find((c) => c.id === active) ?? cats[0];
  const total = cats.reduce((n, c) => n + c.count, 0);
  return (
    <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[1.35fr_1fr] gap-4 px-6 pb-7 pt-3">
      <div className="grid grid-cols-4 grid-rows-[1fr_1fr_auto] gap-3">
        {cats.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025, type: "spring", stiffness: 320, damping: 24 }}>
            <Link
              href={`/components?category=${c.id}`}
              onClick={onNavigate}
              onMouseEnter={() => setActive(c.id)}
              onFocus={() => setActive(c.id)}
              className={cn(
                "flex h-full min-h-[132px] flex-col justify-between rounded-[18px] border-[1.5px] p-4 transition-[transform,border-color] duration-200",
                TONE_CLASS[toneOf(c.id)],
                active === c.id ? "-translate-y-1 border-ink" : "border-transparent",
              )}
            >
              <span className="text-[34px] font-bold leading-none tracking-[-0.05em]">{c.count}</span>
              <span className="text-[15px] font-bold leading-tight tracking-[-0.02em]">{c.label}</span>
            </Link>
          </motion.div>
        ))}
        <Link href="/components" onClick={onNavigate} className="col-span-4 flex items-center justify-between rounded-[18px] border border-line-strong bg-panel px-5 py-4 text-[15px] font-bold transition-colors hover:border-ink hover:bg-mist">
          See all {total} components
          <span className="font-normal text-muted">Everything in one long aisle</span>
        </Link>
      </div>
      {shown?.hero && (
        <Link href={`/components/${shown.hero.id}`} onClick={onNavigate} className="flex flex-col overflow-hidden rounded-[18px] border border-line-strong bg-panel transition-colors hover:border-ink">
          <LiveThumbnail key={shown.hero.id} def={shown.hero} active className="min-h-0 flex-1" />
          <span className="flex items-baseline justify-between gap-4 px-5 py-4">
            <span className="text-[15px] font-bold">{shown.hero.name}</span>
            <span className="text-sm text-muted">{shown.label}</span>
          </span>
        </Link>
      )}
    </div>
  );
}

function MobileMenu({ onClose, isActive }: { onClose: () => void; isActive: (href: string) => boolean }) {
  const cats = useCategories();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <motion.nav
      aria-label="Mobile"
      initial={{ y: "-100%" }}
      animate={{ y: 0 }}
      exit={{ y: "-100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 34 }}
      className="fixed inset-0 z-50 flex h-dvh flex-col overflow-y-auto overscroll-contain bg-paper lg:hidden"
    >
      <div className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between bg-paper px-4">
        <Logo />
        <button autoFocus aria-label="Close menu" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full hover:bg-mist">
          <X size={22} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-2">
        {cats.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.03 }}>
            <Link href={`/components?category=${c.id}`} onClick={onClose} className={cn("flex h-[104px] flex-col justify-between rounded-2xl p-3.5", TONE_CLASS[toneOf(c.id)])}>
              <span className="text-2xl font-bold leading-none tracking-[-0.05em]">{c.count}</span>
              <span className="text-[14px] font-bold leading-tight">{c.label}</span>
            </Link>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex flex-col px-4 pb-10">
        {[{ href: "/components", label: "All components" }, ...NAV, { href: "/saved", label: "Your bag" }, { href: "/profile", label: "Profile" }].map((n) => (
          <Link key={n.href} href={n.href} onClick={onClose} aria-current={isActive(n.href) ? "page" : undefined} className={cn("border-b border-line py-3.5 text-2xl font-bold tracking-[-0.035em]", isActive(n.href) && "text-accent")}>
            {n.label}
          </Link>
        ))}
      </div>
    </motion.nav>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  const [browse, setBrowse] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const header = useRef<HTMLElement>(null);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobile(false);
    setBrowse(false);
  }

  useEffect(() => {
    if (!browse) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBrowse(false);
    const onDown = (e: PointerEvent) => !header.current?.contains(e.target as Node) && setBrowse(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [browse]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // Opening waits a moment so passing over the button does not flash the panel.
  const hover = (open: boolean) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setBrowse(open), open ? 90 : 220);
  };
  const link = "relative rounded-full px-3.5 py-2 text-[15px] font-semibold transition-colors";

  return (
    <header ref={header} className="sticky top-0 z-40 w-full border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-5 px-4 md:px-6">
        <Logo />
        <nav className="hidden items-center lg:flex" aria-label="Main">
          <button
            aria-expanded={browse}
            aria-controls="browse-panel"
            onPointerEnter={hover(true)}
            onPointerLeave={hover(false)}
            onClick={(e) => {
              // Hovering has already opened it for a mouse, so only keyboard and touch presses toggle.
              clearTimeout(closeTimer.current);
              setBrowse((b) => (e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType !== "mouse" ? !b : true));
            }}
            className={cn(link, browse || isActive("/components") ? "bg-ink text-paper" : "text-muted hover:text-fg")}
          >
            Browse
          </button>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn(link, isActive(n.href) && !browse ? "bg-ink text-paper" : "text-muted hover:text-fg")}>
              {n.label}
            </Link>
          ))}
          <button onClick={openCommandPalette} aria-label="Search (press slash)" title="Search ( / )" className="ml-1 grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-mist hover:text-fg">
            <Search size={19} />
          </button>
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          <button onClick={openCommandPalette} aria-label="Search" className="grid h-11 w-11 place-items-center rounded-full hover:bg-mist lg:hidden">
            <Search size={20} />
          </button>
          <div className="hidden sm:block">
            <ProfileMenu />
          </div>
          <Bag />
          <button aria-label="Open menu" aria-expanded={mobile} onClick={() => setMobile(true)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-mist lg:hidden">
            <Menu size={22} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {browse && (
          <motion.div
            id="browse-panel"
            key="browse"
            onPointerEnter={hover(true)}
            onPointerLeave={hover(false)}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-0 top-full hidden border-b border-ink bg-paper shadow-[0_40px_60px_-40px_rgba(22,23,27,.45)] lg:block"
          >
            <BrowsePanel onNavigate={() => setBrowse(false)} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{mobile && <MobileMenu key="mobile" onClose={() => setMobile(false)} isActive={isActive} />}</AnimatePresence>
    </header>
  );
}
