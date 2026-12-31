"use client";
/**
 * The shop window: the UI tag hangs on its cord from the top of the hero and
 * swings like a real one. Push it with the cursor, or click it for sparks.
 * Around it floats a small cast cut from the same thick card: a cursor, a
 * heart and a star that watch the pointer, and a switch you can flip.
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Edges, Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { MARK } from "../shell/Logo";

const INK = "#16171b";
const LIME = "#d7ff81";
const LIME_DEEP = "#8fbf3a";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const outBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

function svgShapes(d: string) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
  return paths.flatMap((p) => p.toShapes());
}

/** Extrudes SVG artwork, centred on (cx, cy) with y pointing up. */
function extrude(d: string, cx: number, cy: number, depth: number, bevel: number) {
  const shapes = svgShapes(d);
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth,
    curveSegments: 40,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 10,
  });
  g.translate(-cx, -cy, -depth / 2);
  // Half a turn about x flips the y axis without turning the faces inside out.
  g.rotateX(Math.PI);
  return g;
}

/* ------------------------------- Sparks ------------------------------- */

const SPARKS = 26;
type Spark = { life: number; p: THREE.Vector3; v: THREE.Vector3; spin: number; size: number };

function useSparks() {
  const list = useRef<Spark[]>(Array.from({ length: SPARKS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, size: 1 })));
  const burst = (x: number, y: number, unit: number) => {
    list.current.forEach((s, i) => {
      const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4;
      const speed = (190 + Math.random() * 330) * unit;
      s.life = 0.7 + Math.random() * 0.5;
      s.p.set(x, y, 40 * unit);
      s.v.set(Math.cos(a) * speed, Math.sin(a) * speed + 120 * unit, 0);
      s.spin = (Math.random() - 0.5) * 12;
      s.size = (0.6 + Math.random() * 0.9) * unit;
    });
  };
  return { list, burst };
}

function Sparks({ list }: { list: React.RefObject<Spark[]> }) {
  const fill = useRef<THREE.InstancedMesh>(null);
  const line = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.ShapeGeometry(svgShapes(MARK.spark), 8), []);
  const dummy = useRef(new THREE.Object3D());
  useFrame(({ viewport, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const unit = viewport.height / size.height;
    list.current.forEach((s, i) => {
      s.life = Math.max(0, s.life - dt);
      s.v.y -= 620 * unit * dt;
      s.p.addScaledVector(s.v, dt);
      const k = s.life > 0 ? Math.min(1, s.life * 4) : 0;
      const o = dummy.current;
      o.rotation.set(0, 0, s.spin * s.life);
      o.position.copy(s.p);
      o.scale.setScalar(s.size * k || 1e-6);
      o.updateMatrix();
      fill.current?.setMatrixAt(i, o.matrix);
      o.position.z -= 0.5 * unit;
      o.scale.setScalar(s.size * 1.38 * k || 1e-6);
      o.updateMatrix();
      line.current?.setMatrixAt(i, o.matrix);
    });
    if (fill.current) fill.current.instanceMatrix.needsUpdate = true;
    if (line.current) line.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={line} args={[geo, undefined, SPARKS]} frustumCulled={false}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={fill} args={[geo, undefined, SPARKS]} frustumCulled={false}>
        <meshBasicMaterial color={LIME} side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

/* --------------------------------- Tag --------------------------------- */

const CX = 75;
const CY = 79;
/** Distance from the middle of the tag up to the point it hangs from, in mark units. */
const HANG = 150;

/** The cord as one line: down in front, through the eyelet, back up behind. */
const CORD: [number, number, number][] = [
  [122, -140, 0], [121, -50, 2], [118.6, -4, 5], [113, 14, 10], [101, 31, 15], [91, 39.5, 16.5], [86.6, 47, 13], [86, 51.6, 4],
  [84, 51, -11], [76, 46.6, -14], [60, 40, -13], [44, 24, -9], [33.5, 4, -5], [30, -10, -3], [28, -50, 0], [27, -140, 0],
];

function Tag({ reduced, onSpark }: { reduced: boolean; onSpark: (x: number, y: number, unit: number) => void }) {
  const pivot = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const phys = useRef({ a: 0.55, v: 0, twist: 0, tv: 0, lastX: 0, over: false });
  const geo = useMemo(
    () => ({
      u: extrude(MARK.u, CX, CY, 9, 5),
      heel: extrude(MARK.heel, CX, CY, 7, 3.4),
      i: extrude(MARK.i, CX, CY, 9, 5),
      cord: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(CORD.map(([x, y, z]) => new THREE.Vector3(x - CX, CY - y, z))), 220, 3.3, 14),
    }),
    [],
  );

  useFrame(({ viewport, size, pointer, clock }, dtRaw) => {
    if (!pivot.current || !body.current) return;
    const unit = viewport.height / size.height;
    const small = size.width < 640;
    // Sized in screen pixels so the headline below always clears it.
    const scale = ((small ? 150 : Math.min(215, size.height * 0.31)) / 79) * unit;
    const top = viewport.height / 2;
    const centre = top - (small ? 118 : Math.min(150, size.height * 0.215)) * unit;
    pivot.current.scale.setScalar(scale);

    const p = phys.current;
    const dt = Math.min(dtRaw, 1 / 30);
    const drop = reduced ? 1 : outBack(clamp01((clock.elapsedTime - 0.15) / 0.8));
    pivot.current.position.set(0, centre + HANG * scale + (1 - drop) * viewport.height * 0.7, 0);
    if (reduced) return;

    // The cursor pushes the tag as it brushes past.
    const dx = pointer.x - p.lastX;
    p.lastX = pointer.x;
    if (p.over && Math.abs(dx) < 0.5) {
      p.v += dx * 9;
      p.tv += dx * 16;
    }
    const breeze = Math.sin(clock.elapsedTime * 0.7) * 0.05 + Math.sin(clock.elapsedTime * 1.9) * 0.02;
    p.v += (-11 * Math.sin(p.a) - 0.85 * p.v + breeze) * dt;
    p.a = THREE.MathUtils.clamp(p.a + p.v * dt, -0.7, 0.7);
    p.tv += (-26 * (p.twist - pointer.x * 0.28) - 2.4 * p.tv) * dt;
    p.twist = THREE.MathUtils.clamp(p.twist + p.tv * dt, -0.9, 0.9);
    pivot.current.rotation.z = p.a;
    body.current.rotation.y = p.twist;
    body.current.rotation.x = THREE.MathUtils.lerp(body.current.rotation.x, -pointer.y * 0.12, 0.06);
  });

  const poke = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const p = phys.current;
    const side = body.current ? body.current.worldToLocal(e.point.clone()).x : 0;
    p.v += side > 0 ? -1.9 : 1.9;
    p.tv += side > 0 ? 7 : -7;
    if (!reduced && pivot.current) onSpark(e.point.x, e.point.y, pivot.current.scale.x / 2.7);
  };

  return (
    <group ref={pivot}>
      <group position={[0, -HANG, 0]}>
        <group
          ref={body}
          onClick={poke}
          onPointerOver={(e) => {
            e.stopPropagation();
            phys.current.over = true;
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            phys.current.over = false;
            document.body.style.cursor = "";
          }}
        >
          {[geo.u, geo.i].map((g, i) => (
            <mesh key={i} geometry={g} castShadow receiveShadow>
              <meshPhysicalMaterial color="#0068f2" roughness={0.34} clearcoat={0.8} clearcoatRoughness={0.25} />
            </mesh>
          ))}
          {/* Eyelet */}
          <mesh position={[86 - CX, CY - 51.4, 9.6]}>
            <circleGeometry args={[6, 40]} />
            <meshBasicMaterial color="#06235f" />
          </mesh>
          <mesh position={[86 - CX, CY - 51.4, 9.4]} receiveShadow>
            <torusGeometry args={[6.6, 1.5, 16, 48]} />
            <meshPhysicalMaterial color="#0a52cc" roughness={0.3} clearcoat={0.8} />
          </mesh>
          <mesh geometry={geo.heel} position={[0, 0, -2]} castShadow receiveShadow>
            <meshPhysicalMaterial color="#0042b8" roughness={0.45} />
          </mesh>
          <mesh geometry={geo.cord} castShadow receiveShadow>
            <meshStandardMaterial color="#ffffff" roughness={0.75} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* --------------------------------- Cast --------------------------------- */

type CastKind = "cursor" | "heart" | "star";
const CAST: { kind: CastKind; d: string; size: number; front: string; side: string; tilt: number; eye: [number, number, number]; wide: [number, number]; narrow: [number, number] }[] = [
  { kind: "cursor", d: "M8 4 92 40 56 54 42 92Z", size: 112, front: LIME, side: LIME_DEEP, tilt: 0.12, eye: [-6, 5, 7.5], wide: [0.13, 0.3], narrow: [0.14, 0.13] },
  { kind: "heart", d: "M50 90C18 66 6 50 6 32 6 18 16 8 28 8 38 8 46 14 50 22 54 14 62 8 72 8 84 8 94 18 94 32 94 50 82 66 50 90Z", size: 104, front: "#ffffff", side: "#a9abb3", tilt: 0.24, eye: [0, 8, 9.5], wide: [0.87, 0.67], narrow: [0.89, 0.87] },
  { kind: "star", d: "M50 0C55 36 64 45 100 50 64 55 55 64 50 100 45 64 36 55 0 50 36 45 45 36 50 0Z", size: 118, front: "#c9b2f7", side: "#8f74cc", tilt: -0.2, eye: [0, 1, 6.5], wide: [0.15, 0.76], narrow: [0.11, 0.84] },
];

function Mate({ def, index, reduced }: { def: (typeof CAST)[number]; index: number; reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const pupils = useRef<THREE.Mesh[]>([]);
  const st = useRef({ jump: -10, poke: false, blink: 2 + index * 1.3, hover: false });
  const geo = useMemo(() => extrude(def.d, 50, 50, 22, 0), [def.d]);

  useFrame(({ viewport, size, pointer, clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const unit = viewport.height / size.height;
    const small = size.width < 900;
    const [fx, fy] = small ? def.narrow : def.wide;
    const s = (def.size * (small ? 0.5 : Math.min(1, size.width / 1350)) * unit) / 100;
    const x = (fx - 0.5) * viewport.width;
    let y = (0.5 - fy) * viewport.height;
    if (st.current.poke) {
      st.current.poke = false;
      st.current.jump = t;
    }
    const j = clamp01((t - st.current.jump) / 0.8);
    const inAt = reduced ? 1 : clamp01((t - 0.5 - index * 0.14) / 0.7);
    if (!reduced) y += Math.sin(t * 1.25 + index * 2) * 9 * unit + Math.sin(Math.PI * j) * 90 * unit * Number(j < 1);
    g.position.set(x, y, 0);
    g.scale.setScalar(Math.max(1e-4, s * (inAt < 1 ? outBack(inAt) : 1) * (st.current.hover ? 1.08 : 1)));
    if (!reduced) {
      const lookX = pointer.x * viewport.width * 0.5 - x;
      const lookY = pointer.y * viewport.height * 0.5 - y;
      const len = Math.hypot(lookX, lookY) || 1;
      const near = Math.min(1, len / (180 * unit));
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, (lookX / len) * 0.5 * near, 0.08);
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, (-lookY / len) * 0.4 * near, 0.08);
      g.rotation.z = def.tilt + Math.sin(t * 0.9 + index) * 0.07 + (j < 1 ? j * Math.PI * 2 : 0);
      pupils.current.forEach((p) => p?.position.set((lookX / len) * def.eye[2] * 0.42 * near, (lookY / len) * def.eye[2] * 0.42 * near, 0.5));
      if (t > st.current.blink + 0.13) st.current.blink = t + 2 + Math.random() * 4;
      if (eyes.current) eyes.current.scale.y = t > st.current.blink ? 0.1 : 1;
    } else g.rotation.set(0.1, 0.3, def.tilt);
  });

  return (
    <group
      ref={group}
      onClick={(e) => {
        e.stopPropagation();
        st.current.poke = true;
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        st.current.hover = true;
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        st.current.hover = false;
        document.body.style.cursor = "";
      }}
    >
      <mesh geometry={geo}>
        <meshBasicMaterial attach="material-0" color={def.front} toneMapped={false} />
        <meshBasicMaterial attach="material-1" color={def.side} toneMapped={false} />
        <Edges threshold={28} color={INK} lineWidth={1.6} />
      </mesh>
      <group ref={eyes} position={[def.eye[0], def.eye[1], 11.4]}>
        {[-1, 1].map((sd, i) => (
          <group key={sd} position={[sd * def.eye[2] * 1.08, 0, 0]}>
            <mesh>
              <circleGeometry args={[def.eye[2] * 1.14, 32]} />
              <meshBasicMaterial color={INK} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, 0.25]}>
              <circleGeometry args={[def.eye[2], 32]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <mesh
              ref={(n) => {
                if (n) pupils.current[i] = n;
              }}
              position={[0, 0, 0.5]}
            >
              <circleGeometry args={[def.eye[2] * 0.5, 24]} />
              <meshBasicMaterial color={INK} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** A switch the size of a sofa cushion. Flip it. */
function Switch({ reduced }: { reduced: boolean }) {
  const [on, setOn] = useState(true);
  const group = useRef<THREE.Group>(null);
  const knob = useRef<THREE.Mesh>(null);
  const geo = useMemo(
    () => ({
      track: extrude("M30 0H90A30 30 0 0 1 90 60H30A30 30 0 0 1 30 0Z", 60, 30, 20, 0),
      knob: extrude("M22 0A22 22 0 1 1 22 44A22 22 0 1 1 22 0Z", 22, 22, 14, 0),
    }),
    [],
  );
  useFrame(({ viewport, size, pointer, clock }, dt) => {
    const g = group.current;
    if (!g || !knob.current) return;
    const unit = viewport.height / size.height;
    const small = size.width < 900;
    const t = clock.elapsedTime;
    const s = (small ? 0.52 : 1.02 * Math.min(1, size.width / 1350)) * unit;
    const inAt = reduced ? 1 : clamp01((t - 0.9) / 0.7);
    g.scale.setScalar(Math.max(1e-4, s * outBack(inAt)));
    g.position.set(((small ? 0.86 : 0.86) - 0.5) * viewport.width, (0.5 - (small ? 0.15 : 0.27)) * viewport.height + (reduced ? 0 : Math.sin(t * 1.1 + 4) * 9 * unit), 0);
    g.rotation.set(-0.25 - (reduced ? 0 : pointer.y * 0.2), -0.45 + (reduced ? 0 : pointer.x * 0.25), 0.22);
    knob.current.position.x = THREE.MathUtils.damp(knob.current.position.x, on ? 30 : -30, 14, dt);
  });
  return (
    <group
      ref={group}
      onClick={(e) => {
        e.stopPropagation();
        setOn((o) => !o);
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <mesh geometry={geo.track}>
        <meshBasicMaterial attach="material-0" color={on ? LIME : "#dcdcd7"} toneMapped={false} />
        <meshBasicMaterial attach="material-1" color={on ? LIME_DEEP : "#8d8e94"} toneMapped={false} />
        <Edges threshold={28} color={INK} lineWidth={1.6} />
      </mesh>
      <mesh ref={knob} geometry={geo.knob} position={[30, 0, 17]}>
        <meshBasicMaterial attach="material-0" color={INK} toneMapped={false} />
        <meshBasicMaterial attach="material-1" color="#3a3c44" toneMapped={false} />
        <Edges threshold={28} color={INK} lineWidth={1.6} />
      </mesh>
    </group>
  );
}

function Scene({ reduced }: { reduced: boolean }) {
  const { list, burst } = useSparks();
  const { viewport } = useThree();
  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[-2.5, 6, 9]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-radius={14}
        shadow-blurSamples={18}
        shadow-bias={-0.0006}
      />
      <Environment resolution={128}>
        <Lightformer intensity={2.6} position={[0, 5, 4]} scale={[9, 2, 1]} />
        <Lightformer intensity={1.1} color="#d5e6ff" position={[-5, 0, 3]} scale={[2, 6, 1]} />
        <Lightformer intensity={0.8} color="#d5e6ff" position={[5, 0, 3]} scale={[2, 6, 1]} />
      </Environment>
      <mesh position={[0, 0, -0.75]} receiveShadow>
        <planeGeometry args={[viewport.width * 1.4, viewport.height * 1.4]} />
        <shadowMaterial color="#0a3f9e" opacity={0.2} />
      </mesh>
      <Tag reduced={reduced} onSpark={burst} />
      {CAST.map((d, i) => (
        <Mate key={d.kind} def={d} index={i} reduced={reduced} />
      ))}
      <Switch reduced={reduced} />
      <Sparks list={list} />
    </>
  );
}

export default function Hero3D({ className }: { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => {
      io.disconnect();
      document.body.style.cursor = "";
    };
  }, []);
  return (
    <div ref={wrap} className={className}>
      <Canvas
        shadows="variance"
        flat
        dpr={[1, 2]}
        camera={{ position: [0, 0, 11], fov: 34 }}
        frameloop={visible ? "always" : "never"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
        role="img"
        aria-label="The UI Shop tag swinging on its cord, with a cursor, a heart, a star and a switch floating around it"
      >
        <Scene reduced={reduced} />
      </Canvas>
    </div>
  );
}
