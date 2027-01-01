"use client";
/**
 * The shop window: the UI tag hangs on its cord and swings like a real one.
 * Grab it and let go, brush past it, press either letter, or click for sparks.
 * Around it floats a small glossy cast that leans away from the cursor, watches
 * it, and spins up when pointed at. A light follows the cursor, so every
 * surface glints as you move.
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { MARK } from "../shell/Logo";

const INK = "#16171b";
const LIME = "#d6ff6e";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const noHit = () => null;
const setCursor = (c: string) => (document.body.style.cursor = c);

function svgShapes(d: string) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
  return paths.flatMap((p) => p.toShapes());
}

/** Extrudes SVG artwork into a soft, rounded solid, centred on (cx, cy) with y pointing up. */
function solid(d: string, cx: number, cy: number, depth: number, round: number, inset = round, detail = true) {
  const g = new THREE.ExtrudeGeometry(svgShapes(d), {
    depth,
    curveSegments: detail ? 18 : 5,
    bevelEnabled: true,
    bevelThickness: round,
    bevelSize: inset,
    bevelOffset: -inset,
    bevelSegments: detail ? 6 : 1,
  });
  g.translate(-cx, -cy, -depth / 2);
  // Half a turn about x flips the y axis without turning the faces inside out.
  g.rotateX(Math.PI);
  if (!detail) return g;
  // Blend normals across the rounded edges; without this the curves look faceted.
  return toCreasedNormals(g, 0.7);
}

/** Where things sit, in pixels, for the current canvas size. */
function layout(size: { width: number; height: number }) {
  const { width: w, height: h } = size;
  const small = w < 900;
  const tagHeight = small ? Math.min(150, h * 0.27) : Math.min(262, w * 0.19, h * 0.48);
  return { small, tagHeight, tagX: small ? 0 : w * 0.235, tagY: small ? h / 2 - 28 - tagHeight / 2 : h * 0.015 };
}

type Spring = { x: number; v: number };
const spring = (s: Spring, target: number, k: number, c: number, dt: number) => {
  s.v += (k * (target - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
  return s.x;
};

/* ------------------------------- Sparks ------------------------------- */

const SPARKS = 30;
type Spark = { life: number; p: THREE.Vector3; v: THREE.Vector3; spin: number; size: number };

function useSparks() {
  const list = useRef<Spark[]>(Array.from({ length: SPARKS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, size: 1 })));
  const burst = (x: number, y: number, unit: number) => {
    list.current.forEach((s, i) => {
      const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4;
      const speed = (190 + Math.random() * 330) * unit;
      s.life = 0.7 + Math.random() * 0.5;
      s.p.set(x, y, 90 * unit);
      s.v.set(Math.cos(a) * speed, Math.sin(a) * speed + 120 * unit, 0);
      s.spin = (Math.random() - 0.5) * 14;
      s.size = (0.7 + Math.random() * 1) * unit;
    });
  };
  return { list, burst };
}

function Sparks({ list }: { list: React.RefObject<Spark[]> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => solid(MARK.spark, 0, 0, 1.4, 1.2, 0.6), []);
  const dummy = useRef(new THREE.Object3D());
  useFrame(({ viewport, size }, dtRaw) => {
    if (!mesh.current) return;
    const dt = Math.min(dtRaw, 1 / 30);
    const unit = viewport.height / size.height;
    mesh.current.visible = list.current.some((s) => s.life > 0);
    if (!mesh.current.visible) return;
    const o = dummy.current;
    list.current.forEach((s, i) => {
      s.life = Math.max(0, s.life - dt);
      s.v.y -= 620 * unit * dt;
      s.p.addScaledVector(s.v, dt);
      o.rotation.set(s.spin * s.life * 0.12, s.spin * s.life * 0.18, s.spin * s.life);
      o.position.copy(s.p);
      o.scale.setScalar(s.life > 0 ? s.size * Math.min(1, s.life * 4) : 1e-6);
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, SPARKS]} frustumCulled={false} raycast={noHit} visible={false}>
      <meshPhysicalMaterial color="#d7ff4f" roughness={0.2} clearcoat={1} emissive="#8fbf1a" emissiveIntensity={0.35} />
    </instancedMesh>
  );
}

/* --------------------------------- Tag --------------------------------- */

const CX = 75;
const CY = 79;
/** Distance from the middle of the tag up to the point it hangs from, in mark units. */
const HANG = 135;

/** The cord as one line: down in front, through the eyelet, back up behind. */
const CORD: [number, number, number][] = [
  [122, -240, 0], [121, -60, 2], [118.6, -4, 6], [113, 14, 12], [101, 31, 18], [91, 39.5, 19.5], [86.6, 47, 16], [86, 51.6, 5],
  [84, 51, -13], [76, 46.6, -17], [60, 40, -16], [44, 24, -11], [33.5, 4, -6], [30, -10, -3], [28, -60, 0], [27, -240, 0],
];

function Tag({ reduced, onSpark }: { reduced: boolean; onSpark: (x: number, y: number, unit: number) => void }) {
  const pivot = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const letters = useRef<(THREE.Group | null)[]>([]);
  const st = useRef({
    a: 0,
    // A nudge, so it starts to swing from where the still picture hangs.
    v: reduced ? 0 : 1.15,
    twist: 0,
    tv: 0,
    lastX: 0,
    over: -1,
    drag: null as null | { from: number; angle: number; moved: number },
    press: [{ x: 0, v: 0 }, { x: 0, v: 0 }] as Spring[],
  });
  const { gl, camera } = useThree();
  const geo = useMemo(
    () => ({
      u: solid(MARK.u, CX, CY, 7, 7.5, 4.4),
      heel: solid(MARK.heel, CX, CY, 6, 5, 3),
      i: solid(MARK.i, CX, CY, 7, 7.5, 5.2),
      cord: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(CORD.map(([x, y, z]) => new THREE.Vector3(x - CX, CY - y, z))), 200, 3.3, 18),
      // Coarse stand-ins for the pointer to hit, so moving the mouse stays cheap.
      hitU: solid(MARK.u, CX, CY, 18, 2, 1, false),
      hitI: solid(MARK.i, CX, CY, 18, 2, 1, false),
      rim: new THREE.TorusGeometry(6.8, 1.7, 16, 48),
    }),
    [],
  );

  // Angle from the hanging point to the pointer, for dragging.
  const angleTo = (clientX: number, clientY: number) => {
    const r = gl.domElement.getBoundingClientRect();
    const p = new THREE.Vector3(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2, 0.5).unproject(camera);
    const dir = p.sub(camera.position);
    const at = camera.position.clone().addScaledVector(dir, -camera.position.z / dir.z);
    const o = pivot.current!.position;
    return Math.atan2(at.x - o.x, o.y - at.y);
  };

  const grab = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (reduced) return;
    const s = st.current;
    const hit = e.point.clone();
    s.drag = { from: angleTo(e.clientX, e.clientY), angle: s.a, moved: 0 };
    const side = body.current!.worldToLocal(hit.clone()).x;
    let last = { a: s.a, t: e.nativeEvent.timeStamp };
    setCursor("grabbing");
    const move = (ev: PointerEvent) => {
      if (!s.drag) return;
      const next = THREE.MathUtils.clamp(s.drag.angle + angleTo(ev.clientX, ev.clientY) - s.drag.from, -0.6, 0.6);
      s.drag.moved = Math.max(s.drag.moved, Math.abs(next - s.drag.angle));
      const t = ev.timeStamp;
      if (t - last.t > 12) {
        s.v = THREE.MathUtils.clamp((next - last.a) / ((t - last.t) / 1000), -5, 5);
        last = { a: next, t };
      }
      s.a = next;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      // Barely moved, so it was a click: knock it and throw sparks.
      if (s.drag && s.drag.moved < 0.03) {
        s.v += side > 0 ? -1.9 : 1.9;
        s.tv += side > 0 ? 8 : -8;
        onSpark(hit.x, hit.y, pivot.current!.scale.x / 2.9);
      }
      s.drag = null;
      setCursor(s.over >= 0 ? "grab" : "");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  useFrame(({ viewport, size, pointer, clock }, dtRaw) => {
    if (!pivot.current || !body.current) return;
    const unit = viewport.height / size.height;
    const { tagHeight, tagX, tagY } = layout(size);
    const scale = (tagHeight / 79) * unit;
    const s = st.current;
    const dt = Math.min(dtRaw, 1 / 30);
        pivot.current.scale.setScalar(scale);
    pivot.current.position.set(tagX * unit, tagY * unit + HANG * scale, 0);
    if (reduced) return;

    const dx = pointer.x - s.lastX;
    s.lastX = pointer.x;
    if (!s.drag) {
      // The cursor pushes the tag as it brushes past.
      if (s.over >= 0 && Math.abs(dx) < 0.4) {
        s.v += THREE.MathUtils.clamp(dx * 7, -0.5, 0.5);
        s.tv += THREE.MathUtils.clamp(dx * 14, -1.6, 1.6);
      }
      const breeze = Math.sin(clock.elapsedTime * 0.7) * 0.05 + Math.sin(clock.elapsedTime * 1.9) * 0.02;
      s.v += (-12 * Math.sin(s.a) - 0.8 * s.v + breeze) * dt;
      // A soft stop, so a fast flick never swings it over the headline.
      if (Math.abs(s.a) > 0.34) s.v -= Math.sign(s.a) * (Math.abs(s.a) - 0.34) * 160 * dt;
      s.a = THREE.MathUtils.clamp(s.a + s.v * dt, -0.6, 0.6);
    }
    const lookX = pointer.x - (tagX / size.width) * 2;
    s.tv += (-26 * (s.twist - lookX * 0.42) - 2.6 * s.tv) * dt;
    s.twist = THREE.MathUtils.clamp(s.twist + s.tv * dt, -1.1, 1.1);
    pivot.current.rotation.z = s.a;
    body.current.rotation.y = s.twist;
    body.current.rotation.x = THREE.MathUtils.lerp(body.current.rotation.x, -pointer.y * 0.24, 0.08);
    // The letter under the cursor sinks like a key; the other one rises.
    letters.current.forEach((l, i) => {
      if (l) l.position.z = spring(s.press[i], s.over < 0 ? 0 : s.over === i ? -7 : 5, 260, 13, dt);
    });
  });

  const enter = (e: ThreeEvent<PointerEvent>, i: number) => {
    e.stopPropagation();
    st.current.over = i;
    if (!st.current.drag) setCursor("grab");
  };
  const leave = (i: number) => {
    // The other letter may already have taken over.
    if (st.current.over !== i) return;
    st.current.over = -1;
    if (!st.current.drag) setCursor("");
  };
  const blue = <meshPhysicalMaterial color="#0068f2" roughness={0.22} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={0.9} />;

  return (
    <group ref={pivot}>
      <group position={[0, -HANG, 0]}>
        <group
          ref={body}
          onPointerDown={grab}
        >
          <group
            ref={(n) => {
              letters.current[0] = n;
            }}
            onPointerOver={(e) => enter(e, 0)}
            onPointerOut={() => leave(0)}
          >
            <mesh geometry={geo.hitU}>
              <meshBasicMaterial visible={false} />
            </mesh>
            <mesh geometry={geo.u} raycast={noHit} castShadow receiveShadow>
              {blue}
            </mesh>
            <mesh geometry={geo.heel} raycast={noHit} position={[0, 0, -2]} castShadow receiveShadow>
              <meshPhysicalMaterial color="#0042b8" roughness={0.35} clearcoat={0.6} />
            </mesh>
            <mesh position={[86 - CX, CY - 51.4, 11.15]}>
              <circleGeometry args={[6.6, 64]} />
              <meshBasicMaterial color="#06235f" />
            </mesh>
            <mesh geometry={geo.rim} raycast={noHit} position={[86 - CX, CY - 51.4, 11]} receiveShadow>
              <meshPhysicalMaterial color="#0a56d6" roughness={0.2} clearcoat={1} />
            </mesh>
          </group>
          <group
            ref={(n) => {
              letters.current[1] = n;
            }}
            onPointerOver={(e) => enter(e, 1)}
            onPointerOut={() => leave(1)}
          >
            <mesh geometry={geo.hitI}>
              <meshBasicMaterial visible={false} />
            </mesh>
            <mesh geometry={geo.i} raycast={noHit} castShadow receiveShadow>
              {blue}
            </mesh>
          </group>
          <mesh geometry={geo.cord} raycast={noHit} castShadow receiveShadow>
            <meshPhysicalMaterial color="#ffffff" roughness={0.6} sheen={1} sheenColor="#dfeaff" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* --------------------------------- Cast --------------------------------- */

/** Offsets are from the tag, in tag heights, so the group keeps its shape at every size. */
type Mate = { inset?: number; id: string; d?: string; size: number; color: string; tilt: number; eye?: [number, number, number]; wide: [number, number]; narrow: [number, number] };
const CAST: Mate[] = [
  { id: "cursor", inset: 4.5, d: "M20 6C10 2 2 10 6 20L33 87C37 97 50 96 53 86L60 62 85 54C96 50 97 37 87 33Z", size: 0.4, color: LIME, tilt: 0.1, eye: [-9, 7, 8], wide: [-1.12, 0.42], narrow: [-1.1, 0.12] },
  { id: "heart", d: "M50 90C18 66 6 50 6 32 6 18 16 8 28 8 38 8 46 14 50 22 54 14 62 8 72 8 84 8 94 18 94 32 94 50 82 66 50 90Z", size: 0.42, color: "#ff9fc0", tilt: 0.22, eye: [0, 8, 9], wide: [1.13, -0.42], narrow: [1.12, -0.42] },
  { id: "star", d: "M43 8C46 1 54 1 57 8L66 32 92 34C99 35 102 43 96 48L76 64 82 89C84 96 77 101 71 97L50 83 29 97C23 101 16 96 18 89L24 64 4 48C-2 43 1 35 8 34L34 32Z", size: 0.42, color: "#b79bf5", tilt: -0.18, eye: [0, -2, 8], wide: [-1.0, -0.56], narrow: [-1.12, -0.5] },
  { id: "switch", size: 0.44, color: LIME, tilt: 0.2, wide: [1.12, 0.5], narrow: [1.1, 0.2] },
];

function Floater({ def, index, reduced }: { def: Mate; index: number; reduced: boolean }) {
  const [on, setOn] = useState(true);
  const root = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const pupils = useRef<(THREE.Group | null)[]>([]);
  const knob = useRef<THREE.Mesh>(null);
  const track = useRef<THREE.MeshPhysicalMaterial>(null);
  const colors = useMemo(() => ({ on: new THREE.Color(LIME), off: new THREE.Color("#e9e9e4") }), []);
  const st = useRef({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 0, v: 0 }, spin: { x: 0, v: 0 }, turns: 0, hover: false, blink: 2 + index * 1.3 });
  const geo = useMemo(
    () => (def.d ? solid(def.d, 50, 50, 12, 11, def.inset ?? 8) : solid("M30 10H90A24 24 0 0 1 90 58H30A24 24 0 0 1 30 10Z", 60, 34, 10, 10, 7)),
    [def.d, def.inset],
  );

  useFrame(({ viewport, size, pointer, clock }, dtRaw) => {
    const g = root.current;
    if (!g) return;
    const s = st.current;
    const dt = Math.min(dtRaw, 1 / 30);
    const t = clock.elapsedTime;
    const unit = viewport.height / size.height;
    const { small, tagHeight, tagX, tagY } = layout(size);
    const [ox, oy] = small ? def.narrow : def.wide;
    const baseX = (tagX + ox * tagHeight) * unit;
    const baseY = (tagY + oy * tagHeight) * unit;
    const scale = (def.size * tagHeight * unit) / 100;
    if (reduced) {
      g.position.set(baseX, baseY, 0);
      g.scale.setScalar(scale);
      g.rotation.set(0.15, -0.3, def.tilt);
      if (knob.current) knob.current.position.x = on ? 30 : -30;
      if (!def.d) track.current?.color.copy(on ? colors.on : colors.off);
      return;
    }

    const px = (pointer.x * viewport.width) / 2;
    const py = (pointer.y * viewport.height) / 2;
    const dx = baseX + s.x.x - px;
    const dy = baseY + s.y.x - py;
    const dist = Math.hypot(dx, dy) || 1;
    // Shy at a distance, curious once you actually reach it.
    const reach = tagHeight * 0.95 * unit;
    const push = s.hover ? 0 : Math.pow(clamp01(1 - dist / reach), 2) * 60 * unit;
    spring(s.x, (dx / dist) * push + Math.cos(t * 0.8 + index * 1.7) * 5 * unit, 90, 9, dt);
    spring(s.y, (dy / dist) * push + Math.sin(t * 1.2 + index * 2) * 9 * unit, 90, 9, dt);
    spring(s.z, s.hover ? 1 : 0, 190, 11, dt);
    spring(s.spin, s.turns * Math.PI * 2, 60, 9, dt);
    g.position.set(baseX + s.x.x, baseY + s.y.x, s.z.x * 46 * unit);
    g.scale.setScalar(Math.max(1e-4, scale * (1 + s.z.x * 0.14)));

    const near = Math.min(1, dist / (130 * unit));
    const lookX = -dx / dist;
    const lookY = -dy / dist;
    g.rotation.y = s.spin.x + lookX * 0.55 * near;
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -lookY * 0.45 * near, 0.1);
    g.rotation.z = def.tilt + Math.sin(t * 0.9 + index) * 0.06;

    if (def.eye) {
      pupils.current.forEach((p) => p?.rotation.set(-lookY * 0.6 * near, lookX * 0.6 * near, 0));
      if (t > s.blink + 0.13) s.blink = t + 2 + Math.random() * 4;
      eyes.current?.scale.setScalar(s.hover ? 1.18 : 1);
      if (eyes.current && t > s.blink) eyes.current.scale.y = 0.12;
    } else if (knob.current) {
      knob.current.position.x = THREE.MathUtils.damp(knob.current.position.x, on ? 30 : -30, 14, dt);
      track.current?.color.lerp(on ? colors.on : colors.off, 0.15);
    }
  });

  return (
    <group
      ref={root}
      onClick={(e) => {
        e.stopPropagation();
        if (def.d) st.current.turns += 1;
        else setOn((o) => !o);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        st.current.hover = true;
        if (def.d) st.current.turns += 1;
        setCursor("pointer");
      }}
      onPointerOut={() => {
        st.current.hover = false;
        setCursor("");
      }}
    >
      <mesh>
        <sphereGeometry args={[50, 10, 8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh geometry={geo} raycast={noHit} castShadow receiveShadow>
        <meshPhysicalMaterial ref={track} color={def.color} roughness={0.24} clearcoat={1} clearcoatRoughness={0.1} envMapIntensity={0.8} emissive={def.color} emissiveIntensity={0.12} />
      </mesh>
      {def.eye ? (
        <group ref={eyes} position={[def.eye[0], def.eye[1], 16.5]}>
          {[-1, 1].map((side, i) => (
            <group key={side} position={[side * def.eye![2] * 1.12, 0, 0]}>
              <mesh>
                <sphereGeometry args={[def.eye![2], 32, 32]} />
                <meshPhysicalMaterial color="#ffffff" roughness={0.12} clearcoat={1} />
              </mesh>
              <group
                ref={(n) => {
                  pupils.current[i] = n;
                }}
              >
                <mesh position={[0, 0, def.eye![2] * 0.62]}>
                  <sphereGeometry args={[def.eye![2] * 0.56, 28, 28]} />
                  <meshPhysicalMaterial color={INK} roughness={0.08} clearcoat={1} />
                </mesh>
                <mesh position={[def.eye![2] * 0.2, def.eye![2] * 0.24, def.eye![2] * 1.08]}>
                  <sphereGeometry args={[def.eye![2] * 0.15, 20, 20]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      ) : (
        <mesh ref={knob} position={[30, 0, 15]} castShadow>
          <sphereGeometry args={[19, 40, 40]} />
          <meshPhysicalMaterial color={INK} roughness={0.18} clearcoat={1} />
        </mesh>
      )}
    </group>
  );
}

/* -------------------------------- Scene -------------------------------- */

function Scene({ reduced, onReady, onCompiled }: { reduced: boolean; onReady?: () => void; onCompiled: () => void }) {
  const drawn = useRef(0);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const view = useThree((s) => s.camera);
  // Shaders compile off the main thread before the first frame asks for them.
  useEffect(() => {
    let on = true;
    gl.compileAsync(scene, view)
      .catch(() => {})
      .then(() => on && onCompiled());
    return () => {
      on = false;
    };
  }, [gl, scene, view, onCompiled]);
  const { list, burst } = useSparks();
  const lamp = useRef<THREE.PointLight>(null);
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);
  // The wall sits a fixed share of the tag behind it, so shadows match at every size.
  const wall = -0.33 * layout(size).tagHeight * (viewport.height / size.height);

  useFrame(({ pointer, camera, viewport: v }) => {
    if (++drawn.current === 3) onReady?.();
    if (reduced) return;
    // The camera drifts a touch, which gives the wall and the pieces real depth.
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.42, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, pointer.y * 0.24, 0.05);
    camera.lookAt(0, 0, 0);
    if (lamp.current) {
      lamp.current.position.x = THREE.MathUtils.lerp(lamp.current.position.x, (pointer.x * v.width) / 2, 0.16);
      lamp.current.position.y = THREE.MathUtils.lerp(lamp.current.position.y, (pointer.y * v.height) / 2, 0.16);
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[-3, 6.5, 9]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 1024]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-radius={5}
        shadow-blurSamples={12}
        shadow-bias={-0.0004}
      />
      <pointLight ref={lamp} position={[2, 1, 2.2]} intensity={5} distance={6} decay={1.6} color="#ffffff" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 4]} scale={[9, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#e4efff" position={[-5, 1, 3]} scale={[1.2, 5, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#e4efff" position={[5, 0, 3]} scale={[1.2, 5, 1]} />
        <Lightformer form="ring" intensity={1.6} position={[2, 2, 6]} scale={1.1} />
      </Environment>
      <mesh position={[0, 0, wall]} receiveShadow>
        <planeGeometry args={[viewport.width * 1.6, viewport.height * 1.8]} />
        <shadowMaterial color="#0a3f9e" opacity={0.2} />
      </mesh>
      <Tag reduced={reduced} onSpark={burst} />
      {CAST.map((d, i) => (
        <Floater key={d.id} def={d} index={i} reduced={reduced} />
      ))}
      <Sparks list={list} />
    </>
  );
}

export default function Hero3D({ className, onReady }: { className?: string; /** Called once the scene is on screen. */ onReady?: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [sharp, setSharp] = useState(2);
  const [compiled, setCompiled] = useState(false);
  const onCompiled = useCallback(() => setCompiled(true), []);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => {
      io.disconnect();
      setCursor("");
    };
  }, []);
  return (
    <div ref={wrap} className={className}>
      <Canvas
        shadows="variance"
        flat
        // Full retina sharpness, stepping down only on machines that cannot keep up.
        dpr={[1, sharp]}
        camera={{ position: [0, 0, 11], fov: 30 }}
        frameloop={visible && compiled ? "always" : "never"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
        role="img"
        aria-label="The UI Shop tag swinging on its cord, with a glossy cursor, heart, star and switch floating around it"
      >
        <PerformanceMonitor onDecline={() => setSharp(1.5)} onFallback={() => setSharp(1.25)}>
          <Scene reduced={reduced} onReady={onReady} onCompiled={onCompiled} />
        </PerformanceMonitor>
      </Canvas>
    </div>
  );
}
