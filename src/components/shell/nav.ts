export const NAV = [
  { href: "/explore", label: "Gallery" },
  { href: "/docs", label: "Docs" },
  { href: "/about", label: "About" },
];

/** Pages the search can jump to. */
export const PAGES = [{ href: "/components", label: "All components" }, ...NAV, { href: "/bag", label: "Your bag" }, { href: "/profile", label: "Profile" }, { href: "/artefacts", label: "Artefacts" }, { href: "/artefacts/book/how-to-build-with-ai", label: "How to build with AI" }];

export const OPEN_COMMAND_EVENT = "shop:open-command";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT));
