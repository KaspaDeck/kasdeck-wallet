# KRON trading kit

Copied into this site so its code cannot change without us choosing to update it. Loaded only when someone trades a KRON coin directly.

- `kit.js`: `@kronsdk/kron-sdk` 0.22.1 `dist/index.js` (npm sha512 `5kLEvmwGrr5Bk3oQ9HICogqAfpzinOX60+tCJI1f7LpXY2fDAReZIfVHNvtxe+dppad9gEWBalWDUUSVWcI5qQ==`), MIT licence. Only change: its two `@noble/hashes/blake3.js` imports point at `./blake3.js`.
- `kaspa.js`, `kaspa.wasm.gz`: the Kaspa WASM SDK from the same package (`vendor/kaspa`), ISC licence, the second one gzipped
- `blake3.js`, `blake2.js`, `_blake.js`, `_md.js`, `_u64.js`, `utils.js`: `@noble/hashes` 2.2.0, MIT licence, unchanged

Read the new version's changes before updating it. These files handle what users sign.
