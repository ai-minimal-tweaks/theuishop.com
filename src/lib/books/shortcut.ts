import { LIVE } from "./shortcut-live";
import type { Book } from "./types";

/** The colour each page is mostly made of, shown until its picture arrives. */
const PAPERS = [
  "ff8781 4ec164 f2e3ee 67e6ff 00bdff e7b5ed d1bde6 e2a8db f8f8f7 e3afe4 f2c4cd f4f3f2 eebeee f2ccd2 ebbbf0 d17f84 f1a6a5 b68680 e4c0ff ff5354",
  "fef8f8 ff504e f7f6f6 ff5457 ffae88 edf280 ff6f88 f4f4f3 ff757d ff555c ddae8a f4f4f3 ff757b 4ab67e cab0d7 3fac5f f7f7f6 44b776 cebb93 f6f4f3",
  "68c786 4cad58 f6f7f5 f5f5f4 d9b980 43454a 6c7279 3c4046 676a6f 25232f 7ddfa0 40b94b 45dcff ffff68 ff987f 78bc8d 4da664 fff85e 699de8 fbe544",
  "f7f7f5 f7f6f4 fff369 f4bbef f8c7f6 ffff74 76cf8d f6f5f4 fff25d 47ba7d ffcb9d 3f9d46 f6f5f5 f8f6f5 a888ce 97deff 57bc79 359750 99dbff 249a62",
  "faf883 53b362 69c583 31903b f5f4f3 f1a5ff ff86a7 d490c6 f3f3f1 f8f6f4 8faad1 b795ff d9ec84 c8b2ff ff8092 e5d454 e8d271 faef5d d9c0a1 f5f5f4",
  "e1a8df 444448 828691 2b313c ff858d ff858d 74e69f 2bddff 6a6f7b ffff77 fff54e 51bd76 d1a79a 53b15f f9f8f7 42ad61 f8f7f5 e7e7e0 bca48f f6f5f4",
  "68c587 924851 e2d7dc b09a86 8c8d9a e4bcbc beab9d f6f6f4 67c684 4eb063 f8f7f6 f2e550 f0e1e4 f6e258 f8f8f6 f6f6f6 fb9385 f6e45d f8f6f5 eee2dc",
  "f5f0eb f7f7f5 d8aa8d f6f6f4 fff36b 45e1ff 6d727d 0db2f5 f7f6f6 f7f7f5 7d787b e3d3c7 f8f6f6 2dceff 8688ac 222226 f7f7f5 20b5fb ede9eb f5f8f6",
  "ffa480 f8f7f7 76757d 202c42 4ddaff 222327 f8f6f5 fff469 5b606b 494851 ff8092 29282b 50e0ff 2cdbff",
].flatMap((row) => row.split(" "));

const at = (i: number) => `/books/shortcut/${String(i).padStart(3, "0")}.webp`;

/** Photographed from the printed book. */
export const SHORTCUT: Book = {
  slug: "how-to-build-with-ai",
  title: "How to build with AI",
  description: "Read Shortcut, a book by Figma about craft, creativity and design when anyone can build.",
  credit: "Shortcut, a publication by Figma’s Story Studio and Brand Studio. © 2026 Figma, Inc. Shared with permission.",
  wire: "#e58db6",
  ratio: 0.73,
  drafts: { src: "/books/shortcut/drafts.webp", across: 18, w: 114, h: 156 },
  words: "/books/shortcut/text.json",
  sections: [
    { page: 0, title: "How does AI amplify craft?", part: true },
    { page: 5, title: "What matters when anyone can build", peek: [6, 7, 10] },
    { page: 19, title: "“Cooking” with constraints" },
    { page: 33, title: "How to design agentic tools for work", peek: [34, 35, 38] },
    { page: 45, title: "By the numbers" },
    { page: 52, title: "Who gets to be creative?", part: true, peek: [54, 53, 58] },
    { page: 57, title: "You never stop cultivating taste" },
    { page: 69, title: "Principles in motion", peek: [70, 71, 75] },
    { page: 85, title: "Speaking the language of color", peek: [86, 87, 90] },
    { page: 101, title: "By the numbers" },
    { page: 106, title: "Where does design really start?", part: true, peek: [108, 107, 112] },
    { page: 111, title: "What the design-to-code loop unlocks" },
    { page: 131, title: "5 ideas shaping how product teams build" },
    { page: 145, title: "Future states" },
    { page: 169, title: "By the numbers" },
  ],
  pages: PAPERS.map((c, i) => ({ paper: `#${c}`, image: i === 105 ? undefined : at(i), plain: true, live: LIVE[i] })),
};
