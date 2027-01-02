/**
 * The last picture of the hero's ribbon is also the first card of the next
 * section. The ribbon says where it is; the deck below takes it from there.
 */
export type Hand = { /** Its centre in the window, its size in pixels, and its turn in degrees. */ x: number; y: number; w: number; h: number; r: number };

export const LAST = "holo-card";
export const baton: { spot: (() => Hand | null) | null; /** The deck is showing it, so the ribbon should not. */ taken: boolean } = { spot: null, taken: false };
