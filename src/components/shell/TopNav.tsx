"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { Logo } from "./Logo";
import { actions, toast, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { CATEGORIES } from "@/lib/model";
import { LiveThumbnail } from "../library/ComponentCard";
import { cn } from "../ui";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { NAV, openCommandPalette } from "./nav";

export function Avatar({ size = 32 }: { size?: number }) {
  const profile = useStore((s) => s.profile);
  return (
    <span
      className="grid place-items-center rounded-full font-bold text-ink"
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
      <button aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-mist">
        <Avatar />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 z-50 w-60 rounded-2xl border border-line-strong bg-panel p-2"
          >
            <div className="border-b border-line px-3 pb-3 pt-1.5">
              <p className="truncate text-sm font-bold">{profile.name}</p>
              <p className="truncate text-xs text-subtle">@{profile.handle}</p>
            </div>
            <div className="pt-1.5">
              {[
                ["/profile", "Profile"],
                ["/bag#saved", "Saved"],
                ["/bag#recent", "Recently viewed"],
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
  const count = useStore((s) => s.bag.length);
  return (
    <Link href="/bag" aria-label={`Your bag, ${count} item${count === 1 ? "" : "s"}`} className="relative grid h-11 w-11 place-items-center rounded-full text-fg transition-colors hover:bg-mist">
      <motion.span key={count} initial={count ? { y: -7, rotate: -12 } : false} animate={{ y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 11 }}>
        <ShoppingBag size={21} strokeWidth={1.9} />
      </motion.span>
      {count > 0 && <span className="absolute right-1 top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-cobalt px-1 text-[10.5px] font-bold leading-none text-white">{count}</span>}
    </Link>
  );
}

function useCategories() {
  const all = useComponents();
  return useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = all.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        return { ...c, hero: items[0] };
      }).filter((c) => c.hero),
    [all],
  );
}

/** The Browse panel: every category, with a live look at whichever one you point to. */
function BrowsePanel({ onNavigate }: { onNavigate: () => void }) {
  const cats = useCategories();
  const [active, setActive] = useState("3d");
  const shown = cats.find((c) => c.id === active) ?? cats[0];
  return (
    <div className="grid grid-cols-[1fr_1.05fr] gap-3 p-3">
      <ul className="p-2">
        {cats.map((c) => (
          <li key={c.id}>
            <Link
              href={`/components?category=${c.id}`}
              onClick={onNavigate}
              onMouseEnter={() => setActive(c.id)}
              onFocus={() => setActive(c.id)}
              className={cn("block rounded-xl px-3.5 py-2.5 text-[17px] font-medium tracking-[-0.03em] transition-colors", active === c.id ? "bg-mist text-fg" : "text-muted")}
            >
              {c.label}
            </Link>
          </li>
        ))}
        <li className="mt-1 border-t border-line pt-1">
          <Link href="/components" onClick={onNavigate} className="block rounded-xl px-3.5 py-2.5 text-[17px] font-medium tracking-[-0.03em] text-accent transition-colors hover:bg-mist">
            See all components
          </Link>
        </li>
      </ul>
      {shown?.hero && (
        <Link href={`/components/${shown.hero.id}`} onClick={onNavigate} className="flex flex-col overflow-hidden rounded-2xl bg-mist">
          <LiveThumbnail key={shown.hero.id} def={shown.hero} active className="min-h-0 flex-1" />
          <span className="flex items-baseline justify-between gap-4 px-4 py-3 text-[15px]">
            <span className="font-bold">{shown.hero.name}</span>
            <span className="text-muted">{shown.label}</span>
          </span>
        </Link>
      )}
    </div>
  );
}

function MobileMenu({ onClose, isActive }: { onClose: () => void; isActive: (href: string) => boolean }) {
  const panel = useRef<HTMLElement>(null);
  useFocusTrap(panel);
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
      ref={panel}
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
      <div className="grid grid-cols-2 gap-2 px-4 pt-2">
        {cats.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.03 }}>
            <Link href={`/components?category=${c.id}`} onClick={onClose} className="flex h-[76px] flex-col justify-end rounded-2xl bg-mist p-3.5">
              <span className="text-[16px] font-medium leading-[1.1] tracking-[-0.03em]">{c.label}</span>
            </Link>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex flex-col px-4 pb-10">
        {[{ href: "/components", label: "All components" }, ...NAV, { href: "/bag", label: "Your bag" }, { href: "/profile", label: "Profile" }].map((n) => (
          <Link key={n.href} href={n.href} onClick={onClose} aria-current={isActive(n.href) ? "page" : undefined} className={cn("border-b border-line py-3.5 text-2xl font-bold tracking-[-0.04em]", isActive(n.href) && "text-accent")}>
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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 6);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const link = "rounded-full px-3.5 py-2 text-[16px] font-medium tracking-[-0.02em] transition-colors";

  return (
    <header ref={header} className="sticky top-0 z-40 w-full bg-paper">
      <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 top-full h-px bg-line transition-opacity duration-200", scrolled ? "opacity-100" : "opacity-0")} />
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-5 px-4 md:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr]">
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
            className={cn(link, browse || isActive("/components") ? "text-fg" : "text-muted hover:text-fg")}
          >
            Components
          </button>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn(link, isActive(n.href) && !browse ? "text-fg" : "text-muted hover:text-fg")}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          {/* The search grows out of this button: see CommandPalette. */}
          <button data-search-trigger onClick={openCommandPalette} aria-label="Search" className="mr-1 flex h-11 w-11 items-center justify-center gap-2.5 rounded-full text-[15px] font-medium text-muted transition-colors hover:text-fg lg:h-10 lg:w-[210px] lg:justify-start lg:bg-mist lg:pl-4">
            <Search size={19} className="shrink-0 text-fg" />
            <span className="hidden lg:inline">Search components</span>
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
            className="absolute left-1/2 top-[60px] hidden w-[760px] -translate-x-1/2 rounded-3xl border border-line-strong bg-paper lg:block"
          >
            <BrowsePanel onNavigate={() => setBrowse(false)} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{mobile && <MobileMenu key="mobile" onClose={() => setMobile(false)} isActive={isActive} />}</AnimatePresence>
    </header>
  );
}
