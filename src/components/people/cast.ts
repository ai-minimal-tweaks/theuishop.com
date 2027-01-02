/** The people of the shop. All original, all drawn by the same hand: see Person.ts. */
export type Hair = "bob" | "curls" | "bun" | "crop" | "long" | "sweep" | "cap" | "waves";
export type Tone = "black" | "white";
export type Prop = "laptop" | "mug" | "book" | "bag" | "board" | "skateboard" | "pencil" | "megaphone";

export type Look = {
  name: string;
  hair: Hair;
  hairTone: Tone;
  top: Tone;
  /** Sleeves to the wrist, or short. */
  sleeves: "long" | "short";
  /** Something drawn on the top. */
  detail?: "stripes" | "checks" | "collar" | "buttons" | "pocket";
  bottom: "trousers" | "skirt";
  bottomTone: Tone;
  shoes: Tone;
  glasses?: boolean;
  beard?: boolean;
  /** The one spot of colour each of them gets, and what wears it. */
  colour: string;
  on: "scarf" | "socks" | "shoes" | "bag" | "cap" | "top";
  /** Children are smaller, with larger heads. */
  size?: number;
};

export const CAST = {
  mira: { name: "Mira", hair: "bob", hairTone: "black", top: "white", sleeves: "long", detail: "stripes", bottom: "trousers", bottomTone: "black", shoes: "white", colour: "#ff6b4a", on: "socks" },
  otis: { name: "Otis", hair: "curls", hairTone: "black", top: "white", sleeves: "short", detail: "pocket", bottom: "trousers", bottomTone: "black", shoes: "white", glasses: true, colour: "#0a5fe8", on: "scarf" },
  june: { name: "June", hair: "bun", hairTone: "white", top: "black", sleeves: "long", bottom: "skirt", bottomTone: "white", shoes: "black", colour: "#ffc531", on: "scarf" },
  ravi: { name: "Ravi", hair: "sweep", hairTone: "black", top: "white", sleeves: "long", detail: "collar", bottom: "trousers", bottomTone: "white", shoes: "black", beard: true, colour: "#0a5fe8", on: "socks" },
  noor: { name: "Noor", hair: "long", hairTone: "black", top: "white", sleeves: "long", detail: "buttons", bottom: "skirt", bottomTone: "black", shoes: "black", colour: "#ff6b4a", on: "bag" },
  theo: { name: "Theo", hair: "crop", hairTone: "white", top: "black", sleeves: "long", bottom: "trousers", bottomTone: "white", shoes: "black", colour: "#ffc531", on: "shoes" },
  ida: { name: "Ida", hair: "waves", hairTone: "white", top: "white", sleeves: "long", detail: "checks", bottom: "trousers", bottomTone: "black", shoes: "black", glasses: true, colour: "#0a5fe8", on: "shoes" },
  kit: { name: "Kit", hair: "cap", hairTone: "black", top: "white", sleeves: "short", bottom: "trousers", bottomTone: "black", shoes: "white", colour: "#ff6b4a", on: "cap", size: 0.72 },
} satisfies Record<string, Look>;
export type Who = keyof typeof CAST;
