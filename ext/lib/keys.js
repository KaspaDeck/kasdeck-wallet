// Recovery phrase, key and address. Standard BIP39 words and the usual Kaspa path, so the phrase also opens in other Kaspa wallets.
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '../vendor/scure-bip39/index.js';
import { wordlist } from '../vendor/scure-bip39/wordlists/english.js';
import { HDKey } from '../vendor/scure-bip32/index.js';
import { hex, schnorr } from './bytes.js';

export const PATH = "m/44'/111111'/0'/0/0";
// 256 bits from the computer's own secure random source (crypto.getRandomValues), written as 24 words.
export const newPhrase = () => generateMnemonic(wordlist, 256);
export const tidy = (s) => String(s || '').normalize('NFKD').toLowerCase().trim().split(/\s+/).join(' ');
export const goodPhrase = (s) => [12, 24].includes(tidy(s).split(' ').length) && validateMnemonic(tidy(s), wordlist);
export function keysOf(phrase) {
  if (!goodPhrase(phrase)) throw new Error('That recovery phrase is not valid. Check the words and their order.');
  const sk = HDKey.fromMasterSeed(mnemonicToSeedSync(tidy(phrase))).derive(PATH).privateKey, pk = schnorr.getPublicKey(sk);
  return { sk: hex(sk), pk: hex(pk), address: toAddress(pk) };
}

const ABC = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l', PRE = [...'kaspa'].map((c) => c.charCodeAt(0) & 31);
function check(v) {
  const G = [0x98f2bc8e61n, 0x79b76d99e2n, 0xf33e5fb3c4n, 0xae2eabe2a8n, 0x1e4f43e470n]; let c = 1n;
  for (const d of v) { const t = c >> 35n; c = ((c & 0x07ffffffffn) << 5n) ^ BigInt(d); for (let i = 0; i < 5; i++) if ((t >> BigInt(i)) & 1n) c ^= G[i]; }
  return c ^ 1n;
}
function regroup(data, from, to, pad) {
  let acc = 0, bits = 0; const out = [], max = (1 << to) - 1;
  for (const v of data) { acc = ((acc << from) | v) & 0xfff; bits += from; while (bits >= to) { bits -= to; out.push((acc >> bits) & max); } }
  if (pad) { if (bits) out.push((acc << (to - bits)) & max); } else if (bits >= from || ((acc << (to - bits)) & max)) return null;
  return out;
}
export function toAddress(pk, version = 0) {
  const d = regroup([version, ...pk], 8, 5, true), c = check([...PRE, 0, ...d, 0, 0, 0, 0, 0, 0, 0, 0]);
  return 'kaspa:' + [...d, ...Array.from({ length: 8 }, (_, i) => Number((c >> BigInt(5 * (7 - i))) & 31n))].map((x) => ABC[x]).join('');
}
// An address as the script money is locked to, or null when it is mistyped. Every address carries a checksum.
export function scriptOf(address) {
  const m = /^kaspa:([a-z0-9]{61,63})$/.exec(String(address || '').trim()); if (!m) return null;
  const v = [...m[1]].map((c) => ABC.indexOf(c)); if (v.includes(-1) || check([...PRE, 0, ...v]) !== 0n) return null;
  const b = regroup(v.slice(0, -8), 5, 8, false); if (!b) return null;
  const [kind, ...key] = b, k = hex(key);
  return kind === 0 && key.length === 32 ? '20' + k + 'ac' : kind === 1 && key.length === 33 ? '21' + k + 'ab' : kind === 8 && key.length === 32 ? 'aa20' + k + '87' : null;
}
