export const NAV = [
  { href: "/explore", label: "Gallery" },
  { href: "/create", label: "Create" },
  { href: "/docs", label: "Docs" },
];

/** Pages the search palette can jump to. */
export const PAGES = [{ href: "/components", label: "All components" }, ...NAV, { href: "/saved", label: "Your bag" }, { href: "/profile", label: "Profile" }];

export const OPEN_COMMAND_EVENT = "shop:open-command";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT));
