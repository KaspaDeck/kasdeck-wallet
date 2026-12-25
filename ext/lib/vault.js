// The recovery phrase, encrypted with the password. scrypt makes guessing slow; AES-256-GCM notices any change.
import { scrypt } from '../vendor/noble-hashes/scrypt.js';
import { hex, text, unhex } from './bytes.js';
const COST = { N: 2 ** 17, r: 8, p: 1, dkLen: 32 }, LABEL = text('kasdeck-wallet-1');
async function keyFrom(password, salt) {
  const raw = scrypt(text(String(password).normalize('NFKC')), salt, COST);
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); raw.fill(0); return k;
}
export async function seal(secret, password) {
  const salt = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: LABEL }, await keyFrom(password, salt), text(secret));
  return { v: 1, salt: hex(salt), iv: hex(iv), box: hex(new Uint8Array(box)) };
}
export async function open(v, password) {
  if (v?.v !== 1) throw new Error('This wallet file is from another version.');
  const k = await keyFrom(password, unhex(v.salt));
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(v.iv), additionalData: LABEL }, k, unhex(v.box))); } catch { throw new Error('Wrong password.'); }
}
