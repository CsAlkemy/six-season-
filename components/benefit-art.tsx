/**
 * Drawings for the middle of the Benefits section when the owner hasn't uploaded a photo for it: one per starter
 * category, flat, in the store's palette, so the section never stands empty or borrows the gallery's photos.
 */

const SAP = { dark: "#6e3b1c", side: "#8a4a22", top: "#b0612c", light: "#c87a3e" };
const GLASS = { fill: "#fffaf0", edge: "#dcc6b3" };

/** Date-palm leaflets along a curved stem, as a frond. */
function Frond({ from, ctrl, to, size = 1 }: { from: [number, number]; ctrl: [number, number]; to: [number, number]; size?: number }) {
  const at = (t: number) => [
    (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * ctrl[0] + t ** 2 * to[0],
    (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * ctrl[1] + t ** 2 * to[1],
  ];
  const slope = (t: number) => Math.atan2(2 * (1 - t) * (ctrl[1] - from[1]) + 2 * t * (to[1] - ctrl[1]), 2 * (1 - t) * (ctrl[0] - from[0]) + 2 * t * (to[0] - ctrl[0])) * (180 / Math.PI);
  const leaflets = Array.from({ length: 11 }, (_, i) => 0.18 + i * 0.075);
  return (
    <g>
      <path d={`M${from.join(" ")} Q${ctrl.join(" ")} ${to.join(" ")}`} fill="none" stroke="#4e5c3a" strokeWidth={3 * size} strokeLinecap="round" />
      {leaflets.flatMap((t, i) => {
        const [x, y] = at(t);
        const angle = slope(t);
        const length = (30 - i * 1.6) * size;
        return [1, -1].map((side) => (
          <ellipse
            key={`${i}${side}`}
            cx={x}
            cy={y}
            rx={length}
            ry={3.6 * size}
            fill={side === 1 ? "#64744a" : "#7a8b5c"}
            transform={`rotate(${angle + side * 38} ${x} ${y}) translate(${length - 2} 0)`}
          />
        ));
      })}
    </g>
  );
}

/** A round cake of patali, its side darker than its top. */
function Cake({ x, y, rx, ry, depth }: { x: number; y: number; rx: number; ry: number; depth: number }) {
  return (
    <g>
      <path d={`M${x - rx} ${y} v${depth} a${rx} ${ry} 0 0 0 ${rx * 2} 0 v-${depth}`} fill={SAP.side} />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={SAP.top} />
      <ellipse cx={x - rx * 0.1} cy={y - ry * 0.1} rx={rx * 0.72} ry={ry * 0.62} fill={SAP.light} opacity={0.55} />
      <path d={`M${x - rx * 0.5} ${y + ry * 0.15} q${rx * 0.25} ${-ry * 0.5} ${rx * 0.55} ${-ry * 0.1}`} fill="none" stroke={SAP.dark} strokeOpacity={0.35} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

function Gur() {
  return (
    <>
      <Frond from={[66, 170]} ctrl={[102, 96]} to={[182, 64]} size={0.88} />
      <Cake x={116} y={168} rx={64} ry={19} depth={16} />
      <Cake x={126} y={136} rx={48} ry={14} depth={14} />
      {/* A broken piece in front. */}
      <path d="M40 196 l22 -13 l24 6 l-3 9 z" fill={SAP.top} />
      <path d="M40 196 l43 2 l-3 9 l-37 -3 z" fill={SAP.side} />
      <circle cx="96" cy="204" r="2.4" fill={SAP.top} />
      <circle cx="104" cy="199" r="1.6" fill={SAP.light} />
    </>
  );
}

function Ghee() {
  const grains = [[100, 132], [118, 150], [140, 128], [152, 160], [96, 168], [132, 176], [110, 186], [150, 188], [124, 120], [88, 148]];
  return (
    <>
      <defs>
        <clipPath id="ghee-jar">
          <path d="M72 96q0-12 12-14h72q12 2 12 14v80q0 22-22 22h-52q-22 0-22-22z" />
        </clipPath>
      </defs>
      <path d="M72 96q0-12 12-14h72q12 2 12 14v80q0 22-22 22h-52q-22 0-22-22z" fill={GLASS.fill} stroke={GLASS.edge} strokeWidth="3" />
      <g clipPath="url(#ghee-jar)">
        <path d="M60 116q30-8 60 0t60 0v100h-120z" fill="#f2cf6b" />
        <path d="M60 116q30-8 60 0t60 0v8q-30 8-60 0t-60 0z" fill="#f8de8f" />
        {grains.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.4 : 1.7} fill="#d9a21b" opacity={0.55} />)}
      </g>
      <path d="M84 104v76" stroke="#ffffff" strokeOpacity={0.7} strokeWidth="5" strokeLinecap="round" />
      {/* Lid and its tie. */}
      <rect x="78" y="58" width="84" height="24" rx="7" fill="#6e4a35" />
      <rect x="78" y="58" width="84" height="7" rx="3.5" fill="#8a5f45" />
      <rect x="74" y="80" width="92" height="8" rx="4" fill="#d9a21b" />
      <rect x="92" y="140" width="56" height="30" rx="6" fill="#fdf5dc" />
      <path d="M112 160c0-7 6-12 16-12-1 9-7 13-16 12zM112 160l9-7" fill="#7a8b5c" stroke="#64744a" strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

/** A sprig of mustard: small four-petal flowers up a stem. */
function Mustard() {
  const flowers: [number, number, number][] = [[54, 104, 1], [68, 92, 0.9], [44, 122, 0.85], [62, 120, 0.8], [76, 108, 0.75], [50, 88, 0.7]];
  return (
    <g>
      <path d="M58 206q-6-50 4-100M60 160q-16-10-18-34M62 140q12-12 14-30" fill="none" stroke="#64744a" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M58 186q-20-4-24-22 16 2 24 22z" fill="#7a8b5c" />
      {flowers.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          {[0, 90, 180, 270].map((r) => <ellipse key={r} cx="0" cy="-6" rx="4.2" ry="6" fill="#f2c94c" transform={`rotate(${r + 45})`} />)}
          <circle r="2.6" fill="#d9a21b" />
        </g>
      ))}
    </g>
  );
}

function Oil() {
  const bottle = "M112 82q-38 16-38 48v54q0 16 16 16h60q16 0 16-16v-54q0-32-38-48z";
  return (
    <>
      <defs>
        <clipPath id="oil-bottle">
          <path d={bottle} />
        </clipPath>
      </defs>
      <Mustard />
      <rect x="108" y="54" width="24" height="32" rx="4" fill={GLASS.fill} stroke={GLASS.edge} strokeWidth="3" />
      <rect x="104" y="40" width="32" height="18" rx="5" fill="#6e4a35" />
      <path d={bottle} fill={GLASS.fill} stroke={GLASS.edge} strokeWidth="3" />
      <g clipPath="url(#oil-bottle)">
        <rect x="60" y="112" width="130" height="100" fill="#d9a21b" />
        <rect x="60" y="112" width="130" height="7" fill="#f2c94c" />
      </g>
      <path d="M88 128v52" stroke="#ffffff" strokeOpacity={0.6} strokeWidth="5" strokeLinecap="round" />
      <rect x="96" y="140" width="56" height="28" rx="6" fill="#fdf5dc" />
      <path d="M124 146c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z" fill="#d9a21b" />
      <path d="M190 150c7 9 10 13 10 17a10 10 0 0 1-20 0c0-4 3-8 10-17z" fill="#d9a21b" />
      <circle cx="186" cy="168" r="2.6" fill="#f8de8f" />
    </>
  );
}

/** One egg, a little narrower at the top. */
function Egg({ x, y, tilt, fill }: { x: number; y: number; tilt: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <path d="M0 -36c16 0 26 22 26 38S15 30 0 30-26 18-26 2 -16-36 0-36z" fill={fill} />
      <ellipse cx="-9" cy="-14" rx="5" ry="9" fill="#ffffff" opacity={0.45} transform="rotate(18 -9 -14)" />
    </g>
  );
}

function Eggs() {
  const twigs = ["M44 170q76 30 152 0", "M48 182q72 24 144 -2", "M58 192q62 16 124 -2", "M40 164q40 -8 70 6", "M130 168q34 -16 72 -4"];
  return (
    <>
      <ellipse cx="120" cy="176" rx="80" ry="28" fill="#a3836a" />
      <ellipse cx="120" cy="162" rx="64" ry="17" fill="#5a3a28" />
      <Egg x={120} y={128} tilt={-4} fill="#e9c9a6" />
      <Egg x={88} y={142} tilt={-16} fill="#f1e9e0" />
      <Egg x={152} y={144} tilt={14} fill="#d9b08c" />
      <path d="M48 160q72 26 144 0q0 30-72 36t-72-36z" fill="#a3836a" />
      {twigs.map((d, i) => <path key={i} d={d} fill="none" stroke={i % 2 ? "#6e4a35" : "#8a6a52"} strokeWidth="2.4" strokeLinecap="round" />)}
    </>
  );
}

const ART: Record<string, () => React.JSX.Element> = { gur: Gur, ghee: Ghee, "mustard-oil": Oil, eggs: Eggs };

/** True when there's a drawing for this category. */
export const hasBenefitArt = (category: string | undefined) => Boolean(category && ART[category]);

export function BenefitArt({ category, className }: { category: string; className?: string }) {
  const Art = ART[category];
  if (!Art) return null;
  return (
    <svg viewBox="22 26 200 200" aria-hidden className={className}>
      <Art />
    </svg>
  );
}
