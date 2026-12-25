// Draws one kind of QR code (version 5, medium error correction), which fits every Kaspa address.
export function qr(textIn) {
  const N = 37, data = new TextEncoder().encode(textIn); if (data.length > 84) throw new Error('Too long');
  const bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(data.length, 8); for (const b of data) put(b, 8); put(0, Math.min(4, 688 - bits.length)); while (bits.length % 8) bits.push(0);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; words.length < 86; i++) words.push(i % 2 ? 0x11 : 0xec);
  const exp = [1], log = []; for (let i = 1; i < 255; i++) { const x = exp[i - 1] * 2; exp[i] = x > 255 ? x ^ 0x11d : x; } exp.forEach((v, i) => { log[v] = i; });
  const mul = (a, b) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
  let gen = [1]; for (let i = 0; i < 24; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, exp[i]); }); gen = g; }
  const ec = (d) => { const r = [...d, ...new Array(24).fill(0)]; for (let i = 0; i < d.length; i++) { const f = r[i]; if (f) gen.forEach((g, j) => { r[i + j] ^= mul(g, f); }); } return r.slice(d.length); };
  const a = words.slice(0, 43), b = words.slice(43), ea = ec(a), eb = ec(b), out = []; for (let i = 0; i < 43; i++) out.push(a[i], b[i]); for (let i = 0; i < 24; i++) out.push(ea[i], eb[i]);
  const stream = out.flatMap((w) => Array.from({ length: 8 }, (_, i) => (w >> (7 - i)) & 1));
  const m = Array.from({ length: N }, () => new Array(N).fill(null)), set = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = v; };
  const eye = (r, c) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const e = Math.max(Math.abs(y - 3), Math.abs(x - 3)); set(r + y, c + x, e !== 2 && e < 4 ? 1 : 0); } };
  eye(0, 0); eye(0, N - 7); eye(N - 7, 0); for (let i = 8; i < N - 8; i++) { m[6][i] = m[i][6] = i % 2 ? 0 : 1; }
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) m[30 + y][30 + x] = Math.max(Math.abs(y), Math.abs(x)) === 1 ? 0 : 1;
  const F = 0b101111001111100 , f = (i) => (F >> i) & 1; // medium correction, mask 2
  for (let i = 0; i < 15; i++) { if (i < 6) m[i][8] = f(i); else if (i < 8) m[i + 1][8] = f(i); else m[N - 15 + i][8] = f(i); if (i < 8) m[8][N - 1 - i] = f(i); else if (i < 9) m[8][7] = f(i); else m[8][14 - i] = f(i); } m[N - 8][8] = 1;
  let k = 0; for (let c = N - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; for (const x of [c, c - 1]) if (m[r][x] === null) m[r][x] = (stream[k++] || 0) ^ (x % 3 === 0 ? 1 : 0); } }
  return m;
}
