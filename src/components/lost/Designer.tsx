/**
 * The designer, drawn in flat colour with one shadow tone and ink lines.
 * Origin is the middle of the head. The face reads its mood from `data-mood`
 * on a parent; `eyes` are moved from outside so they can follow something.
 */
import type { Ref } from "react";

const LINE = "#2a2146";
const SKIN = "#ffe3d3";
const SKIN_2 = "#f6b9a6";
const HAIR = "#262c54";
const HAIR_2 = "#3d4a8a";
const HAIR_3 = "#8ea6f2";
const CLOTH = "#ffffff";
const CLOTH_2 = "#c3d1ee";

export function DesignerBody() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* Hair behind the neck */}
      <path d="M-96-18C-112 34-106 84-122 112c22 0 34-8 42-18 0 18-6 30-14 42 30-4 48-18 58-38L40 92c12 10 26 16 44 14-10-12-14-24-12-38 10 6 20 8 30 6-10-20-8-60-8-92Z" fill={HAIR} stroke={LINE} strokeWidth="4" />
      {/* Neck */}
      <path d="M-30 66C-28 100-34 118-54 132L6 168 58 130C40 120 34 104 36 80Z" fill={SKIN} stroke={LINE} strokeWidth="4" />
      <path d="M-29 76C-8 100 18 106 36 92c0 10 2 18 6 24C12 128-16 116-32 100Z" fill={SKIN_2} />
      {/* Hoodie */}
      <path d="M-60 122C-112 138-150 160-166 214c-14 48-18 110-18 176H176c0-70-6-132-24-176C138 176 104 146 62 122 44 142 20 152 0 152S-46 142-60 122Z" fill={CLOTH} stroke={LINE} strokeWidth="4.5" />
      <path d="M-182 390c0-62 6-120 18-166 20 34 32 84 34 166ZM60 124c40 24 76 54 90 92 12 34 18 82 22 174h-52c2-70-8-130-32-170-10-18-20-34-36-50 10-12 12-28 8-46Z" fill={CLOTH_2} />
      {/* Hood lying on the shoulders */}
      <path d="M-62 118c-22 6-36 20-38 38 40 34 72 46 102 46s66-16 100-46c-2-18-18-32-42-38C44 142 22 152 0 152S-44 142-62 118Z" fill="#d7ff81" stroke={LINE} strokeWidth="4.5" />
      <path d="M-98 158c40 32 72 42 100 42s64-14 98-44c-4-10-10-18-20-24-22 28-50 42-78 42s-60-14-84-42c-10 6-14 14-16 26Z" fill="#a6d548" />
      <path d="M-26 196c-2 30-8 50-6 74M30 196c4 26 2 44 8 62" stroke={LINE} strokeWidth="5" fill="none" />
      <path d="M-26 196c-2 30-8 50-6 74M30 196c4 26 2 44 8 62" stroke="#fff" strokeWidth="2" fill="none" />
      <path d="M-120 300c16-10 26-26 30-48M112 250c4 24 2 44-4 62" stroke={LINE} strokeWidth="3" fill="none" opacity=".55" />
    </g>
  );
}

export function DesignerHead({ irises }: { irises: Ref<SVGGElement> }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* Top of the hair, behind the face */}
      <path d="M-98 20C-122-70-70-142 14-142S126-76 106 26c-4 22-10 38-20 50L-86 60Z" fill={HAIR} stroke={LINE} strokeWidth="4.5" />
      {/* Ear */}
      <path d="M-66 2c-18-12-32 0-28 20s16 28 32 22Z" fill={SKIN} stroke={LINE} strokeWidth="4" />
      <path d="M-74 12c-8-2-12 4-8 14" stroke={SKIN_2} strokeWidth="4" fill="none" />
      {/* Face, turned towards the screen */}
      <path d="M-70-30C-74 20-64 50-44 68-22 88 6 104 24 104S62 82 74 52c8-20 10-52 6-90C40-76-40-70-70-30Z" fill={SKIN} stroke={LINE} strokeWidth="4.5" />
      <path d="M-70-34C-40-50 30-56 80-40c2 12 2 20 2 28-22-16-38-10-52-20-8 14-26 22-44 20 2 10-4 18-12 24-10-8-16-10-22-4-4 16-4 24 0 36-16-22-24-54-22-78Z" fill={SKIN_2} opacity=".8" />
      <path d="M24 104c16 0 36-18 48-48-10 18-30 34-56 36-20 2-36-8-50-16 14 14 40 28 58 28Z" fill={SKIN_2} opacity=".7" />
      <g className="lost-blush">
        <ellipse cx="-34" cy="52" rx="17" ry="8" fill="#ff8f8f" opacity=".5" />
        <ellipse cx="62" cy="48" rx="10" ry="7" fill="#ff8f8f" opacity=".5" />
        <path d="M-42 55l5-7M-33 56l5-7M58 51l4-6" stroke="#ef6f74" strokeWidth="2.4" />
      </g>

      {/* Open eyes */}
      <g className="lost-eyes-open">
        <clipPath id="lost-eye-l">
          <path d="M-42 20C-40-4-26-14-10-14S16 0 16 20C14 38 4 44-10 44S-40 38-42 20Z" />
        </clipPath>
        <clipPath id="lost-eye-r">
          <path d="M36 18C36-4 46-13 57-13S76-2 75 18C74 36 67 42 57 42S36 34 36 18Z" />
        </clipPath>
        <g className="lost-blink">
          <path d="M-42 20C-40-4-26-14-10-14S16 0 16 20C14 38 4 44-10 44S-40 38-42 20Z" fill="#fff" />
          <path d="M36 18C36-4 46-13 57-13S76-2 75 18C74 36 67 42 57 42S36 34 36 18Z" fill="#fff" />
          <g ref={irises}>
            <g clipPath="url(#lost-eye-l)">
              <g className="lost-iris lost-iris-l">
                <ellipse cx="-10" cy="17" rx="19" ry="26" fill="#123a9c" />
                <ellipse cx="-10" cy="25" rx="15" ry="17" fill="#2f8cff" />
                <ellipse cx="-10" cy="33" rx="10" ry="8" fill="#9fe3ff" />
                <ellipse cx="-10" cy="13" rx="8" ry="12" fill="#0b1b4d" />
              </g>
              <path d="M-46-16h66v14C4-8-24-8-46 8Z" fill="#2a2146" opacity=".24" />
              <g className="lost-iris lost-iris-l">
                <ellipse cx="-17" cy="4" rx="7" ry="9" fill="#fff" />
                <circle cx="0" cy="29" r="3.6" fill="#fff" />
              </g>
            </g>
            <g clipPath="url(#lost-eye-r)">
              <g className="lost-iris lost-iris-r">
                <ellipse cx="57" cy="16" rx="14" ry="25" fill="#123a9c" />
                <ellipse cx="57" cy="24" rx="11" ry="16" fill="#2f8cff" />
                <ellipse cx="57" cy="32" rx="7" ry="7" fill="#9fe3ff" />
                <ellipse cx="57" cy="12" rx="6" ry="11" fill="#0b1b4d" />
              </g>
              <path d="M32-16h48V6C70-8 46-8 32 4Z" fill="#2a2146" opacity=".24" />
              <g className="lost-iris lost-iris-r">
                <ellipse cx="52" cy="4" rx="5" ry="8" fill="#fff" />
                <circle cx="64" cy="27" r="3" fill="#fff" />
              </g>
            </g>
          </g>
          {/* Lashes */}
          <path d="M-50 20C-46-6-30-20-10-20 6-20 17-10 20 8 12-6 2-11-10-11-26-11-38-4-42 20l-6-2-8-8Z" fill={LINE} />
          <path d="M33 10C34-8 44-19 57-19s23 11 24 27l6 2-9 6C76-2 68-10 57-10S38-4 33 10Z" fill={LINE} />
          <path d="M-28 45c12 4 24 3 32-2M46 43c8 3 14 2 20-2" stroke={LINE} strokeWidth="2.6" fill="none" />
        </g>
      </g>
      {/* Eyes shut with joy */}
      <g className="lost-eyes-happy" stroke={LINE} strokeWidth="6.5" fill="none">
        <path d="M-42 26C-32 2 2 0 14 24" />
        <path d="M37 24C44 4 68 2 76 22" />
      </g>

      {/* Nose */}
      <path d="M40 46l5 7-7 2" stroke={LINE} strokeWidth="2.8" fill="none" />
      {/* Mouths */}
      <path className="lost-mouth-focus" d="M14 74c8 5 18 4 26-2" stroke={LINE} strokeWidth="4" fill="none" />
      <g className="lost-mouth-shock">
        <path d="M14 66c10-6 24-5 30 2 3 12-4 24-14 24S10 80 14 66Z" fill="#8c2740" stroke={LINE} strokeWidth="4" />
        <path d="M20 84c4-6 14-7 19-2-2 6-6 10-10 10-4-1-7-4-9-8Z" fill="#ff8d8d" />
      </g>
      <g className="lost-mouth-happy">
        <path d="M6 64c14 6 32 5 44-2 0 20-10 32-22 32S8 82 6 64Z" fill="#8c2740" stroke={LINE} strokeWidth="4" />
        <path d="M10 68c12 4 26 3 37-2l-2 8c-10 3-22 4-33 1Z" fill="#fff" />
        <path d="M16 84c6-6 18-7 26-1-4 7-9 11-14 11-5-1-9-5-12-10Z" fill="#ff8d8d" />
      </g>
      {/* Brows */}
      <g className="lost-brows" stroke={LINE} strokeWidth="6" fill="none">
        <path className="lost-brow-l" d="M-44-32c10-10 26-13 42-7" />
        <path className="lost-brow-r" d="M42-38c10-5 24-4 32 4" />
      </g>

      {/* Fringe */}
      <g className="lost-fringe">
        <path
          d="M-96 30C-112-48-82-118 0-124S116-72 104 22C98 8 92-4 90-20c-2 14-8 24-16 32 0-20-4-36-14-52 0 16-6 30-16 42-2-18-8-34-20-48-4 24-18 44-38 58 2-14 0-26-4-36-10 20-24 34-44 42-4 24-8 34-16 46-10-8-16-20-18-34Z"
          fill={HAIR}
          stroke={LINE}
          strokeWidth="4.5"
        />
        <path d="M-90 2C-94-50-64-104 0-112c50-4 92 24 98 84-22-34-56-52-96-50C-40-76-74-44-90 2Z" fill={HAIR_2} />
        <path d="M-74-34c16-34 42-50 72-54l6 12-16-2 6 14-22-4 2 14-20-2-2 16-14-4-12 16ZM22-88c30 2 50 18 60 40l-14-8 2 14-18-14v14L36-60l-4 12-10-18Z" fill={HAIR_3} />
        <path d="M-10-122C-6-148 10-160 30-158 18-150 14-140 16-126" fill={HAIR} stroke={LINE} strokeWidth="4.5" />
      </g>

      {/* Headphones */}
      <path d="M-88 6C-104-84-50-152 20-152c46 0 78 24 92 62" stroke={LINE} strokeWidth="19" fill="none" />
      <path d="M-88 6C-104-84-50-152 20-152c46 0 78 24 92 62" stroke="#d7ff81" strokeWidth="11" fill="none" />
      <path d="M-84-34C-78-100-34-142 18-147" stroke="#f6ffe0" strokeWidth="4" fill="none" />
      <rect x="-114" y="-14" width="42" height="72" rx="19" fill="#d7ff81" stroke={LINE} strokeWidth="4.5" transform="rotate(-6 -93 22)" />
      <rect x="-114" y="-10" width="17" height="64" rx="8" fill="#a6d548" transform="rotate(-6 -93 22)" />
      <path d="M-84 2c4 12 4 26 2 38" stroke="#fff" strokeWidth="4" fill="none" />

      {/* A drop of sweat for when things go wrong */}
      <path className="lost-sweat" d="M104-64c12 18 16 26 16 34a14 14 0 0 1-28 0c0-8 4-16 12-34Z" fill="#a9e2ff" stroke={LINE} strokeWidth="3.5" />
    </g>
  );
}

/** The drawing arm. Sits in front of the desk; the pen tip is at (262, 356). */
export function DesignerArm() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* The fill runs up into the shoulder; the ink line stops short, so arm and body read as one. */}
      <path d="M92 176c44 6 68 62 82 118 6 18 20 28 42 34l-10 44c-50 4-94-10-112-40-20-36-28-112-2-156Z" fill={CLOTH} />
      <path d="M92 330c22 32 68 44 114 42l4-16c-46 0-84-18-98-62-8-26-10-54-8-82-20 34-24 84-12 118Z" fill={CLOTH_2} />
      <path d="M150 214c10 24 18 52 24 80 6 18 20 28 42 34l-10 44c-50 4-94-10-112-40-14-26-20-66-16-102" fill="none" stroke={LINE} strokeWidth="4.5" />
      <path d="M208 324l16 4-10 48-16-2Z" fill="#d7ff81" stroke={LINE} strokeWidth="4" />
      <path d="M222 330c16-8 34-8 46 2 8 6 10 14 6 20l-14 2c0 10-8 18-20 20-10 2-20 2-26 0Z" fill={SKIN} stroke={LINE} strokeWidth="4" />
      <path d="M240 352c8-2 16-2 22 2M238 363c6 0 12 0 18-2" stroke={LINE} strokeWidth="2.6" fill="none" />
      <path d="M262 362L304 278" stroke={LINE} strokeWidth="11" />
      <path d="M264 358L304 278" stroke="#fff" strokeWidth="5.5" />
      <path d="M262 340c8-2 14 2 14 8s-8 8-16 6Z" fill={SKIN} stroke={LINE} strokeWidth="3.5" />
    </g>
  );
}
