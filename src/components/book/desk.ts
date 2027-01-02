/**
 * The desk the book lies on: a walnut top, a laptop, a mug of coffee, pens and
 * a notebook, seen from above. Everything is built from simple solids. Where
 * things touch, a soft dark patch stands in for the light that cannot get in.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { load } from "./paint";

/** Height of the desk top; the lowest sheet of the book is at 0. */
export const TOP = -0.07;

export type Desk = { /** The light of the room, for things that shine. */ room: THREE.Texture; arrange: (wide: boolean) => void; dispose: () => void };

/** A dark patch with soft edges, as wide as the thing that casts it. */
function shade(w: number, h: number, soft: number, round: number, strength: number) {
  const c = document.createElement("canvas"), k = 64 / Math.max(w, h), pad = soft * k;
  c.width = Math.ceil(w * k + pad * 2);
  c.height = Math.ceil(h * k + pad * 2);
  const x = c.getContext("2d")!;
  // Drawn off the canvas, so that only its blurred shadow lands on it.
  x.shadowColor = "#000";
  x.shadowBlur = pad * 0.95;
  x.shadowOffsetX = 1000;
  x.fillStyle = "#000";
  x.beginPath();
  x.roundRect(pad - 1000, pad, w * k, h * k, round * k);
  x.fill();
  const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(w + soft * 2, h + soft * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: strength, depthWrite: false, toneMapped: false }));
  m.renderOrder = 1;
  return m;
}

export function makeDesk(body: THREE.Group, scene: THREE.Scene, gl: THREE.WebGLRenderer, redraw: () => void): Desk {
  const press = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(), env = press.fromScene(room, 0.05);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.2;
  press.dispose();
  const made: { dispose: () => void }[] = [env];
  const own = <T extends { dispose: () => void }>(x: T) => (made.push(x), x);
  const solid = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(own(geo), own(mat));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const std = (color: string, roughness: number, metalness = 0, more: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, envMap: env.texture, envMapIntensity: roughness < 0.3 ? 0.9 : metalness > 0.5 ? 0.5 : 0.22, ...more });
  const box = (w: number, h: number, d: number, r: number, mat: THREE.Material, x = 0, y = 0) => solid(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, d / 2);
  const thing = (...parts: THREE.Object3D[]) => {
    const g = new THREE.Group();
    if (parts.length) g.add(...parts);
    g.position.z = TOP;
    body.add(g);
    return g;
  };
  /** Shades lie just above the wood, each a hair higher than the last. */
  let lift = 0.002;
  const under = (w: number, h: number, soft: number, round: number, strength: number) => {
    const s = shade(w, h, soft, round, strength);
    s.position.z = lift += 0.0006;
    made.push(s.geometry, s.material as THREE.Material, (s.material as THREE.MeshBasicMaterial).map!);
    return s;
  };

  /* ---- wood ---- */
  const wood = own(new THREE.MeshPhysicalMaterial({ color: "#4a3122", roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.42 }));
  const top = new THREE.Mesh(own(new THREE.PlaneGeometry(40.5, 27)), wood);
  top.position.z = TOP;
  top.receiveShadow = true;
  body.add(top);
  let gone = false;
  void load("/books/walnut.webp").then((img) => {
    if (!img || gone) return;
    const t = own(new THREE.Texture(img));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.repeat.set(3, 3);
    t.offset.set(0, 0);
    t.anisotropy = 8;
    t.needsUpdate = true;
    wood.map = t;
    wood.color.set("#c9b5a6");
    wood.needsUpdate = true;
    redraw();
  });

  /* ---- laptop ---- */
  const alu = std("#83878e", 0.4, 0.7, { envMapIntensity: 0.4 }), dark = std("#17181b", 0.5, 0.05), LW = 6.3, LH = 4.4, D = 0.2;
  const keys = new THREE.InstancedMesh(own(new RoundedBoxGeometry(1, 1, 0.07, 2, 0.02)), dark, 78), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let n = 0;
  for (let row = 0; row < 6; row++) {
    const plain = row === 5 ? [1, 1, 1, 1.25, 5.6, 1.25, 1, 0.95, 0.95, 0.95] : row === 0 ? Array(14).fill(1) : row === 1 ? [...Array(13).fill(1), 1.5] : row === 2 ? [1.5, ...Array(13).fill(1)] : row === 3 ? [1.8, ...Array(11).fill(1), 1.8] : [2.3, ...Array(10).fill(1), 2.3];
    const sum = plain.reduce((a, b) => a + b, 0), unit = (LW - 0.72 - plain.length * 0.045) / sum;
    let x = -LW / 2 + 0.36;
    for (const w of plain) {
      const kw = w * unit, kh = row ? 0.345 : 0.21;
      if (n < 78) keys.setMatrixAt(n++, m4.compose(new THREE.Vector3(x + kw / 2, LH / 2 - 0.42 - (row ? 0.28 + (row - 1) * 0.39 + 0.07 : 0), D + 0.006), q, new THREE.Vector3(kw, kh, 1)));
      x += kw + 0.045;
    }
  }
  keys.count = n;
  keys.receiveShadow = true;
  const well = box(LW - 0.58, 2.42, 0.02, 0.008, std("#85898f", 0.42, 0.72), 0, LH / 2 - 1.42);
  well.position.z = D - 0.004;
  const pad = box(2.35, 1.35, 0.016, 0.007, std("#8d9198", 0.3, 0.7, { envMapIntensity: 0.4 }), 0, -LH / 2 + 0.86);
  pad.position.z = D;
  const lid = box(LW, 0.16, 2.1, 0.06, alu, 0, LH / 2 + 0.16), glow = new THREE.Mesh(own(new THREE.PlaneGeometry(LW - 0.3, 0.05)), own(new THREE.MeshBasicMaterial({ color: "#dfe9ff" })));
  lid.rotation.x = -0.32;
  glow.position.set(0, LH / 2 + 0.06, D + 0.25);
  const laptop = thing(under(LW, LH, 0.5, 0.25, 0.62), box(LW, LH, D, 0.09, alu), well, keys, pad, lid, glow);

  /* ---- mug ---- */
  const china = std("#f4f1ea", 0.2, 0, { clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide }), R = 0.8, tall = 1.05;
  const wall = new THREE.LatheGeometry([[0, 0.02], [0.58, 0], [0.7, 0.05], [0.78, 0.3], [R, 0.9], [R, tall - 0.03], [R - 0.03, tall], [R - 0.07, tall - 0.03], [R - 0.08, 0.5], [0.6, 0.12], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 64);
  const cup = solid(wall, china);
  cup.rotation.x = Math.PI / 2;
  const coffee = solid(new THREE.CircleGeometry(R - 0.075, 64), std("#3a1d0e", 0.08, 0, { clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.22 }), 0, 0, tall - 0.24), foam = solid(new THREE.RingGeometry(R - 0.16, R - 0.076, 64), std("#8a5a32", 0.5), 0, 0, tall - 0.236);
  // The window, seen in the coffee.
  const pane = document.createElement("canvas"), px = pane.getContext("2d")!;
  pane.width = pane.height = 128;
  px.filter = "blur(5px)";
  px.fillStyle = "#fff";
  for (const [x, y] of [[20, 20], [66, 20], [20, 68], [66, 68]]) px.fillRect(x, y, 41, 43);
  const glass = own(new THREE.CanvasTexture(pane)), glint = new THREE.Mesh(own(new THREE.PlaneGeometry(0.5, 0.56)), own(new THREE.MeshBasicMaterial({ map: glass, transparent: true, opacity: 0.24, depthWrite: false })));
  glint.position.set(-0.24, 0.24, tall - 0.23);
  glint.rotation.z = 0.5;
  const grip = solid(new THREE.TorusGeometry(0.34, 0.085, 16, 40, Math.PI * 1.24), china, R + 0.1, 0, tall * 0.52);
  grip.rotation.set(Math.PI / 2, 0, -Math.PI * 0.62);
  const mat = solid(new THREE.CylinderGeometry(1.06, 1.06, 0.06, 64), std("#b98a5c", 0.95), 0, 0, 0.03);
  mat.rotation.x = Math.PI / 2;
  const inner = under(R * 1.7, R * 1.7, 0.3, 1, 0.5);
  inner.position.z = 0.064;
  const mug = thing(under(2.1, 2.1, 0.42, 1.1, 0.6), mat, inner, cup, coffee, foam, glint, grip);

  /* ---- pens ---- */
  const lie = (m: THREE.Mesh, x: number) => ((m.rotation.z = Math.PI / 2), (m.position.x = x), m), rod = (r1: number, r2: number, l: number, mat: THREE.Material, x: number, sides = 24) => lie(solid(new THREE.CylinderGeometry(r1, r2, l, sides), mat), x);
  const pen = thing();
  const ink = std("#0a5fe8", 0.24, 0, { clearcoat: 1, clearcoatRoughness: 0.1 }), steel = std("#d6d8dc", 0.2, 1);
  const clip = solid(new RoundedBoxGeometry(0.86, 0.06, 0.035, 2, 0.015), steel, 0.95, 0, 0.125);
  const penParts = new THREE.Group();
  penParts.add(rod(0.105, 0.105, 1.5, ink, -0.25), rod(0.108, 0.108, 1, ink, 1.02), rod(0.112, 0.112, 0.05, steel, 0.5), rod(0.09, 0.104, 0.06, steel, 1.55), rod(0.03, 0.1, 0.34, steel, -1.17), rod(0.008, 0.03, 0.09, steel, -1.38), clip);
  penParts.position.z = 0.112;
  pen.add(under(2.9, 0.16, 0.14, 0.08, 0.72), penParts);
  const wax = std("#ffc531", 0.42, 0, { clearcoat: 0.5, clearcoatRoughness: 0.3 }), pencilParts = new THREE.Group();
  pencilParts.add(rod(0.088, 0.088, 2.5, wax, 0, 6), rod(0.016, 0.088, 0.34, std("#e3bd8c", 0.8), -1.42, 24), rod(0.002, 0.02, 0.09, dark, -1.62), rod(0.092, 0.092, 0.2, std("#c9a25e", 0.32, 0.9), 1.34), rod(0.088, 0.088, 0.22, std("#e88f9d", 0.85), 1.54));
  pencilParts.position.z = 0.09;
  const pencil = thing(under(3.1, 0.13, 0.13, 0.06, 0.7), pencilParts);

  /* ---- notebook, with a pad of notes on it ---- */
  const cloth = std("#2f4a3c", 0.86), NW = 2.7, NH = 3.9;
  const paper = box(NW - 0.07, NH - 0.1, 0.2, 0.02, std("#efe9db", 0.95), 0.03), band = box(0.09, NH + 0.012, 0.302, 0.02, std("#1d2f26", 0.75), NW / 2 - 0.36);
  paper.position.z = 0.15;
  const cover = box(NW, NH, 0.05, 0.022, cloth), back = box(NW, NH, 0.05, 0.022, cloth), spine = box(0.13, NH, 0.3, 0.05, cloth, -NW / 2 + 0.065);
  cover.position.z = 0.27;
  band.position.z = 0.15;
  const notes = box(1, 1, 0.09, 0.012, std("#ffe27a", 0.92), -0.28, 0.75), inner2 = under(1, 1, 0.1, 0.02, 0.5);
  notes.position.z = 0.34;
  notes.rotation.z = 0.1;
  inner2.position.set(-0.28, 0.75, 0.297);
  const notebook = thing(under(NW, NH, 0.36, 0.06, 0.66), back, paper, spine, cover, band, inner2, notes);

  const put = (g: THREE.Group, x: number, y: number, turn: number) => (g.position.set(x, y, TOP), (g.rotation.z = turn));
  return {
    room: env.texture,
    arrange(wide) {
      if (wide) {
        put(laptop, -6.2, 1.85, 0.07);
        laptop.scale.setScalar(0.87);
        put(mug, 4.72, 1.95, -0.5);
        put(pen, 4.25, -0.95, 1.32);
        put(pencil, 4.95, -1.05, 1.5);
        put(notebook, -4.95, -2.75, -0.13);
      } else {
        // A tall window shows what lies above and below one page.
        put(laptop, -0.6, 5.35, 0.05);
        laptop.scale.setScalar(1);
        put(mug, 2.95, 3.35, -0.4);
        put(pen, 1.3, -2.85, 0.16);
        put(pencil, -1.9, -2.95, -0.1);
        put(notebook, 3.6, -5.1, 0.2);
      }
    },
    dispose() {
      gone = true;
      keys.dispose();
      made.forEach((x) => x.dispose());
      scene.environment = null;
    },
  };
}
