// Reads Kaspa scripts piece by piece.
import { hashHex } from './bytes.js';
export const lnum = (h) => (h ? BigInt('0x' + h.match(/../g).reverse().join('')) : 0n);
// Every piece as { op, d, at }: at is where its data starts in the text. Returns null when the script is cut short.
export function pieces(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    const op = parseInt(s.substr(i, 2), 16); let n = 0; i += 2;
    if (op >= 1 && op <= 75) n = op; else if (op >= 0x4c && op <= 0x4e) { const w = [1, 2, 4][op - 0x4c]; if (i + w * 2 > s.length) return null; n = Number(lnum(s.substr(i, w * 2))); i += w * 2; }
    if (i + n * 2 > s.length) return null;
    out.push({ op, d: s.substr(i, n * 2), at: i }); i += n * 2;
  }
  return out;
}
// The last piece of data in a signature script: for these contracts, the program itself.
export const lastPush = (s) => { const p = pieces(s)?.at(-1); return p && p.op >= 1 && p.op <= 0x4e ? p.d : ''; };
// Per-coin numbers and owners sit in pieces of these sizes. Only their contents are left out; every instruction and every other
// piece counts, and a program tucked inside another one is read the same way.
const OPEN = new Set([3, 4, 5, 6, 7, 8, 32]);
export const print = (s, deep = 0) => {
  const p = pieces(s); if (!p) return '';
  return hashHex(p.map(({ op, d }) => { const n = d.length / 2; return n && OPEN.has(n) ? (n < 9 ? 'fd01' : 'fd20') : n > 10000 && deep < 2 ? 'fc' + (print(d, deep + 1) || hashHex(d)) : 'fe' + op.toString(16).padStart(2, '0') + d; }).join(''));
};
