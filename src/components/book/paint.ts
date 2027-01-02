/** Prints one page of a book onto a canvas. Everything is laid out on a sheet 900 wide and 1200 tall. */
import type { Art, Block, Book } from "@/lib/books";
import { CAST, type Look } from "../people/cast";
import { Person } from "../people/Person";
import { act } from "../people/rig";

export const SHEET = { w: 900, h: 1200 };
/** Holes along the bound edge: how many, and how far in. */
export const HOLES = { count: 30, inset: 30, r: 8 };

const MARKS = {
  cursor: "M13 8 54 27 35 34 27 54Z",
  star: "m32 6 8 17 18 2.500-13 12.500 3.500 18L32 47l-16.500 9L19 38 6 25.500 24 23Z",
  heart: "M32 54C16 42 7 33 7 22a13 13 0 0 1 25-6 13 13 0 0 1 25 6c0 11-9 20-25 32Z",
  tag: "M30 7h23a4 4 0 0 1 4 4v23L34 57a4 4 0 0 1-6 0L7 36a4 4 0 0 1 0-6Z",
};

export const load = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img, () => null);
};
const pictures = new Map<string, Promise<HTMLImageElement | null>>();
function picture(src: string) {
  let p = pictures.get(src);
  if (!p) {
    pictures.set(src, (p = load(src)));
  }
  return p;
}

/** One of the shop's people, as a picture. */
function portrait(a: Extract<Art, { kind: "person" }>) {
  const look = CAST[a.who] as Look, p = new Person(look);
  p.hold(a.with ?? null);
  Object.assign(p.pose, act(a.does, 0.8));
  p.draw(0);
  p.root.querySelectorAll(".bones").forEach((b) => b.remove());
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("viewBox", "-160 -270 320 360");
  svg.setAttribute("width", "960");
  svg.setAttribute("height", "1080");
  svg.append(p.root);
  return picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);
}

let family = "";
const face = (weight: number, size: number, mono = false) => `${weight} ${size}px ${mono ? 'ui-monospace, "SF Mono", Menlo, monospace' : (family ||= getComputedStyle(document.body).fontFamily)}`;

type Style = { weight: number; size: number; line: number; track: number; mono?: boolean };
const TYPE: Record<"title" | "lead" | "p" | "head" | "small" | "prompt", Style> = {
  title: { weight: 700, size: 106, line: 0.97, track: -0.052 },
  lead: { weight: 700, size: 52, line: 1.12, track: -0.04 },
  head: { weight: 700, size: 46, line: 1.12, track: -0.04 },
  p: { weight: 400, size: 36, line: 1.4, track: -0.018 },
  small: { weight: 500, size: 29, line: 1.35, track: -0.02 },
  prompt: { weight: 400, size: 31, line: 1.48, track: -0.01, mono: true },
};

export async function paintPage(book: Book, index: number, canvas: HTMLCanvasElement, width: number) {
  const page = book.pages[index], c = canvas.getContext("2d")!, right = index % 2 === 0, ink = page.ink ?? "#16171b";
  // Gather the pictures first, so that the page is printed in one go.
  const art = await Promise.all((page.art ?? []).map((a) => (a.kind === "person" ? portrait(a) : a.kind === "poster" ? picture(`/posters/${a.id}.webp`) : null)));
  // Photographed pages are large and many, so they are not kept: the browser has its own cache.
  const scan = page.image ? await load(page.image) : null;
  const tall = book.ratio ? SHEET.w / book.ratio : SHEET.h;
  canvas.width = scan?.width ?? width;
  canvas.height = Math.round((canvas.width * tall) / SHEET.w);
  const k = canvas.width / SHEET.w;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = page.paper;
  c.fillRect(0, 0, SHEET.w, tall);
  c.imageSmoothingQuality = "high";

  const set = (s: Style) => {
    c.font = face(s.weight, s.size, s.mono);
    if ("letterSpacing" in c) c.letterSpacing = `${(s.track * s.size).toFixed(2)}px`;
  };
  const wrap = (text: string, s: Style, wide: number) => {
    set(s);
    return text.split("\n").flatMap((para) => {
      const lines: string[] = [];
      let line = "";
      for (const w of para.split(" ")) {
        const next = line ? `${line} ${w}` : w;
        if (line && c.measureText(next).width > wide) {
          lines.push(line);
          line = w;
        } else line = next;
      }
      return [...lines, line];
    });
  };

  if (scan) {
    c.drawImage(scan, 0, 0, SHEET.w, tall);
  } else if (!book.words) {
    (page.art ?? []).forEach((a, i) => drawArt(c, a, art[i], ink, set));

    const x = right ? 104 : 72, wide = SHEET.w - 104 - 72;
    /** Lays the blocks out from the top, or works out how tall they are. */
    const flow = (blocks: Block[], top: number, print: boolean) => {
      let y = top;
      const say = (text: string, s: Style, left: number, room: number, colour = ink) => {
        for (const l of wrap(text, s, room)) {
          y += s.size * s.line;
          if (print && l) {
            set(s);
            c.fillStyle = colour;
            c.fillText(l, left, y - s.size * (s.line - 0.78));
          }
        }
      };
      for (const b of blocks) {
        if ("title" in b) say(b.title, TYPE.title, x, wide);
        else if ("lead" in b) {
          say(b.lead, TYPE.lead, x, wide);
          y += 22;
        }
        else if ("head" in b) {
          say(b.head, TYPE.head, x, wide);
          y += 20;
        }
        else if ("p" in b) {
          say(b.p, TYPE.p, x, wide);
          y += 22;
        }
        else if ("small" in b) say(b.small, TYPE.small, x, wide);
        else if ("gap" in b) y += b.gap;
        else if ("list" in b)
          b.list.forEach((t, i) => {
            const at = y;
            say(t, TYPE.p, x + 62, wide - 62);
            if (print) {
              if (b.numbered) {
                set({ ...TYPE.p, weight: 700 });
                c.fillStyle = "#0a5fe8";
                c.fillText(String(i + 1), x, at + TYPE.p.size * 0.78);
              } else {
                c.strokeStyle = "#0a5fe8";
                c.lineWidth = 5;
                c.beginPath();
                c.roundRect(x + 3, at + 3, 32, 32, 9);
                c.stroke();
              }
            }
            y += 24;
          });
        else if ("rows" in b)
          b.rows.forEach(([l, r]) => {
            const s = { ...TYPE.p, size: 37 };
            if (print) {
              c.fillStyle = ink;
              c.globalAlpha = 0.18;
              c.fillRect(x, y, wide, 2);
              c.globalAlpha = 1;
              set({ ...s, weight: 700 });
              c.fillText(l, x, y + 58);
              set(s);
              c.textAlign = "right";
              c.fillText(r, x + wide, y + 58);
              c.textAlign = "left";
            }
            y += 92;
          });
        else if ("prompt" in b) {
          const pad = 38, head = b.label ? 52 : 0, lines = wrap(b.prompt, TYPE.prompt, wide - pad * 2), tall = pad * 2 + head + lines.length * TYPE.prompt.size * TYPE.prompt.line;
          if (print) {
            c.fillStyle = "#e9edf6";
            c.beginPath();
            c.roundRect(x, y, wide, tall, 26);
            c.fill();
            if (b.label) {
              set(TYPE.small);
              c.fillStyle = "#0a5fe8";
              c.fillText(b.label, x + pad, y + pad + 24);
            }
            lines.forEach((l, i) => {
              set(TYPE.prompt);
              c.fillStyle = "#16171b";
              c.fillText(l, x + pad, y + pad + head + (i + 0.72) * TYPE.prompt.size * TYPE.prompt.line);
            });
          }
          y += tall + 26;
        }
      }
      return y - top;
    };
    const all = page.blocks ?? [], cut = all.findIndex((b) => "foot" in b), upper = cut < 0 ? all : all.slice(0, cut), lower = cut < 0 ? [] : all.slice(cut + 1);
    flow(upper, 84, true);
    if (lower.length) flow(lower, SHEET.h - (page.plain ? 66 : 120) - flow(lower, 0, false), true);
    if (!page.plain) {
      set({ ...TYPE.small, size: 25 });
      c.fillStyle = ink;
      c.globalAlpha = 0.6;
      const running = book.sections.filter((s) => s.page <= index).at(-1)?.title ?? "";
      c.textAlign = right ? "right" : "left";
      c.fillText(String(index), right ? SHEET.w - 72 : 72, SHEET.h - 54);
      c.textAlign = right ? "left" : "right";
      c.fillText(running, right ? 104 : SHEET.w - 104, SHEET.h - 54);
      c.textAlign = "left";
      c.globalAlpha = 1;
    }
  }

  bindingEdge(c, right, tall);
}

/** One page out of the sheet of small ones. */
export function paintDraft(book: Book, index: number, all: HTMLImageElement, canvas: HTMLCanvasElement) {
  const d = book.drafts!, c = canvas.getContext("2d")!;
  canvas.width = d.w;
  canvas.height = d.h;
  c.drawImage(all, (index % d.across) * d.w, Math.floor(index / d.across) * d.h, d.w, d.h, 0, 0, d.w, d.h);
  c.scale(d.w / SHEET.w, d.w / SHEET.w);
  bindingEdge(c, index % 2 === 0, (SHEET.w * d.h) / d.w);
}

function bindingEdge(c: CanvasRenderingContext2D, right: boolean, tall: number) {
  // The punched edge, and the soft shade of a page that curves into its binding.
  const edge = right ? 0 : SHEET.w, g = c.createLinearGradient(edge, 0, right ? 90 : SHEET.w - 90, 0);
  g.addColorStop(0, "rgb(20 16 8 / 0.16)");
  g.addColorStop(1, "rgb(20 16 8 / 0)");
  c.fillStyle = g;
  c.fillRect(0, 0, SHEET.w, tall);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < HOLES.count; i++) {
    c.beginPath();
    c.roundRect((right ? HOLES.inset : SHEET.w - HOLES.inset) - HOLES.r, ((i + 0.5) * tall) / HOLES.count - HOLES.r, HOLES.r * 2, HOLES.r * 2, 5);
    c.fill();
  }
  c.globalCompositeOperation = "source-over";
}

function drawArt(c: CanvasRenderingContext2D, a: Art, img: HTMLImageElement | null, ink: string, set: (s: Style) => void) {
  c.save();
  const turned = (x: number, y: number, deg = 0) => {
    c.translate(x, y);
    c.rotate((deg * Math.PI) / 180);
  };
  if (a.kind === "person" && img) {
    // The drawing stands at y = 0 in a box that runs from -270 to 90.
    const z = a.h / 226;
    c.translate(a.x, a.y);
    if (a.flip) c.scale(-1, 1);
    c.drawImage(img, -160 * z, -270 * z, 320 * z, 360 * z);
  } else if (a.kind === "poster") {
    turned(a.x + a.w / 2, a.y + a.h / 2, a.turn);
    c.beginPath();
    c.roundRect(-a.w / 2, -a.h / 2, a.w, a.h, a.r ?? 0);
    c.clip();
    if (img) {
      const z = Math.max(a.w / img.width, a.h / img.height);
      c.drawImage(img, (-img.width * z) / 2, (-img.height * z) / 2, img.width * z, img.height * z);
    }
  } else if (a.kind === "block") {
    turned(a.x + a.w / 2, a.y + a.h / 2, a.turn);
    c.fillStyle = a.colour;
    c.beginPath();
    c.roundRect(-a.w / 2, -a.h / 2, a.w, a.h, a.r ?? 0);
    c.fill();
  } else if (a.kind === "ring") {
    c.strokeStyle = a.colour;
    c.lineWidth = a.line;
    c.beginPath();
    c.arc(a.x, a.y, a.r, 0, 7);
    c.stroke();
  } else if (a.kind === "mark") {
    turned(a.x, a.y, a.turn);
    c.scale(a.size / 64, a.size / 64);
    c.translate(-32, -32);
    const p = new Path2D(MARKS[a.what]);
    c.fillStyle = a.colour;
    c.fill(p);
    c.strokeStyle = "#16171b";
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.stroke(p);
    if (a.what === "tag") {
      c.beginPath();
      c.arc(45, 19, 4, 0, 7);
      c.fillStyle = "#fff";
      c.fill();
      c.stroke();
    }
  } else if (a.kind === "line") {
    c.strokeStyle = a.colour ?? "#16171b";
    c.lineWidth = a.line;
    c.lineCap = "round";
    c.beginPath();
    a.points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  } else if (a.kind === "word") {
    turned(a.x, a.y, a.turn);
    set({ weight: 700, size: a.size, line: 1, track: -0.058 });
    c.fillStyle = a.colour ?? ink;
    c.fillText(a.text, 0, 0);
  }
  c.restore();
}
