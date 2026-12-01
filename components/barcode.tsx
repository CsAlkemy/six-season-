/**
 * Code 128 bars and spaces for symbol values 0–106, as module widths (bar first). Every symbol is 11 modules wide;
 * 106, the stop, is 13 with its closing bar.
 */
const PATTERNS = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 " +
  "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 " +
  "232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 " +
  "313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 " +
  "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 " +
  "114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112"
).split(" ");
const START_B = 104;
const STOP = 106;

/** Module widths for `text` in Code 128 set B (printable ASCII: letters, digits, "-"), with its check symbol. */
export function code128(text: string): number[] {
  const values = [START_B, ...Array.from(text, (c) => c.charCodeAt(0) - 32).filter((v) => v >= 0 && v < 95)];
  // The start symbol weighs 1, then each character its position.
  const check = values.reduce((sum, v, i) => sum + v * Math.max(i, 1), 0) % 103;
  return [...values, check, STOP].flatMap((v) => Array.from(PATTERNS[v]!, Number));
}

/**
 * A Code 128 barcode as crisp vector bars, `module` mm per narrowest bar. 0.3 mm reads easily off a laser or inkjet
 * page; the 10-module quiet zone either side (3 mm at that size) is left to the caller's padding.
 */
export function Barcode({ value, module = 0.3, height = 10, className }: { value: string; module?: number; height?: number; className?: string }) {
  const widths = code128(value);
  let x = 0;
  let d = "";
  widths.forEach((w, i) => {
    if (i % 2 === 0) d += `M${x} 0h${w}v1h-${w}z`;
    x += w;
  });
  return (
    <svg viewBox={`0 0 ${x} 1`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={value} className={className} style={{ width: `${x * module}mm`, height: `${height}mm` }}>
      <path d={d} fill="#000" />
    </svg>
  );
}
