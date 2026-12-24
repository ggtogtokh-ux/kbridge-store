/** Small QR encoder: bytes, error correction level L, versions 1–20 (up to 858 characters). Returns rows of dark/light. */
// [codewords for error correction per block, blocks of group 1, data per block, blocks of group 2 (one more data byte each)]
const L: [number, number, number, number][] = [
  [7, 1, 19, 0], [10, 1, 34, 0], [15, 1, 55, 0], [20, 1, 80, 0], [26, 1, 108, 0], [18, 2, 68, 0], [20, 2, 78, 0], [24, 2, 97, 0], [30, 2, 116, 0], [18, 2, 68, 2],
  [20, 4, 81, 0], [24, 2, 92, 2], [26, 4, 107, 0], [30, 3, 115, 1], [22, 5, 87, 1], [24, 5, 98, 1], [28, 1, 107, 5], [30, 5, 120, 1], [28, 3, 113, 4], [28, 3, 107, 5],
];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function ecc(data: number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) { const g = [...gen, 0]; gen.forEach((c, j) => { g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const rem = new Array<number>(n).fill(0);
  for (const b of data) { const f = b ^ rem.shift()!; rem.push(0); for (let j = 0; j < n; j++) rem[j] ^= mul(gen[j + 1], f); }
  return rem;
}
const bch = (v: number, poly: number, len: number) => { let r = v << len; for (let i = 31; i >= len; i--) if ((r >> i) & 1) r ^= poly << (i - len); return (v << len) | r; };

export function qrMatrix(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  const v = L.findIndex(([, a, d, b], i) => bytes.length + (i < 9 ? 2 : 3) <= a * d + b * (d + 1)) + 1;
  if (!v) return null;
  const [ec, g1, dl, g2] = L[v - 1], total = g1 * dl + g2 * (dl + 1);

  // bits: mode, length, data, padding
  const bits: number[] = [];
  const put = (n: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; data.length < total; i++) data.push(i % 2 ? 0x11 : 0xec);

  // split into blocks and interleave
  const blocks: number[][] = [];
  for (let i = 0, at = 0; i < g1 + g2; i++) { const n = i < g1 ? dl : dl + 1; blocks.push(data.slice(at, at + n)); at += n; }
  const codes = blocks.map((b) => ecc(b, ec)), out: number[] = [];
  for (let i = 0; i <= dl; i++) blocks.forEach((b) => { if (i < b.length) out.push(b[i]); });
  for (let i = 0; i < ec; i++) codes.forEach((c) => out.push(c[i]));

  const n = v * 4 + 17;
  const m: (boolean | null)[][] = Array.from({ length: n }, () => new Array<boolean | null>(n).fill(null));
  const finder = (r: number, c: number) => {
    for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) {
      if (r + i < 0 || r + i >= n || c + j < 0 || c + j >= n) continue;
      const d = Math.max(Math.abs(i - 3), Math.abs(j - 3)); m[r + i][c + j] = d !== 2 && d < 4;
    }
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  if (v > 1) {
    const cnt = Math.floor(v / 7) + 2, step = Math.ceil((n - 13) / (cnt * 2 - 2)) * 2, pos = [6];
    for (let p = n - 7; pos.length < cnt; p -= step) pos.splice(1, 0, p);
    for (const r of pos) for (const c of pos) {
      if (m[r][c] !== null) continue;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) m[r + i][c + j] = Math.max(Math.abs(i), Math.abs(j)) !== 1;
    }
  }
  for (let i = 8; i < n - 8; i++) { m[6][i] ??= i % 2 === 0; m[i][6] ??= i % 2 === 0; }
  // format (level L = 01, mask 0) and version
  const fmt = bch(0b01000, 0x537, 10) ^ 0x5412, fb = (i: number) => ((fmt >> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    if (i < 6) m[i][8] = fb(i); else if (i < 8) m[i + 1][8] = fb(i); else m[n - 15 + i][8] = fb(i);
    if (i < 8) m[8][n - 1 - i] = fb(i); else if (i < 9) m[8][7] = fb(i); else m[8][14 - i] = fb(i);
  }
  m[n - 8][8] = true;
  if (v >= 7) { const ver = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = ((ver >> i) & 1) === 1, r = Math.floor(i / 3), c = (i % 3) + n - 11; m[r][c] = b; m[c][r] = b; } }
  // data, zigzag from the bottom right, mask 0
  let k = 0;
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const cc of [c, c - 1]) if (m[r][cc] === null) { const bit = k < out.length * 8 && ((out[k >> 3] >> (7 - (k & 7))) & 1) === 1; k++; m[r][cc] = bit !== ((r + cc) % 2 === 0); }
    }
  }
  return m as boolean[][];
}
