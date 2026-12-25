var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/curve/cpCurve.ts
var cpCurve_exports = {};
__export(cpCurve_exports, {
  DEFAULT_SLIPPAGE_BPS: () => DEFAULT_SLIPPAGE_BPS,
  FEE_OUT_MIN: () => FEE_OUT_MIN,
  MAX_KAS: () => MAX_KAS,
  SCALE: () => SCALE,
  cpPrice: () => cpPrice,
  cpProgress: () => cpProgress,
  cpSold: () => cpSold,
  minOutWithSlippage: () => minOutWithSlippage,
  quoteCpBuy: () => quoteCpBuy,
  quoteCpSell: () => quoteCpSell
});
var SCALE = 1000000n;
var FEE_OUT_MIN = 20000000n;
var padFee = (f) => f > FEE_OUT_MIN ? f : FEE_OUT_MIN;
var MAX_KAS = 900000000000000n;
var ceilDiv = (a, b) => (a + b - 1n) / b;
var DEFAULT_SLIPPAGE_BPS = 100;
var minOutWithSlippage = (out, bps) => out - out * BigInt(Math.min(1e4, Math.max(0, Math.round(bps)))) / 10000n;
var devFundFeeOf = (s, base) => s.devFundBps && s.devFundBps > 0n ? padFee(base * s.devFundBps / 10000n) : 0n;
function quoteCpBuy(s, kasInSompi) {
  const ki = kasInSompi / SCALE;
  const kasIn = ki * SCALE;
  if (kasIn <= 0n) return null;
  const newRealKas = s.realKas + kasIn;
  if (newRealKas > MAX_KAS) return null;
  const ru = s.realKas / SCALE;
  const K = (s.vKas + ru) * s.tokenReserve;
  const newToken = ceilDiv(K, s.vKas + ru + ki);
  const tokenOut = s.tokenReserve - newToken;
  if (tokenOut <= 0n) return null;
  const creatorFee = padFee(kasIn * s.creatorFeeBps / 10000n);
  const platformFee = padFee(kasIn * s.platformFeeBps / 10000n);
  const devFundFee = devFundFeeOf(s, kasIn);
  const fee = creatorFee + platformFee + devFundFee;
  return { kasIn, tokenOut, creatorFee, platformFee, devFundFee, fee, total: kasIn + fee, newRealKas, newTokenReserve: newToken };
}
function quoteCpSell(s, tokenIn) {
  if (tokenIn <= 0n) return null;
  const ru = s.realKas / SCALE;
  const K = (s.vKas + ru) * s.tokenReserve;
  const newToken = s.tokenReserve + tokenIn;
  const minKasUnits = ceilDiv(K, newToken) - s.vKas;
  const newKasUnits = minKasUnits < 0n ? 0n : minKasUnits;
  const kasOutUnits = ru - newKasUnits;
  if (kasOutUnits <= 0n) return null;
  const kasOut = kasOutUnits * SCALE;
  const creatorFee = padFee(kasOut * s.creatorFeeBps / 10000n);
  const platformFee = padFee(kasOut * s.platformFeeBps / 10000n);
  const devFundFee = devFundFeeOf(s, kasOut);
  const fee = creatorFee + platformFee + devFundFee;
  if (kasOut - fee <= 0n) return null;
  return { tokenIn, kasOut, creatorFee, platformFee, devFundFee, fee, net: kasOut - fee, newRealKas: s.realKas - kasOut, newTokenReserve: newToken };
}
function cpPrice(s) {
  if (s.tokenReserve <= 0n) return 0;
  const ru = s.realKas / SCALE;
  return Number((s.vKas + ru) * SCALE) / Number(s.tokenReserve);
}
function cpProgress(s) {
  return s.graduationKas > 0n ? Math.min(100, Number(s.realKas) / Number(s.graduationKas) * 100) : 0;
}
var cpSold = (initialInventory, tokenReserve) => initialInventory - tokenReserve;

// src/native/sigscript.ts
var sigscript_exports = {};
__export(sigscript_exports, {
  SigScriptBuilder: () => SigScriptBuilder,
  int8LE: () => int8LE
});
function int8LE(v) {
  const out = new Uint8Array(8);
  let x = BigInt.asUintN(64, v);
  for (let i = 0; i < 8; i++) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}
var concat = (parts) => {
  const len = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
var SigScriptBuilder = class {
  sb;
  constructor(k) {
    this.sb = new k.ScriptBuilder({ flags: { covenantsEnabled: true } });
  }
  /** int scalar (minimal CScriptNum). */
  int(v) {
    this.sb.addI64(v);
    return this;
  }
  /** bool scalar → 1|0 via addI64 (matches push_sigscript_arg Bool). */
  bool(b) {
    this.sb.addI64(b ? 1n : 0n);
    return this;
  }
  /** single byte → addData([b]). */
  byte(b) {
    this.sb.addData(Uint8Array.of(b & 255));
    return this;
  }
  /** raw bytes (byte[N], pubkey, sig, byte[]) → addData. */
  data(bytes) {
    this.sb.addData(bytes);
    return this;
  }
  /** a column of N values pushed as one fixed-width-concatenated array item (encode_array_literal). */
  column(items) {
    this.sb.addData(concat(items));
    return this;
  }
  /** the entrypoint selector (branch index). Omit for single-entrypoint contracts. */
  selector(index) {
    this.sb.addI64(BigInt(index));
    return this;
  }
  /** the P2SH redeem script (pushed last; the VM pops it, hash-checks, then runs it on the arg stack). */
  redeem(script) {
    this.sb.addData(script);
    return this;
  }
  /** finalize → signature-script hex. */
  drain() {
    return this.sb.drain();
  }
};

// src/native/genesis.ts
var genesis_exports = {};
__export(genesis_exports, {
  ZERO_COVID: () => ZERO_COVID,
  bytesToCovid: () => bytesToCovid,
  covidToBytes: () => covidToBytes,
  genesisCovenantId: () => genesisCovenantId
});
var hexToBytes = (h) => Uint8Array.from((h.replace(/^0x/, "").match(/../g) ?? []).map((b) => parseInt(b, 16)));
var bytesToHex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
function genesisCovenantId(k, genesisOutpoint, authOutputs) {
  const auth = authOutputs.map((o) => ({
    index: o.index,
    // Normalize to a plain { version, script-hex } object — the form the SDK serializes to match consensus.
    // A bare hex string OR a ScriptPublicKey *instance* both yield a (different) wrong id; only this works.
    output: { value: o.value, scriptPublicKey: { version: o.scriptPublicKey.version ?? 0, script: o.scriptPublicKey.script ?? o.scriptPublicKey } }
  }));
  return k.covenantId(genesisOutpoint, auth).toString();
}
var covidToBytes = (covidHex) => hexToBytes(covidHex);
var bytesToCovid = (u8) => bytesToHex(u8);
var ZERO_COVID = "00".repeat(32);

// src/native/spend.ts
var spend_exports = {};
__export(spend_exports, {
  COVENANT_COMPUTE: () => COVENANT_COMPUTE,
  COVENANT_DUST: () => COVENANT_DUST,
  FUNDING_COMPUTE: () => FUNDING_COMPUTE,
  MIN_RELAY_FEERATE: () => MIN_RELAY_FEERATE,
  TOKEN_COMPUTE: () => TOKEN_COMPUTE,
  TX_VERSION: () => TX_VERSION,
  assembleNativeTx: () => assembleNativeTx,
  estimateNativeFee: () => estimateNativeFee,
  estimatedSerializedSize: () => estimatedSerializedSize,
  signFundingInputs: () => signFundingInputs,
  signPsktWithKey: () => signPsktWithKey,
  toPsktJson: () => toPsktJson
});

// src/native/partnerTag.ts
var partnerTag_exports = {};
__export(partnerTag_exports, {
  REF_RE: () => REF_RE,
  TAG_PREFIX: () => TAG_PREFIX,
  encodePartnerTag: () => encodePartnerTag,
  parsePartnerTag: () => parsePartnerTag
});
var REF_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/;
var TAG_PREFIX = "kron:r:";
var MAX_TAG_BYTES = TAG_PREFIX.length + 32;
var toHex = (s) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join("");
function encodePartnerTag(ref) {
  const r = String(ref ?? "").trim().toLowerCase();
  if (!REF_RE.test(r)) return "";
  return toHex(`${TAG_PREFIX}${r}`);
}
function parsePartnerTag(payloadHex) {
  const h = String(payloadHex ?? "");
  if (!h || h.length % 2 !== 0 || h.length > MAX_TAG_BYTES * 2 || !/^[0-9a-fA-F]*$/.test(h)) return null;
  const bytes = new Uint8Array(h.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  let s;
  try {
    s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  if (!s.startsWith(TAG_PREFIX)) return null;
  const ref = s.slice(TAG_PREFIX.length);
  return REF_RE.test(ref) ? ref : null;
}

// src/native/spend.ts
var TX_VERSION = 1;
var FUNDING_COMPUTE = 10;
var TOKEN_COMPUTE = 100;
var COVENANT_COMPUTE = 400;
var COVENANT_DUST = 50000000n;
var MIN_RELAY_FEERATE = 100;
var TRANSIENT_BYTE_TO_MASS_FACTOR = 4n;
var COMPUTE_MASS_LIMIT = 500000n;
var TRANSIENT_MASS_LIMIT = 1000000n;
function estimatedSerializedSize(tx) {
  const hexBytes2 = (h) => BigInt(Math.ceil(String(h ?? "").length / 2));
  let size = 2n + 8n + 8n + 8n + 20n + 8n + 32n + 8n;
  size += hexBytes2(tx.payload);
  for (const inp of tx.inputs ?? []) {
    size += 32n + 4n + 8n + 8n;
    size += hexBytes2(inp.signatureScript);
    if (TX_VERSION >= 1) size += 2n;
  }
  for (const out of tx.outputs ?? []) {
    size += 8n + 2n + 8n;
    size += hexBytes2(out.scriptPublicKey?.script ?? out.scriptPublicKey);
    if (out.covenant) size += 2n + 32n;
  }
  return size;
}
var SUBNET_ZERO = "0000000000000000000000000000000000000000";
var budgetForRole = (role) => role === "curve" || role === "pool" ? COVENANT_COMPUTE : TOKEN_COMPUTE;
function assembleNativeTx(k, opts) {
  const { spend, fundingEntries, changeAddress, networkFee, ref } = opts;
  const kk = k;
  const covInputs = spend.inputs.map(
    (ci) => new kk.TransactionInput({
      previousOutpoint: { transactionId: ci.transactionId, index: ci.index },
      signatureScript: ci.signatureScript,
      sequence: 0n,
      sigOpCount: 0,
      computeBudget: ci.computeBudget ?? budgetForRole(ci.role),
      utxo: {
        outpoint: { transactionId: ci.transactionId, index: ci.index },
        amount: ci.value,
        scriptPublicKey: ci.scriptPublicKey,
        blockDaaScore: 0n,
        isCoinbase: false
      }
    })
  );
  const fundingInputs = fundingEntries.map(
    (e) => new kk.TransactionInput({ previousOutpoint: e.outpoint, signatureScript: "", sequence: 0n, sigOpCount: 0, computeBudget: FUNDING_COMPUTE, utxo: e })
  );
  const covInValue = spend.inputs.reduce((s, ci) => s + ci.value, 0n);
  const fundingTotal = fundingEntries.reduce((s, e) => s + BigInt(e.amount), 0n);
  const totalIn = covInValue + fundingTotal;
  const covenantOut = spend.outputs.reduce((s, o) => s + o.value, 0n);
  const change = totalIn - covenantOut - networkFee;
  if (change < 0n) throw new Error(`insufficient funding: need ${covenantOut + networkFee} sompi, have ${totalIn}`);
  const outputs = spend.outputs.map(
    (o) => o.binding ? new kk.TransactionOutput(o.value, o.scriptPublicKey, new kk.CovenantBinding(o.binding.authorizingInput, new kk.Hash(o.binding.covid))) : new kk.TransactionOutput(o.value, o.scriptPublicKey)
  );
  outputs.push(new kk.TransactionOutput(change, kk.payToAddressScript(changeAddress)));
  const transaction = new kk.Transaction({
    version: TX_VERSION,
    inputs: [...covInputs, ...fundingInputs],
    outputs,
    lockTime: 0n,
    gas: 0n,
    // Partner attribution rides HERE, in the transaction itself — so it is captured whether the trade goes to
    // the sequencer or straight to a node. Recording it at relay time (the old design) meant a wallet with no
    // contention to sequence submitted direct and earned nothing. Empty string when untagged.
    payload: encodePartnerTag(ref),
    subnetworkId: SUBNET_ZERO
  });
  return {
    transaction,
    fundingInputIndexes: fundingInputs.map((_, i) => i + covInputs.length),
    totalIn,
    covenantOut,
    change
  };
}
function estimateNativeFee(k, networkId, asm, feeRateSompiPerGram) {
  const kk = k;
  const tx = asm.transaction;
  const ins = tx.inputs;
  const saved = asm.fundingInputIndexes.map((i) => ins[i].signatureScript);
  for (const i of asm.fundingInputIndexes) ins[i].signatureScript = "00".repeat(66);
  tx.inputs = ins;
  let byteMass = 2000n;
  try {
    byteMass = BigInt(kk.calculateTransactionMass(networkId, tx));
  } catch {
  }
  const ins2 = tx.inputs;
  asm.fundingInputIndexes.forEach((i, j) => ins2[i].signatureScript = saved[j]);
  tx.inputs = ins2;
  let computeGrams = 0n;
  for (const inp of tx.inputs) computeGrams += BigInt(inp.computeBudget || 0) * 100n;
  const rawTransient = estimatedSerializedSize(tx) * TRANSIENT_BYTE_TO_MASS_FACTOR;
  const normTransient = (rawTransient * COMPUTE_MASS_LIMIT + TRANSIENT_MASS_LIMIT - 1n) / TRANSIENT_MASS_LIMIT;
  const compute = byteMass + computeGrams;
  const billable = compute > normTransient ? compute : normTransient;
  const rate = BigInt(Math.max(Math.ceil(feeRateSompiPerGram), MIN_RELAY_FEERATE));
  const fee = billable * rate * 6n / 5n;
  return fee > 10000n ? fee : 10000n;
}
function signFundingInputs(k, tx, privKey, fundingInputIndexes) {
  const inputs = tx.inputs;
  for (const idx of fundingInputIndexes) {
    const sig = k.createInputSignature(tx, idx, privKey);
    inputs[idx].signatureScript = new k.ScriptBuilder().addData(sig).drain();
  }
  tx.inputs = inputs;
  return tx;
}
function toPsktJson(asm, sighashType = 1) {
  return {
    txJsonString: asm.transaction.serializeToSafeJSON(),
    signInputs: asm.fundingInputIndexes.map((index) => ({ index, sighashType }))
  };
}
function signPsktWithKey(k, txJsonString, signInputs, privKey) {
  const kk = k;
  const tx = kk.Transaction.deserializeFromSafeJSON(txJsonString);
  const inputs = tx.inputs;
  for (const { index } of signInputs) {
    const sig = kk.createInputSignature(tx, index, privKey);
    inputs[index].signatureScript = new kk.ScriptBuilder().addData(sig).drain();
  }
  tx.inputs = inputs;
  return tx.serializeToSafeJSON();
}

// src/native/covenantSelect.ts
var covenantSelect_exports = {};
__export(covenantSelect_exports, {
  COVENANT_DUST: () => COVENANT_DUST,
  carrierOf: () => carrierOf,
  carrierShortfall: () => carrierShortfall,
  continuationValue: () => continuationValue,
  normalizedCovenantId: () => normalizedCovenantId,
  selectCovenantOutpoint: () => selectCovenantOutpoint,
  selectCovenantTokenOutpoint: () => selectCovenantTokenOutpoint,
  selectCovenantTokenUtxo: () => selectCovenantTokenUtxo,
  selectCovenantUtxo: () => selectCovenantUtxo
});
var carrierShortfall = (...inputValues) => inputValues.reduce((sum, v) => sum + (v < COVENANT_DUST ? COVENANT_DUST - v : 0n), 0n);
var carrierOf = (u) => u.value ?? COVENANT_DUST;
var continuationValue = (dust, inputValue) => inputValue > dust ? inputValue : dust;
var normalizedCovenantId = (value) => {
  const text = String(value?.toString?.() ?? value ?? "").trim().toLowerCase().replace(/^0x/, "");
  return /^[0-9a-f]{64}$/.test(text) ? text : null;
};
function selectCovenantUtxo(entries, expectedCovid, expectedAmount) {
  const covid = normalizedCovenantId(expectedCovid);
  if (!covid) return null;
  const matches = entries.filter((e) => e.covenantId === covid && (expectedAmount === null || BigInt(e.amount) === expectedAmount));
  return matches.length === 1 ? matches[0] : null;
}
function selectCovenantOutpoint(entries, expectedOutpoint, expectedCovid, expectedAmount) {
  const txid = normalizedCovenantId(expectedOutpoint.transactionId);
  const covid = normalizedCovenantId(expectedCovid);
  if (!txid || !covid || !Number.isSafeInteger(expectedOutpoint.index) || expectedOutpoint.index < 0) return null;
  const matches = entries.filter((e) => normalizedCovenantId(e.outpoint?.transactionId) === txid && Number(e.outpoint?.index) === expectedOutpoint.index && e.covenantId === covid && (expectedAmount === null || BigInt(e.amount) === expectedAmount));
  return matches.length === 1 ? matches[0] : null;
}
function selectCovenantTokenUtxo(entries, expectedCovid) {
  return selectCovenantUtxo(entries, expectedCovid, null);
}
function selectCovenantTokenOutpoint(entries, expectedOutpoint, expectedCovid) {
  return selectCovenantOutpoint(entries, expectedOutpoint, expectedCovid, null);
}

// src/native/kcc20Tx.ts
var kcc20Tx_exports = {};
__export(kcc20Tx_exports, {
  IDENTIFIER: () => IDENTIFIER,
  MAX_CURVE_TRADER_TOKEN_INPUTS: () => MAX_CURVE_TRADER_TOKEN_INPUTS,
  MAX_WITNESS_IDX: () => MAX_WITNESS_IDX,
  addressPresenceOwned: () => addressPresenceOwned,
  assertTraderTokenInputs: () => assertTraderTokenInputs,
  buildKcc20Send: () => buildKcc20Send,
  covenantIdOwned: () => covenantIdOwned,
  decodeKcc20Redeem: () => decodeKcc20Redeem,
  kcc20Address: () => kcc20Address,
  kcc20Spk: () => kcc20Spk,
  kcc20SpkForState: () => kcc20SpkForState,
  materializeKcc20Script: () => materializeKcc20Script,
  pubkeyOwned: () => pubkeyOwned,
  pushKcc20StateScalar: () => pushKcc20StateScalar,
  pushKcc20States: () => pushKcc20States,
  scriptHashOwned: () => scriptHashOwned,
  transferSigScript: () => transferSigScript
});
var IDENTIFIER = { PUBKEY: 0, SCRIPT_HASH: 1, COVENANT_ID: 2, ADDRESS: 3 };
var STATE_LEN = 46;
function assertSpendableKcc20State(state) {
  const t = state.identifierType;
  if (!Number.isInteger(t) || t < IDENTIFIER.PUBKEY || t > IDENTIFIER.ADDRESS) {
    throw new Error(`kcc20 identifierType must be 0-3 (got ${t}); a successor outside this range is permanently unspendable`);
  }
  if (t === IDENTIFIER.COVENANT_ID && state.ownerIdentifier.length === 32 && state.ownerIdentifier.every((byte) => byte === 0)) {
    throw new Error("kcc20 covenant-id owner must not be all-zero: OpInputCovenantId returns the zero hash for any ordinary input, making the balance anyone-can-spend");
  }
}
function materializeKcc20Script(tpl, state) {
  const s = tpl.stateStart;
  const t = tpl.script;
  if (t[s] !== 32 || t[s + 33] !== 1 || t[s + 35] !== 8 || t[s + 44] !== 1) {
    throw new Error("kcc20 template has an unexpected state layout (expected push32 owner / push1 type / push8 amount / push1 isMinter)");
  }
  if (state.ownerIdentifier.length !== 32) throw new Error("ownerIdentifier must be 32 bytes");
  if (state.amount < 0n) throw new Error("amount must be non-negative");
  assertSpendableKcc20State(state);
  const out = t.slice();
  out[s] = 32;
  out.set(state.ownerIdentifier, s + 1);
  out[s + 33] = 1;
  out[s + 34] = state.identifierType;
  out[s + 35] = 8;
  out.set(int8LE(state.amount), s + 36);
  out[s + 44] = 1;
  out[s + 45] = state.isMinter ? 1 : 0;
  return out;
}
var MAX_CURVE_TRADER_TOKEN_INPUTS = 2;
function assertTraderTokenInputs(tpl, count, builder, massCap = Infinity) {
  const kcc20Max = tpl.maxIns - 1;
  const max = Math.min(kcc20Max, massCap);
  if (count > max) {
    const why = max < kcc20Max ? `compute mass: ${count} pieces exceed the 500k consensus cap on this covenant` : `maxIns ${tpl.maxIns}, one slot is the curve inventory / pool reserve`;
    throw new Error(`${builder}: ${count} trader token inputs exceeds the limit of ${max} per trade (${why}) \u2014 consolidate first, or split across trades`);
  }
}
function decodeKcc20Redeem(redeem, opts = {}) {
  const hits = [];
  for (let s2 = 0; s2 + STATE_LEN <= redeem.length; s2++) {
    if (redeem[s2] === 32 && redeem[s2 + 33] === 1 && redeem[s2 + 34] <= 3 && redeem[s2 + 35] === 8 && redeem[s2 + 44] === 1 && redeem[s2 + 45] <= 1) hits.push(s2);
  }
  if (hits.length !== 1) throw new Error(`could not locate the kcc20 state region in the redeem script (${hits.length} candidate offsets) \u2014 is this a kcc20 token UTXO?`);
  const s = hits[0];
  let amount = 0n;
  for (let i = 7; i >= 0; i--) amount = amount << 8n | BigInt(redeem[s + 36 + i]);
  return {
    template: { script: redeem.slice(), stateStart: s, maxIns: opts.maxIns ?? 4, maxOuts: opts.maxOuts ?? 4 },
    state: {
      ownerIdentifier: redeem.slice(s + 1, s + 33),
      identifierType: redeem[s + 34],
      amount,
      isMinter: redeem[s + 45] === 1
    }
  };
}
var kcc20Spk = (k, redeem) => k.payToScriptHashScript(redeem);
var kcc20SpkForState = (k, tpl, state) => kcc20Spk(k, materializeKcc20Script(tpl, state));
function kcc20Address(k, tpl, state, network) {
  return k.addressFromScriptPublicKey(kcc20SpkForState(k, tpl, state), network)?.toString() ?? "";
}
var covenantIdOwned = (covid32, amount, isMinter = false) => ({
  ownerIdentifier: covid32,
  identifierType: IDENTIFIER.COVENANT_ID,
  amount,
  isMinter
});
var pubkeyOwned = (pubkey32, amount) => ({
  ownerIdentifier: pubkey32,
  identifierType: IDENTIFIER.PUBKEY,
  amount,
  isMinter: false
});
var scriptHashOwned = (hash32, amount) => ({
  ownerIdentifier: hash32,
  identifierType: IDENTIFIER.SCRIPT_HASH,
  amount,
  isMinter: false
});
var addressPresenceOwned = (pubkey32, amount) => ({
  ownerIdentifier: pubkey32,
  identifierType: IDENTIFIER.ADDRESS,
  amount,
  isMinter: false
});
function pushKcc20StateScalar(b, st) {
  if (st.ownerIdentifier.length !== 32) throw new Error("ownerIdentifier must be 32 bytes");
  assertSpendableKcc20State(st);
  b.data(st.ownerIdentifier).byte(st.identifierType).int(st.amount).bool(st.isMinter);
}
function pushKcc20States(b, states) {
  for (const st of states) if (st.ownerIdentifier.length !== 32) throw new Error("ownerIdentifier must be 32 bytes");
  for (const st of states) assertSpendableKcc20State(st);
  b.column(states.map((s) => s.ownerIdentifier));
  b.column(states.map((s) => Uint8Array.of(s.identifierType)));
  b.column(states.map((s) => int8LE(s.amount)));
  b.column(states.map((s) => Uint8Array.of(s.isMinter ? 1 : 0)));
}
function transferSigScript(k, redeem, newStates, witnesses, sigs = []) {
  if (newStates.length < 1) throw new Error("transfer requires at least one output state");
  const witnessBytes = encodeWitnesses(witnesses);
  const b = new SigScriptBuilder(k);
  pushKcc20States(b, newStates);
  b.column(sigs);
  b.data(witnessBytes);
  b.redeem(redeem);
  return b.drain();
}
var MAX_WITNESS_IDX = 127;
function encodeWitnesses(witnesses) {
  witnesses.forEach((w, i) => {
    if (!Number.isInteger(w) || w < 0 || w > MAX_WITNESS_IDX) {
      throw new Error(
        `witnesses[${i}] = ${w} is not a usable input index \u2014 must be an integer in [0, ${MAX_WITNESS_IDX}]. KCC-20 witness indices are single bytes and 0x80..0xff decode on-chain as negative script numbers, so an index >= 128 can never authorize an input. Check the presenceWitnessIdx you passed.`
      );
    }
  });
  return Uint8Array.from(witnesses);
}
function buildKcc20Send(k, tpl, senderTokens, recipientPubkey32, sendAmount, presenceWitnessIdx, tokenCovid, opts = {}) {
  if (senderTokens.length < 1) throw new Error("send requires at least one token UTXO");
  if (!tokenCovid) throw new Error("send requires the token covenant id (indexer token info `covenantId`) for the output bindings");
  const total = senderTokens.reduce((s, t) => s + t.state.amount, 0n);
  const change = total - sendAmount;
  if (sendAmount < 1n || change < 0n) throw new Error(`send requires 1 <= sendAmount <= ${total} (the selected UTXOs' total)`);
  const dust = opts.tokenDust ?? 50000000n;
  const owner = senderTokens[0].state.ownerIdentifier;
  const recipientOut = addressPresenceOwned(recipientPubkey32, sendAmount);
  const newStates = change >= 1n ? [recipientOut, addressPresenceOwned(owner, change)] : [recipientOut];
  const witnesses = senderTokens.map(() => presenceWitnessIdx);
  const inputs = senderTokens.map((t) => {
    const r = materializeKcc20Script(tpl, t.state);
    return { transactionId: t.transactionId, index: t.index, value: t.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "token" };
  });
  const binding = { covid: tokenCovid, authorizingInput: 0 };
  const outputs = newStates.map((st, i) => ({
    value: dust,
    scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tpl, st)),
    role: i === 0 ? "send" : "change",
    binding
  }));
  return { kind: "transfer", inputs, outputs, economics: { sendAmount, change }, covids: { tokenCovid } };
}

// src/native/curveCpTx.ts
var curveCpTx_exports = {};
__export(curveCpTx_exports, {
  SCALE: () => SCALE2,
  SELECTOR: () => SELECTOR,
  buildConsolidate: () => buildConsolidate,
  buildCpBuy: () => buildCpBuy,
  buildCpGraduate: () => buildCpGraduate,
  buildCpSell: () => buildCpSell,
  buildSplitToken: () => buildSplitToken,
  cpAddress: () => cpAddress,
  cpSpk: () => cpSpk,
  cpSpkForState: () => cpSpkForState,
  materializeCpScript: () => materializeCpScript,
  p2pkSpk: () => p2pkSpk2
});

// src/native/abiGuard.ts
var warned = /* @__PURE__ */ new Set();
var silenced = () => globalThis.KRON_SDK_SILENCE_ABI_WARNINGS === true;
function resolveRecipientBound(flag, builder, echoField) {
  if (flag === void 0 && !warned.has(builder) && !silenced()) {
    warned.add(builder);
    console.warn(
      `[kron-sdk] ${builder}: template.recipientBound is unset \u2014 building the LEGACY covenant ABI.
  Correct for legacy schemas. On a recipient-bound schema the node REJECTS the tx with
  "failed to verify the signature script: ... pick at an invalid location".
  Fix: hydrate templates with client.fetchCpTemplates() (or client.shapeCpTemplates() if you fetch
  yourself) so the flag comes from the compiler echo's \`${echoField}\`. Set recipientBound:false
  explicitly to assert a legacy schema and silence this. (All: globalThis.KRON_SDK_SILENCE_ABI_WARNINGS = true)`
    );
  }
  return flag === true;
}

// src/native/poolCpTx.ts
var poolCpTx_exports = {};
__export(poolCpTx_exports, {
  MAX_SHARES: () => MAX_SHARES,
  POOL_CP_SELECTOR: () => POOL_CP_SELECTOR,
  addMinDKas: () => addMinDKas,
  buildAddLiquidity: () => buildAddLiquidity,
  buildBindLp: () => buildBindLp,
  buildRemoveLiquidity: () => buildRemoveLiquidity,
  materializePoolCpScript: () => materializePoolCpScript,
  poolCpAddress: () => poolCpAddress,
  poolCpSpk: () => poolCpSpk,
  poolCpSpkForState: () => poolCpSpkForState,
  quoteAddLiquidity: () => quoteAddLiquidity,
  quoteAddLiquidityExact: () => quoteAddLiquidityExact,
  quotePoolCpBuy: () => quotePoolCpBuy,
  quotePoolCpSell: () => quotePoolCpSell,
  quoteRemoveLiquidity: () => quoteRemoveLiquidity,
  removeMinDShares: () => removeMinDShares,
  snapAddDKas: () => snapAddDKas,
  snapRemoveDShares: () => snapRemoveDShares
});
var POOL_CP_SELECTOR = { swapKasForToken: 0, swapTokenForKas: 1, addLiquidity: 2, removeLiquidity: 3, bindLp: 4 };
var MAX_SHARES = 10000000n;
var padFee2 = (f) => f > FEE_OUT_MIN ? f : FEE_OUT_MIN;
var ceilDiv2 = (a, b) => (a + b - 1n) / b;
var hexOf = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
function materializePoolCpScript(tpl, state) {
  const s = tpl.stateStart;
  const t = tpl.script;
  if (t[s] !== 8 || t[s + 9] !== 8 || t[s + 18] !== 32 || t[s + 51] !== 8 || t[s + 60] !== 32) {
    throw new Error("pool template has an unexpected state layout (expected kasReserve/tokenReserve/tokenCovid/totalShares/lpCovid)");
  }
  if (state.kasReserve < 0n || state.tokenReserve < 0n || state.totalShares < 0n) throw new Error("reserves/shares must be non-negative");
  if (state.tokenCovid.length !== 32) throw new Error("tokenCovid must be 32 bytes");
  if (state.lpCovid.length !== 32) throw new Error("lpCovid must be 32 bytes");
  const out = t.slice();
  out[s] = 8;
  out.set(int8LE(state.kasReserve), s + 1);
  out[s + 9] = 8;
  out.set(int8LE(state.tokenReserve), s + 10);
  out[s + 18] = 32;
  out.set(state.tokenCovid, s + 19);
  out[s + 51] = 8;
  out.set(int8LE(state.totalShares), s + 52);
  out[s + 60] = 32;
  out.set(state.lpCovid, s + 61);
  return out;
}
var poolCpSpk = (k, redeem) => k.payToScriptHashScript(redeem);
var poolCpSpkForState = (k, tpl, state) => poolCpSpk(k, materializePoolCpScript(tpl, state));
function poolCpAddress(k, tpl, state, network) {
  return k.addressFromScriptPublicKey(poolCpSpkForState(k, tpl, state), network)?.toString() ?? "";
}
var p2pkSpk = (k, pubkey) => {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
};
function retainKasUnits(kasUnits, state, p) {
  const weight = p.lpFeeBps * (state.totalShares - p.lockedShares);
  if (weight <= 0n) return 0n;
  return ceilDiv2(kasUnits * weight, 10000n * state.totalShares);
}
function quotePoolCpBuy(state, p, kasInSompi) {
  const kasInUnits = kasInSompi / SCALE;
  const kasIn = kasInUnits * SCALE;
  if (kasInUnits <= 0n) return null;
  const newKas = state.kasReserve + kasInUnits;
  const oldK = state.kasReserve * state.tokenReserve;
  const retainKas = retainKasUnits(kasInUnits, state, p);
  const effKas = newKas - retainKas;
  if (effKas <= 0n) return null;
  const newToken = ceilDiv2(oldK, effKas);
  const tokenOut = state.tokenReserve - newToken;
  if (tokenOut <= 0n) return null;
  const creatorFee = kasIn * p.creatorFeeBps / 10000n;
  const platformFee = kasIn * p.platformFeeBps / 10000n;
  const lpFee = kasIn * p.lpFeeBps / 10000n;
  const creatorFloorRent = lpFee * p.lockedShares / state.totalShares;
  const creatorOut = padFee2(creatorFee + creatorFloorRent);
  const platformOut = padFee2(platformFee);
  return { kasInUnits, kasIn, tokenOut, creatorFee, creatorFloorRent, platformFee, lpFee, creatorOut, platformOut, total: kasIn + creatorOut + platformOut, newKas, newToken };
}
function quotePoolCpSell(state, p, tokenIn) {
  if (tokenIn <= 0n) return null;
  const newToken = state.tokenReserve + tokenIn;
  const oldK = state.kasReserve * state.tokenReserve;
  const effMin = ceilDiv2(oldK, newToken);
  const budget = state.kasReserve - effMin;
  if (budget <= 0n) return null;
  const g = (x) => x + retainKasUnits(x, state, p);
  const vol = state.totalShares - p.lockedShares;
  const denom = 10000n * state.totalShares + p.lpFeeBps * vol;
  let kasOutUnits = budget * 10000n * state.totalShares / denom;
  while (kasOutUnits > 0n && g(kasOutUnits) > budget) kasOutUnits -= 1n;
  while (g(kasOutUnits + 1n) <= budget) kasOutUnits += 1n;
  const newKas = state.kasReserve - kasOutUnits;
  if (kasOutUnits <= 0n || newKas < 1n) return null;
  const kasOut = kasOutUnits * SCALE;
  const creatorFee = kasOut * p.creatorFeeBps / 10000n;
  const platformFee = kasOut * p.platformFeeBps / 10000n;
  const lpFee = kasOut * p.lpFeeBps / 10000n;
  const creatorFloorRent = lpFee * p.lockedShares / state.totalShares;
  const creatorOut = padFee2(creatorFee + creatorFloorRent);
  const platformOut = padFee2(platformFee);
  if (kasOut - creatorOut - platformOut <= 0n) return null;
  return { tokenIn, kasOutUnits, kasOut, creatorFee, creatorFloorRent, platformFee, lpFee, creatorOut, platformOut, net: kasOut - creatorOut - platformOut, newKas, newToken };
}
function addMinDKas(state) {
  return (state.kasReserve + state.totalShares - 1n) / state.totalShares;
}
function snapAddDKas(state, desiredDKas) {
  const min = addMinDKas(state);
  if (min <= 0n || desiredDKas < min) return 0n;
  return desiredDKas;
}
function quoteAddLiquidity(state, dKas) {
  if (dKas <= 0n) throw new Error("dKas must be positive");
  const dShares = state.totalShares * dKas / state.kasReserve;
  if (dShares <= 0n) throw new Error("dKas too small to mint an integer LP share (snap with snapAddDKas / addMinDKas first)");
  const dToken = (state.tokenReserve * dShares + state.totalShares - 1n) / state.totalShares;
  return { dKas, dToken, dShares, newKas: state.kasReserve + dKas, newToken: state.tokenReserve + dToken, newShares: state.totalShares + dShares };
}
function quoteAddLiquidityExact(state, maxDKas) {
  const K = state.kasReserve, T = state.tokenReserve, S = state.totalShares;
  if (K < 1n || T < 1n || S < 1n || maxDKas < 1n) return null;
  let dShares = S * maxDKas / K;
  if (dShares < 1n) return null;
  const dKas = (dShares * K + S - 1n) / S;
  dShares = S * dKas / K;
  const dToken = (T * dShares + S - 1n) / S;
  if (dToken < 1n) return null;
  return { dKas, dToken, dShares, newKas: K + dKas, newToken: T + dToken, newShares: S + dShares };
}
function removeMinDShares(state) {
  const ceilDiv3 = (a, b) => (a + b - 1n) / b;
  const minKas = ceilDiv3(state.totalShares, state.kasReserve);
  const minTok = ceilDiv3(state.totalShares, state.tokenReserve);
  return minKas < minTok ? minKas : minTok;
}
function snapRemoveDShares(state, desiredDShares, opts = {}) {
  if (desiredDShares <= 0n) return 0n;
  if (!opts.allowZeroPayout && desiredDShares < removeMinDShares(state)) return 0n;
  return desiredDShares;
}
function quoteRemoveLiquidity(state, p, dShares, opts = {}) {
  if (dShares <= 0n) throw new Error("dShares must be positive");
  if (state.totalShares - dShares < p.lockedShares) throw new Error("removal would dip below the permanently-locked floor");
  const dKas = state.kasReserve * dShares / state.totalShares;
  const dToken = state.tokenReserve * dShares / state.totalShares;
  if (dKas === 0n && dToken === 0n && !opts.allowZeroPayout) throw new Error("withdrawal too small: both payout sides round to zero");
  return { dShares, dKas, dToken, newKas: state.kasReserve - dKas, newToken: state.tokenReserve - dToken, newShares: state.totalShares - dShares };
}
function addLiquiditySig(k, redeem, dKas, dToken, dShares, poolTokenOut, poolLpOut, lpSharesOut, recipient) {
  const b = new SigScriptBuilder(k).int(dKas).int(dToken).int(dShares);
  pushKcc20StateScalar(b, poolTokenOut);
  pushKcc20StateScalar(b, poolLpOut);
  pushKcc20StateScalar(b, lpSharesOut);
  if (recipient) b.int(BigInt(recipient.witness)).data(recipient.pubkey);
  return b.selector(POOL_CP_SELECTOR.addLiquidity).redeem(redeem).drain();
}
function removeLiquiditySig(k, redeem, dShares, dKas, dToken, poolTokenOut, lpTokenOut, poolLpOut, recipient) {
  const b = new SigScriptBuilder(k).int(dShares).int(dKas).int(dToken);
  pushKcc20StateScalar(b, poolTokenOut);
  pushKcc20StateScalar(b, lpTokenOut);
  pushKcc20StateScalar(b, poolLpOut);
  if (recipient) b.int(BigInt(recipient.witness)).data(recipient.pubkey);
  return b.selector(POOL_CP_SELECTOR.removeLiquidity).redeem(redeem).drain();
}
function buildAddLiquidity(k, tpl, tokenTpl, utxo, lpInventory, poolCovid, lpDepositToken, lpPubkey, q, presenceWitnessIdx, opts) {
  if (opts?.lpBindVerified !== true) {
    throw new Error(`Refusing to build addLiquidity: pool LP-bind integrity is ${opts?.lpBindVerified === false ? "FAILED (counterfeit shares could drain your deposit)" : "UNVERIFIED"}. Await IndexerClient.assertLpBindSafe(tick), then pass the fetched verdict as opts.lpBindVerified.`);
  }
  if (lpDepositToken.state.amount !== q.dToken) throw new Error("LP deposit token UTXO must equal dToken exactly (split first)");
  resolveRecipientBound(tpl.recipientBound, "buildAddLiquidity", "poolRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < 4) throw new Error("addLiquidity on a recipient-bound schema needs presenceWitnessIdx >= 4 (past the covenant inputs)");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const { kasReserve, tokenReserve, tokenCovid, lpCovid } = utxo.state;
  if (tpl.canonicalInventoryRequired && lpInventory.amount !== MAX_SHARES - utxo.state.totalShares) {
    throw new Error("pool LP inventory must equal MAX_SHARES - totalShares");
  }
  const poolCovidHex = hexOf(poolCovid);
  const tokenCovidHex = hexOf(tokenCovid);
  const lpCovidHex = hexOf(lpCovid);
  const poolTokenOut = covenantIdOwned(poolCovid, q.newToken, false);
  const poolLpOut = covenantIdOwned(
    poolCovid,
    tpl.canonicalInventoryRequired ? MAX_SHARES - q.newShares : lpInventory.amount - q.dShares,
    false
  );
  const lpSharesOut = addressPresenceOwned(lpPubkey, q.dShares);
  const curRedeem = materializePoolCpScript(tpl, utxo.state);
  const newRedeem = materializePoolCpScript(tpl, { kasReserve: q.newKas, tokenReserve: q.newToken, tokenCovid, totalShares: q.newShares, lpCovid });
  const lpDepositRedeem = materializeKcc20Script(tokenTpl, lpDepositToken.state);
  const poolAResRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, tokenReserve, false));
  const poolLpInvRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, lpInventory.amount, false));
  const aStates = [poolTokenOut];
  const aWitnesses = [presenceWitnessIdx, 0];
  const lStates = [poolLpOut, lpSharesOut];
  const lWitnesses = [0];
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: kasReserve * SCALE, scriptPublicKey: poolCpSpk(k, curRedeem), signatureScript: addLiquiditySig(k, curRedeem, q.dKas, q.dToken, q.dShares, poolTokenOut, poolLpOut, lpSharesOut, tpl.recipientBound ? { witness: presenceWitnessIdx, pubkey: lpPubkey } : void 0), redeem: curRedeem, role: "pool" },
    { transactionId: lpDepositToken.transactionId, index: lpDepositToken.index, value: lpDepositToken.value, scriptPublicKey: kcc20Spk(k, lpDepositRedeem), signatureScript: transferSigScript(k, lpDepositRedeem, aStates, aWitnesses), redeem: lpDepositRedeem, role: "lpDeposit" },
    { transactionId: utxo.tokenUtxo.transactionId, index: utxo.tokenUtxo.index, value: utxo.tokenUtxo.value, scriptPublicKey: kcc20Spk(k, poolAResRedeem), signatureScript: transferSigScript(k, poolAResRedeem, aStates, aWitnesses), redeem: poolAResRedeem, role: "poolToken" },
    { transactionId: lpInventory.transactionId, index: lpInventory.index, value: lpInventory.value, scriptPublicKey: kcc20Spk(k, poolLpInvRedeem), signatureScript: transferSigScript(k, poolLpInvRedeem, lStates, lWitnesses), redeem: poolLpInvRedeem, role: "poolLpInventory" }
  ];
  const outputs = [
    { value: q.newKas * SCALE, scriptPublicKey: poolCpSpk(k, newRedeem), role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, utxo.tokenUtxo.value), scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolTokenOut)), role: "poolToken", binding: { covid: tokenCovidHex, authorizingInput: 2 } },
    { value: continuationValue(dust, lpInventory.value), scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolLpOut)), role: "poolLpInventory", binding: { covid: lpCovidHex, authorizingInput: 3 } },
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, lpSharesOut)), role: "lpShares", binding: { covid: lpCovidHex, authorizingInput: 3 } }
  ];
  return { kind: "addLiquidity", inputs, outputs, economics: { dKas: q.dKas, dToken: q.dToken, dShares: q.dShares, newShares: q.newShares }, covids: { poolCovid: poolCovidHex, tokenCovid: tokenCovidHex } };
}
function buildRemoveLiquidity(k, tpl, tokenTpl, utxo, lpShares, poolCovid, lpPubkey, q, presenceWitnessIdx, opts = {}) {
  if (lpShares.state.amount !== q.dShares) throw new Error("LP shares UTXO must equal dShares exactly (split first)");
  const canonical2 = !!tpl.canonicalInventoryRequired;
  resolveRecipientBound(tpl.recipientBound, "buildRemoveLiquidity", "poolRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < (canonical2 ? 4 : 3)) throw new Error("removeLiquidity on a recipient-bound schema needs presenceWitnessIdx past the covenant inputs");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const { kasReserve, tokenReserve, tokenCovid, lpCovid } = utxo.state;
  const poolCovidHex = hexOf(poolCovid);
  const tokenCovidHex = hexOf(tokenCovid);
  const lpCovidHex = hexOf(lpCovid);
  const lpInventory = opts.lpInventory;
  if (canonical2 && (!lpInventory || lpInventory.amount !== MAX_SHARES - utxo.state.totalShares)) {
    throw new Error("removeLiquidity requires the canonical pool LP inventory (pass opts.lpInventory equal to MAX_SHARES - totalShares)");
  }
  const poolTokenOut = covenantIdOwned(poolCovid, q.newToken, false);
  const lpTokenOut = addressPresenceOwned(lpPubkey, q.dToken);
  const poolLpOut = covenantIdOwned(poolCovid, canonical2 ? MAX_SHARES - q.newShares : q.dShares, false);
  const curRedeem = materializePoolCpScript(tpl, utxo.state);
  const newRedeem = materializePoolCpScript(tpl, { kasReserve: q.newKas, tokenReserve: q.newToken, tokenCovid, totalShares: q.newShares, lpCovid });
  const poolAResRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, tokenReserve, false));
  const lpSharesRedeem = materializeKcc20Script(tokenTpl, lpShares.state);
  const poolLpInvRedeem = canonical2 ? materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, lpInventory.amount, false)) : null;
  const aStates = q.dToken > 0n ? [poolTokenOut, lpTokenOut] : [poolTokenOut];
  const aWitnesses = [0];
  const lStates = [poolLpOut];
  const lWitnesses = canonical2 ? [0, presenceWitnessIdx] : [presenceWitnessIdx];
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: kasReserve * SCALE, scriptPublicKey: poolCpSpk(k, curRedeem), signatureScript: removeLiquiditySig(k, curRedeem, q.dShares, q.dKas, q.dToken, poolTokenOut, lpTokenOut, poolLpOut, tpl.recipientBound ? { witness: presenceWitnessIdx, pubkey: lpPubkey } : void 0), redeem: curRedeem, role: "pool" },
    { transactionId: utxo.tokenUtxo.transactionId, index: utxo.tokenUtxo.index, value: utxo.tokenUtxo.value, scriptPublicKey: kcc20Spk(k, poolAResRedeem), signatureScript: transferSigScript(k, poolAResRedeem, aStates, aWitnesses), redeem: poolAResRedeem, role: "poolToken" },
    ...canonical2 ? [{ transactionId: lpInventory.transactionId, index: lpInventory.index, value: lpInventory.value, scriptPublicKey: kcc20Spk(k, poolLpInvRedeem), signatureScript: transferSigScript(k, poolLpInvRedeem, lStates, lWitnesses), redeem: poolLpInvRedeem, role: "poolLpInventory" }] : [],
    { transactionId: lpShares.transactionId, index: lpShares.index, value: lpShares.value, scriptPublicKey: kcc20Spk(k, lpSharesRedeem), signatureScript: transferSigScript(k, lpSharesRedeem, lStates, lWitnesses), redeem: lpSharesRedeem, role: "lpShares" }
  ];
  const outputs = [
    { value: q.newKas * SCALE, scriptPublicKey: poolCpSpk(k, newRedeem), role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, utxo.tokenUtxo.value), scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolTokenOut)), role: "poolToken", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    // HLK-L12: the withdrawn KAS is an explicit output pinned to the LP at REMOVE_KAS_OUT=2 — AFTER the reserve
    // (output 1), so the reserve's index is unchanged and the indexer's reserve.index−1 pool pointer stays
    // correct (dKas>0 only — the HLK-L07 zero-payout burn has no KAS leg and keeps the legacy layout). Plain
    // P2PK, no covenant binding (like the fee legs).
    ...tpl.recipientBound && q.dKas > 0n ? [{ value: q.dKas * SCALE, scriptPublicKey: p2pkSpk(k, lpPubkey), role: "lpKas" }] : [],
    ...q.dToken > 0n ? [{ value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, lpTokenOut)), role: "lpToken", binding: { covid: tokenCovidHex, authorizingInput: 1 } }] : [],
    { value: canonical2 ? continuationValue(dust, lpInventory.value) : dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolLpOut)), role: "poolLpInventory", binding: { covid: lpCovidHex, authorizingInput: 2 } }
  ];
  return { kind: "removeLiquidity", inputs, outputs, economics: { dShares: q.dShares, dKas: q.dKas, dToken: q.dToken, newShares: q.newShares }, covids: { poolCovid: poolCovidHex, tokenCovid: tokenCovidHex } };
}
function buildBindLp(k, tpl, tokenTpl, utxo, poolCovid, lockedShares, opts = {}) {
  if (utxo.state.lpCovid.length !== 32 || !utxo.state.lpCovid.every((b2) => b2 === 0)) throw new Error("pool lpCovid is already bound \u2014 bindLp is one-time");
  if (lockedShares < 1n || lockedShares >= MAX_SHARES) throw new Error("lockedShares out of range");
  if (utxo.state.totalShares !== lockedShares) throw new Error("bindLp requires totalShares == lockedShares (graduation state)");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const { kasReserve, tokenReserve, tokenCovid } = utxo.state;
  const inventoryAmount = MAX_SHARES - lockedShares;
  const lpInventory = covenantIdOwned(poolCovid, inventoryAmount, false);
  const invSpk = kcc20Spk(k, materializeKcc20Script(tokenTpl, lpInventory));
  const lpCovidHex = genesisCovenantId(k, { transactionId: utxo.transactionId, index: utxo.index }, [
    { index: 1, value: dust, scriptPublicKey: invSpk }
  ]);
  const boundLp = covidToBytes(lpCovidHex);
  const curRedeem = materializePoolCpScript(tpl, utxo.state);
  const boundRedeem = materializePoolCpScript(tpl, { kasReserve, tokenReserve, tokenCovid, totalShares: lockedShares, lpCovid: boundLp });
  const poolValue = kasReserve * SCALE;
  const b = new SigScriptBuilder(k);
  pushKcc20StateScalar(b, lpInventory);
  const bindSig = b.selector(POOL_CP_SELECTOR.bindLp).redeem(curRedeem).drain();
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: poolValue, scriptPublicKey: poolCpSpk(k, curRedeem), signatureScript: bindSig, redeem: curRedeem, role: "pool" }
  ];
  const poolCovidHex = hexOf(poolCovid);
  const outputs = [
    { value: poolValue, scriptPublicKey: poolCpSpk(k, boundRedeem), role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: dust, scriptPublicKey: invSpk, role: "lpInventory", binding: { covid: lpCovidHex, authorizingInput: 0 } }
  ];
  return { kind: "bindLp", inputs, outputs, economics: { lockedShares, inventoryAmount }, covids: { poolCovid: poolCovidHex, tokenCovid: hexOf(tokenCovid) }, lpCovidHex, lpInventoryAmount: inventoryAmount };
}

// src/native/curveCpTx.ts
var SCALE2 = 1000000n;
var padFee3 = (f) => f > FEE_OUT_MIN ? f : FEE_OUT_MIN;
var SELECTOR = { init: 0, buy: 1, sell: 2, graduate: 3, initVested: 4 };
var ZERO32 = new Uint8Array(32);
var devFundLeg = (p) => p.devFundOwner && p.devFundBps != null ? { owner: p.devFundOwner, bps: p.devFundBps } : null;
function materializeCpScript(tpl, state) {
  const s = tpl.stateStart;
  const t = tpl.script;
  if (t[s] !== 1 || t[s + 2] !== 32 || t[s + 35] !== 8) {
    throw new Error("curve_cp template has an unexpected state layout (expected push1 graduated / push32 tokenCovid / push8 tokenReserve)");
  }
  if (state.tokenCovid.length !== 32) throw new Error("tokenCovid must be 32 bytes");
  if (state.tokenReserve < 0n) throw new Error("tokenReserve must be non-negative");
  const out = t.slice();
  out[s] = 1;
  out[s + 1] = state.graduated ? 1 : 0;
  out[s + 2] = 32;
  out.set(state.tokenCovid, s + 3);
  out[s + 35] = 8;
  out.set(int8LE(state.tokenReserve), s + 36);
  return out;
}
var cpSpk = (k, redeem) => k.payToScriptHashScript(redeem);
var cpSpkForState = (k, tpl, state) => cpSpk(k, materializeCpScript(tpl, state));
function cpAddress(k, tpl, state, network) {
  return k.addressFromScriptPublicKey(cpSpkForState(k, tpl, state), network)?.toString() ?? "";
}
function p2pkSpk2(k, pubkey) {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
}
function buySig(k, tpl, redeem, kasIn, tokenOut, inventoryOut, buyerOut, buyerWitness, buyerIdentifier) {
  const b = new SigScriptBuilder(k).int(kasIn).int(tokenOut);
  pushKcc20StateScalar(b, inventoryOut);
  pushKcc20StateScalar(b, buyerOut);
  if (tpl.recipientBound) b.int(BigInt(buyerWitness)).data(buyerIdentifier);
  return b.selector(SELECTOR.buy).redeem(redeem).drain();
}
function sellSig(k, tpl, redeem, tokenIn, kasOut, inventoryOut, traderChangeOut, sellerWitness, sellerIdentifier) {
  const b = new SigScriptBuilder(k).int(tokenIn).int(kasOut);
  pushKcc20StateScalar(b, inventoryOut);
  pushKcc20StateScalar(b, traderChangeOut);
  if (tpl.recipientBound) b.int(BigInt(sellerWitness)).data(sellerIdentifier);
  return b.selector(SELECTOR.sell).redeem(redeem).drain();
}
function graduateSigV2(k, redeem, pool, poolTokens) {
  const b = new SigScriptBuilder(k).int(pool.kasReserve).int(pool.tokenReserve).data(pool.tokenCovid).int(pool.totalShares).data(pool.lpCovid);
  pushKcc20StateScalar(b, poolTokens);
  return b.selector(SELECTOR.graduate).redeem(redeem).drain();
}
function buildCpBuy(k, tpl, tokenTpl, utxo, inventory, curveCovid, buyerPubkey, kasIn, tokenOut, mergeTokens = [], presenceWitnessIdx = 0, opts = {}) {
  if (utxo.state.graduated) throw new Error("curve has graduated \u2014 buys are locked");
  if (kasIn <= 0n || kasIn % SCALE2 !== 0n) throw new Error("kasIn must be a positive multiple of SCALE (0.01 KAS)");
  if (tokenOut <= 0n || tokenOut >= inventory.amount) throw new Error("invalid tokenOut");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory.amount must equal the curve's committed tokenReserve");
  if (mergeTokens.length > 0 && presenceWitnessIdx === 0) throw new Error("presenceWitnessIdx must be set to a co-present signed P2PK funding input when mergeTokens is non-empty (input 0 is the curve covenant and carries no signature)");
  assertTraderTokenInputs(tokenTpl, mergeTokens.length, "buildCpBuy", MAX_CURVE_TRADER_TOKEN_INPUTS);
  resolveRecipientBound(tpl.recipientBound, "buildCpBuy", "tradeRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < 2 + mergeTokens.length) {
    throw new Error("recipient-bound schema: presenceWitnessIdx must point at the buyer's own P2PK funding input (HLK-L04)");
  }
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const curveCovidHex = hexOf2(curveCovid);
  const tokenCovidHex = hexOf2(utxo.state.tokenCovid);
  const newKas = utxo.realKas + kasIn;
  if (newKas > MAX_KAS) throw new Error("buy exceeds the curve max raise (9,000,000 TKAS)");
  const newToken = inventory.amount - tokenOut;
  const creatorFee = kasIn * tpl.params.creatorFeeBps / 10000n;
  const platformFee = kasIn * tpl.params.platformFeeBps / 10000n;
  const devFund = devFundLeg(tpl.params);
  const devFundFee = devFund ? kasIn * devFund.bps / 10000n : 0n;
  const mergeSum = mergeTokens.reduce((s, t) => s + t.state.amount, 0n);
  const inventoryOut = covenantIdOwned(curveCovid, newToken, false);
  const buyerOut = addressPresenceOwned(buyerPubkey, tokenOut + mergeSum);
  const curRedeem = materializeCpScript(tpl, utxo.state);
  const newCurveRedeem = materializeCpScript(tpl, { graduated: false, tokenCovid: utxo.state.tokenCovid, tokenReserve: newToken });
  const invRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(curveCovid, inventory.amount, false));
  const invOutRedeem = materializeKcc20Script(tokenTpl, inventoryOut);
  const buyerRedeem = materializeKcc20Script(tokenTpl, buyerOut);
  const witnesses = [0, ...mergeTokens.map(() => presenceWitnessIdx)];
  const newStates = [inventoryOut, buyerOut];
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: utxo.realKas, scriptPublicKey: cpSpk(k, curRedeem), signatureScript: buySig(k, tpl, curRedeem, kasIn, tokenOut, inventoryOut, buyerOut, presenceWitnessIdx, buyerPubkey), redeem: curRedeem, role: "curve" },
    // inventory (covid A, C-owned) spent via kcc20 transfer; the C-owned input is authorized by the curve (input 0)
    { transactionId: inventory.transactionId, index: inventory.index, value: inventory.value, scriptPublicKey: kcc20Spk(k, invRedeem), signatureScript: transferSigScript(k, invRedeem, newStates, witnesses), redeem: invRedeem, role: "inventory" },
    ...mergeTokens.map((mt) => {
      const r = materializeKcc20Script(tokenTpl, mt.state);
      return { transactionId: mt.transactionId, index: mt.index, value: mt.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "buyerToken" };
    })
  ];
  const outputs = [
    { value: newKas, scriptPublicKey: cpSpk(k, newCurveRedeem), role: "curve", binding: { covid: curveCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, inventory.value), scriptPublicKey: kcc20Spk(k, invOutRedeem), role: "inventory", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: dust, scriptPublicKey: kcc20Spk(k, buyerRedeem), role: "recipient", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: padFee3(creatorFee), scriptPublicKey: p2pkSpk2(k, tpl.params.creatorFeeOwner), role: "creatorFee" },
    { value: padFee3(platformFee), scriptPublicKey: p2pkSpk2(k, tpl.params.platformFeeOwner), role: "platformFee" }
  ];
  if (devFund) outputs.push({ value: padFee3(devFundFee), scriptPublicKey: p2pkSpk2(k, devFund.owner), role: "devFundFee" });
  return { kind: "buy", inputs, outputs, economics: { kasIn, tokenOut, creatorFee, platformFee, devFundFee, newRealKas: newKas, newTokenReserve: newToken, merged: mergeSum }, covids: { tokenCovid: tokenCovidHex } };
}
function buildCpSell(k, tpl, tokenTpl, utxo, sellerTokens, inventory, curveCovid, traderPubkey, tokenIn, kasOut, presenceWitnessIdx, opts = {}) {
  if (utxo.state.graduated) throw new Error("curve has graduated \u2014 sells are locked");
  if (sellerTokens.length < 1) throw new Error("need at least one seller token");
  assertTraderTokenInputs(tokenTpl, sellerTokens.length, "buildCpSell", MAX_CURVE_TRADER_TOKEN_INPUTS);
  if (tokenIn <= 0n) throw new Error("tokenIn must be positive");
  if (kasOut <= 0n || kasOut % SCALE2 !== 0n || kasOut >= utxo.realKas) throw new Error("invalid kasOut \u2014 must leave at least 0.01 KAS in the curve");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory.amount must equal the curve's committed tokenReserve");
  resolveRecipientBound(tpl.recipientBound, "buildCpSell", "tradeRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < 2 + sellerTokens.length) {
    throw new Error("recipient-bound schema: presenceWitnessIdx must point at the seller's own P2PK funding input (HLK-L04)");
  }
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const curveCovidHex = hexOf2(curveCovid);
  const tokenCovidHex = hexOf2(utxo.state.tokenCovid);
  const sellerIn = sellerTokens.reduce((s, t) => s + t.state.amount, 0n);
  const change = sellerIn - tokenIn;
  if (change < 0n) throw new Error("seller inputs are less than the sell amount");
  const hasChange = change > 0n;
  const newToken = inventory.amount + tokenIn;
  const creatorFee = kasOut * tpl.params.creatorFeeBps / 10000n;
  const platformFee = kasOut * tpl.params.platformFeeBps / 10000n;
  const devFund = devFundLeg(tpl.params);
  const devFundFee = devFund ? kasOut * devFund.bps / 10000n : 0n;
  const inventoryOut = covenantIdOwned(curveCovid, newToken, false);
  const traderChangeOut = addressPresenceOwned(traderPubkey, hasChange ? change : 1n);
  const curRedeem = materializeCpScript(tpl, utxo.state);
  const newCurveRedeem = materializeCpScript(tpl, { graduated: false, tokenCovid: utxo.state.tokenCovid, tokenReserve: newToken });
  const invRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(curveCovid, inventory.amount, false));
  const invOutRedeem = materializeKcc20Script(tokenTpl, inventoryOut);
  const witnesses = [0, ...sellerTokens.map(() => presenceWitnessIdx)];
  const newStates = hasChange ? [inventoryOut, traderChangeOut] : [inventoryOut];
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: utxo.realKas, scriptPublicKey: cpSpk(k, curRedeem), signatureScript: sellSig(k, tpl, curRedeem, tokenIn, kasOut, inventoryOut, traderChangeOut, presenceWitnessIdx, traderPubkey), redeem: curRedeem, role: "curve" },
    { transactionId: inventory.transactionId, index: inventory.index, value: inventory.value, scriptPublicKey: kcc20Spk(k, invRedeem), signatureScript: transferSigScript(k, invRedeem, newStates, witnesses), redeem: invRedeem, role: "inventory" },
    ...sellerTokens.map((st) => {
      const r = materializeKcc20Script(tokenTpl, st.state);
      return { transactionId: st.transactionId, index: st.index, value: st.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "sellerToken" };
    })
  ];
  const outputs = [
    { value: utxo.realKas - kasOut, scriptPublicKey: cpSpk(k, newCurveRedeem), role: "curve", binding: { covid: curveCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, inventory.value), scriptPublicKey: kcc20Spk(k, invOutRedeem), role: "inventory", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: padFee3(creatorFee), scriptPublicKey: p2pkSpk2(k, tpl.params.creatorFeeOwner), role: "creatorFee" },
    { value: padFee3(platformFee), scriptPublicKey: p2pkSpk2(k, tpl.params.platformFeeOwner), role: "platformFee" }
  ];
  if (devFund) outputs.push({ value: padFee3(devFundFee), scriptPublicKey: p2pkSpk2(k, devFund.owner), role: "devFundFee" });
  if (hasChange) outputs.push({ value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, traderChangeOut)), role: "seller", binding: { covid: tokenCovidHex, authorizingInput: 1 } });
  return { kind: "sell", inputs, outputs, economics: { tokenIn, kasOut, change, creatorFee, platformFee, devFundFee, newRealKas: utxo.realKas - kasOut, newTokenReserve: newToken }, covids: { tokenCovid: tokenCovidHex } };
}
function buildCpGraduate(k, tpl, tokenTpl, poolTemplate, utxo, inventory, curveCovid, poolLockedShares, opts = {}) {
  if (utxo.state.graduated) throw new Error("already graduated");
  if (utxo.realKas < tpl.params.graduationKas) throw new Error("reserve has not reached the graduation target");
  if (poolLockedShares < 1n) throw new Error("poolLockedShares must be >= 1");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory.amount must equal the curve's committed tokenReserve");
  const lockedValue = opts.lockedCurveValue ?? 1000n;
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const targetPoolKas = utxo.realKas * (10000n - tpl.params.graduationFeeBps) / 10000n;
  const poolKasUnits = targetPoolKas / SCALE2;
  const poolKas = poolKasUnits * SCALE2;
  const gradFee = utxo.realKas - poolKas;
  const leftover = inventory.amount;
  const A = utxo.state.tokenCovid;
  const poolState = { kasReserve: poolKasUnits, tokenReserve: leftover, tokenCovid: A, totalShares: poolLockedShares, lpCovid: ZERO32 };
  const poolRedeem = materializePoolCpScript(poolTemplate, poolState);
  const poolSpkV = k.payToScriptHashScript(poolRedeem);
  const poolCovidHex = genesisCovenantId(k, { transactionId: utxo.transactionId, index: utxo.index }, [
    { index: 1, value: poolKas, scriptPublicKey: poolSpkV }
  ]);
  const poolCovid = covidToBytes(poolCovidHex);
  const poolTokens = covenantIdOwned(poolCovid, leftover, false);
  const poolTokenRedeem = materializeKcc20Script(tokenTpl, poolTokens);
  const curRedeem = materializeCpScript(tpl, utxo.state);
  const lockedRedeem = materializeCpScript(tpl, { graduated: true, tokenCovid: A, tokenReserve: inventory.amount });
  const invRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(curveCovid, inventory.amount, false));
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: utxo.realKas, scriptPublicKey: cpSpk(k, curRedeem), signatureScript: graduateSigV2(k, curRedeem, poolState, poolTokens), redeem: curRedeem, role: "curve" },
    { transactionId: inventory.transactionId, index: inventory.index, value: inventory.value, scriptPublicKey: kcc20Spk(k, invRedeem), signatureScript: transferSigScript(k, invRedeem, [poolTokens], [0]), redeem: invRedeem, role: "inventory" }
  ];
  const curveCovidHex = hexOf2(curveCovid);
  const tokenCovidHex = hexOf2(A);
  const outputs = [
    { value: lockedValue, scriptPublicKey: cpSpk(k, lockedRedeem), role: "curve", binding: { covid: curveCovidHex, authorizingInput: 0 } },
    { value: poolKas, scriptPublicKey: poolSpkV, role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, inventory.value), scriptPublicKey: kcc20Spk(k, poolTokenRedeem), role: "poolToken", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: padFee3(gradFee), scriptPublicKey: p2pkSpk2(k, tpl.params.platformFeeOwner), role: "gradFee" }
  ];
  return { kind: "graduate", inputs, outputs, economics: { poolKas, gradFee, leftover, poolLockedShares }, covids: { tokenCovid: hexOf2(A), poolCovid: poolCovidHex } };
}
function buildSplitToken(k, tokenTpl, sellerToken, sellAmount, presenceWitnessIdx, opts = {}) {
  if (!opts.tokenCovid) throw new Error("opts.tokenCovid is required (the token covenant id, hex) \u2014 both outputs need the KIP-20 covenant binding or the assembled tx fails on-chain");
  const change = sellerToken.state.amount - sellAmount;
  if (sellAmount <= 0n || change <= 0n) throw new Error("split requires 0 < sellAmount < the UTXO amount");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const owner = sellerToken.state.ownerIdentifier;
  const out1 = addressPresenceOwned(owner, sellAmount);
  const out2 = addressPresenceOwned(owner, change);
  const redeem = materializeKcc20Script(tokenTpl, sellerToken.state);
  const binding = opts.tokenCovid ? { covid: opts.tokenCovid, authorizingInput: 0 } : void 0;
  const inputs = [
    { transactionId: sellerToken.transactionId, index: sellerToken.index, value: sellerToken.value, scriptPublicKey: kcc20Spk(k, redeem), signatureScript: transferSigScript(k, redeem, [out1, out2], [presenceWitnessIdx]), redeem, role: "sellerToken" }
  ];
  const outputs = [
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, out1)), role: "split", binding },
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, out2)), role: "change", binding }
  ];
  return { kind: "sell", inputs, outputs, economics: { sellAmount, change }, covids: opts.tokenCovid ? { tokenCovid: opts.tokenCovid } : {} };
}
function buildConsolidate(k, tokenTpl, tokens, presenceWitnessIdx, opts = {}) {
  if (!opts.tokenCovid) throw new Error("opts.tokenCovid is required (the token covenant id, hex) \u2014 the merged output needs the KIP-20 covenant binding or the assembled tx fails on-chain");
  if (tokens.length < 2) throw new Error("consolidate needs at least 2 UTXOs");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const owner = tokens[0].state.ownerIdentifier;
  const total = tokens.reduce((s, t) => s + t.state.amount, 0n);
  const merged = addressPresenceOwned(owner, total);
  const newStates = [merged];
  const witnesses = tokens.map(() => presenceWitnessIdx);
  const inputs = tokens.map((t) => {
    const r = materializeKcc20Script(tokenTpl, t.state);
    return { transactionId: t.transactionId, index: t.index, value: t.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "token" };
  });
  const binding = opts.tokenCovid ? { covid: opts.tokenCovid, authorizingInput: 0 } : void 0;
  const outputs = [
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, merged)), role: "merged", binding }
  ];
  return { kind: "sell", inputs, outputs, economics: { total }, covids: opts.tokenCovid ? { tokenCovid: opts.tokenCovid } : {} };
}
var hexOf2 = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");

// src/native/poolCpV3Tx.ts
var poolCpV3Tx_exports = {};
__export(poolCpV3Tx_exports, {
  POOL_V3_SELECTOR: () => POOL_V3_SELECTOR,
  buildPoolV3SwapKasForToken: () => buildPoolV3SwapKasForToken,
  buildPoolV3SwapTokenForKas: () => buildPoolV3SwapTokenForKas,
  materializePoolCpV3Script: () => materializePoolCpV3Script,
  poolCpV3Address: () => poolCpV3Address,
  poolCpV3Spk: () => poolCpV3Spk,
  poolCpV3SpkForState: () => poolCpV3SpkForState,
  quotePoolV3Buy: () => quotePoolV3Buy,
  quotePoolV3Sell: () => quotePoolV3Sell
});
var materializePoolCpV3Script = materializePoolCpScript;
var poolCpV3Spk = poolCpSpk;
var poolCpV3SpkForState = poolCpSpkForState;
var poolCpV3Address = poolCpAddress;
var quotePoolV3Buy = quotePoolCpBuy;
var quotePoolV3Sell = quotePoolCpSell;
var POOL_V3_SELECTOR = { swapKasForToken: 0, swapTokenForKas: 1, addLiquidity: 2, removeLiquidity: 3, bindLp: 4 };
var hexOf3 = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
var p2pkSpk3 = (k, pubkey) => {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
};
function v3SwapBuySig(k, redeem, kasInUnits, tokenOut, poolTokenOut, traderTokenOut, recipient) {
  const b = new SigScriptBuilder(k).int(kasInUnits).int(tokenOut);
  pushKcc20StateScalar(b, poolTokenOut);
  pushKcc20StateScalar(b, traderTokenOut);
  if (recipient) b.int(BigInt(recipient.witness)).data(recipient.pubkey);
  return b.selector(POOL_V3_SELECTOR.swapKasForToken).redeem(redeem).drain();
}
function v3SwapSellSig(k, redeem, kasOutUnits, poolTokenOut, traderChangeOut, recipient) {
  const b = new SigScriptBuilder(k).int(kasOutUnits);
  pushKcc20StateScalar(b, poolTokenOut);
  pushKcc20StateScalar(b, traderChangeOut);
  if (recipient) b.int(BigInt(recipient.witness)).data(recipient.pubkey);
  return b.selector(POOL_V3_SELECTOR.swapTokenForKas).redeem(redeem).drain();
}
function buildPoolV3SwapKasForToken(k, tpl, tokenTpl, params, utxo, poolCovid, traderPubkey, q, mergeTokens = [], presenceWitnessIdx = 0, opts = {}) {
  if (mergeTokens.length > 0 && presenceWitnessIdx === 0) throw new Error("presenceWitnessIdx must be set to a co-present signed P2PK funding input when mergeTokens is non-empty (input 0 is the pool covenant and carries no signature)");
  assertTraderTokenInputs(tokenTpl, mergeTokens.length, "buildPoolV3SwapKasForToken");
  resolveRecipientBound(tpl.recipientBound, "buildPoolV3SwapKasForToken", "poolRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < 2 + mergeTokens.length) throw new Error("swapKasForToken on a recipient-bound schema needs presenceWitnessIdx past the covenant inputs");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const { kasReserve, tokenReserve, tokenCovid, totalShares, lpCovid } = utxo.state;
  const poolCovidHex = hexOf3(poolCovid);
  const tokenCovidHex = hexOf3(tokenCovid);
  const mergeSum = mergeTokens.reduce((s, t) => s + t.state.amount, 0n);
  const poolTokenOut = covenantIdOwned(poolCovid, q.newToken, false);
  const traderTokenOut = addressPresenceOwned(traderPubkey, q.tokenOut + mergeSum);
  const curRedeem = materializePoolCpV3Script(tpl, utxo.state);
  const newRedeem = materializePoolCpV3Script(tpl, { kasReserve: q.newKas, tokenReserve: q.newToken, tokenCovid, totalShares, lpCovid });
  const poolTokInRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, tokenReserve, false));
  const witnesses = [0, ...mergeTokens.map(() => presenceWitnessIdx)];
  const newStates = [poolTokenOut, traderTokenOut];
  const recipient = tpl.recipientBound ? { witness: presenceWitnessIdx, pubkey: traderPubkey } : void 0;
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: kasReserve * SCALE, scriptPublicKey: poolCpV3Spk(k, curRedeem), signatureScript: v3SwapBuySig(k, curRedeem, q.kasInUnits, q.tokenOut, poolTokenOut, traderTokenOut, recipient), redeem: curRedeem, role: "pool" },
    { transactionId: utxo.tokenUtxo.transactionId, index: utxo.tokenUtxo.index, value: utxo.tokenUtxo.value, scriptPublicKey: kcc20Spk(k, poolTokInRedeem), signatureScript: transferSigScript(k, poolTokInRedeem, newStates, witnesses), redeem: poolTokInRedeem, role: "poolToken" },
    ...mergeTokens.map((tt) => {
      const r = materializeKcc20Script(tokenTpl, tt.state);
      return { transactionId: tt.transactionId, index: tt.index, value: tt.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "traderToken" };
    })
  ];
  const outputs = [
    { value: q.newKas * SCALE, scriptPublicKey: poolCpV3Spk(k, newRedeem), role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, utxo.tokenUtxo.value), scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolTokenOut)), role: "poolToken", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, traderTokenOut)), role: "trader", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: q.creatorOut, scriptPublicKey: p2pkSpk3(k, params.creatorFeeOwner), role: "creatorFee" },
    { value: q.platformOut, scriptPublicKey: p2pkSpk3(k, params.platformFeeOwner), role: "platformFee" }
  ];
  return { kind: "swapKasForToken", inputs, outputs, economics: { kasIn: q.kasIn, tokenOut: q.tokenOut }, covids: { poolCovid: poolCovidHex, tokenCovid: tokenCovidHex } };
}
function buildPoolV3SwapTokenForKas(k, tpl, tokenTpl, params, utxo, poolCovid, traderPubkey, traderTokens, q, presenceWitnessIdx, opts = {}) {
  if (traderTokens.length < 1) throw new Error("need at least one trader token");
  assertTraderTokenInputs(tokenTpl, traderTokens.length, "buildPoolV3SwapTokenForKas");
  resolveRecipientBound(tpl.recipientBound, "buildPoolV3SwapTokenForKas", "poolRecipientBound");
  if (tpl.recipientBound && presenceWitnessIdx < 2 + traderTokens.length) throw new Error("swapTokenForKas on a recipient-bound schema needs presenceWitnessIdx past the covenant inputs");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const { kasReserve, tokenReserve, tokenCovid, totalShares, lpCovid } = utxo.state;
  const poolCovidHex = hexOf3(poolCovid);
  const tokenCovidHex = hexOf3(tokenCovid);
  const traderIn = traderTokens.reduce((s, t) => s + t.state.amount, 0n);
  const change = traderIn - q.tokenIn;
  if (change < 0n) throw new Error("trader inputs are less than the sell amount");
  const hasChange = change > 0n;
  const poolTokenOut = covenantIdOwned(poolCovid, q.newToken, false);
  const traderChangeOut = addressPresenceOwned(traderPubkey, hasChange ? change : 1n);
  const curRedeem = materializePoolCpV3Script(tpl, utxo.state);
  const newRedeem = materializePoolCpV3Script(tpl, { kasReserve: q.newKas, tokenReserve: q.newToken, tokenCovid, totalShares, lpCovid });
  const poolTokInRedeem = materializeKcc20Script(tokenTpl, covenantIdOwned(poolCovid, tokenReserve, false));
  const witnesses = [0, ...traderTokens.map(() => presenceWitnessIdx)];
  const newStates = hasChange ? [poolTokenOut, traderChangeOut] : [poolTokenOut];
  const recipient = tpl.recipientBound ? { witness: presenceWitnessIdx, pubkey: traderPubkey } : void 0;
  const inputs = [
    { transactionId: utxo.transactionId, index: utxo.index, value: kasReserve * SCALE, scriptPublicKey: poolCpV3Spk(k, curRedeem), signatureScript: v3SwapSellSig(k, curRedeem, q.kasOutUnits, poolTokenOut, traderChangeOut, recipient), redeem: curRedeem, role: "pool" },
    { transactionId: utxo.tokenUtxo.transactionId, index: utxo.tokenUtxo.index, value: utxo.tokenUtxo.value, scriptPublicKey: kcc20Spk(k, poolTokInRedeem), signatureScript: transferSigScript(k, poolTokInRedeem, newStates, witnesses), redeem: poolTokInRedeem, role: "poolToken" },
    ...traderTokens.map((tt) => {
      const r = materializeKcc20Script(tokenTpl, tt.state);
      return { transactionId: tt.transactionId, index: tt.index, value: tt.value, scriptPublicKey: kcc20Spk(k, r), signatureScript: transferSigScript(k, r, newStates, witnesses), redeem: r, role: "traderToken" };
    })
  ];
  const outputs = [
    { value: q.newKas * SCALE, scriptPublicKey: poolCpV3Spk(k, newRedeem), role: "pool", binding: { covid: poolCovidHex, authorizingInput: 0 } },
    { value: continuationValue(dust, utxo.tokenUtxo.value), scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, poolTokenOut)), role: "poolToken", binding: { covid: tokenCovidHex, authorizingInput: 1 } },
    { value: q.creatorOut, scriptPublicKey: p2pkSpk3(k, params.creatorFeeOwner), role: "creatorFee" },
    { value: q.platformOut, scriptPublicKey: p2pkSpk3(k, params.platformFeeOwner), role: "platformFee" },
    // HLK-L12: the trader's KAS proceeds are an explicit output pinned at SWAP_KAS_OUT=4, floored against the
    // RAW bps fees (the covenant's floor); any fee-output padding (creatorOut/platformOut vs the raw fees) is
    // funded from the trader's own inputs. Plain P2PK, no covenant binding (like the fee legs).
    ...tpl.recipientBound ? [{ value: q.kasOut - q.creatorFee - q.platformFee, scriptPublicKey: p2pkSpk3(k, traderPubkey), role: "traderKas" }] : []
  ];
  if (hasChange) outputs.push({ value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, traderChangeOut)), role: "trader", binding: { covid: tokenCovidHex, authorizingInput: 1 } });
  return { kind: "swapTokenForKas", inputs, outputs, economics: { kasOut: q.kasOut, tokenIn: q.tokenIn }, covids: { poolCovid: poolCovidHex, tokenCovid: tokenCovidHex } };
}

// src/native/vestingTx.ts
var vestingTx_exports = {};
__export(vestingTx_exports, {
  VEST_SELECTOR: () => VEST_SELECTOR,
  buildVestingClaim: () => buildVestingClaim,
  buildVestingClaimFinal: () => buildVestingClaimFinal,
  materializeVestingScript: () => materializeVestingScript,
  vestedAmount: () => vestedAmount,
  vestingSpk: () => vestingSpk,
  vestingSpkForState: () => vestingSpkForState
});
var VEST_SELECTOR = { claim: 0, claimFinal: 1 };
var hexOf4 = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
function vestedAmount(total, startScore, durationScore, daaScore) {
  if (daaScore <= startScore) return 0n;
  const elapsed = BigInt(daaScore - startScore);
  const dur = BigInt(durationScore);
  if (elapsed >= dur) return total;
  return total * elapsed / dur;
}
function materializeVestingScript(tpl, claimed) {
  const s = tpl.stateStart;
  const t = tpl.script;
  if (t[s] !== 8) throw new Error("vesting template has an unexpected state layout (expected push8 claimed)");
  if (claimed < 0n) throw new Error("claimed must be non-negative");
  const out = t.slice();
  out[s] = 8;
  out.set(int8LE(claimed), s + 1);
  return out;
}
var vestingSpk = (k, redeem) => k.payToScriptHashScript(redeem);
var vestingSpkForState = (k, tpl, claimed) => vestingSpk(k, materializeVestingScript(tpl, claimed));
function buildVestingClaim(k, vestTpl, tokenTpl, vestingUtxo, lockedToken, vestingCovid, creatorPubkey, claimed, release, opts = {}) {
  if (!opts.tokenCovid) throw new Error("opts.tokenCovid is required (the vested token covenant id, hex) \u2014 the relock + recipient outputs need the KIP-20 covenant binding or the tx fails on-chain");
  const total = BigInt(vestTpl.params.total);
  if (claimed < 0n || claimed >= total) throw new Error("nothing left to claim");
  const remaining = total - claimed;
  if (release <= 0n || release >= remaining) throw new Error("partial claim must be > 0 and < remaining (use claimFinal to drain)");
  const dust = opts.tokenDust ?? 1000n;
  const vestingCovidHex = hexOf4(vestingCovid);
  const tokenBinding = opts.tokenCovid ? { covid: opts.tokenCovid, authorizingInput: 1 } : void 0;
  const newClaimed = claimed + release, newRemaining = remaining - release;
  const curRedeem = materializeVestingScript(vestTpl, claimed);
  const newRedeem = materializeVestingScript(vestTpl, newClaimed);
  const lockedState = covenantIdOwned(vestingCovid, remaining, false);
  const relockState = covenantIdOwned(vestingCovid, newRemaining, false);
  const recipientState = addressPresenceOwned(creatorPubkey, release);
  const lockedRedeem = materializeKcc20Script(tokenTpl, lockedState);
  const b = new SigScriptBuilder(k).int(release);
  pushKcc20StateScalar(b, relockState);
  pushKcc20StateScalar(b, recipientState);
  const claimSig = b.selector(VEST_SELECTOR.claim).redeem(curRedeem).drain();
  const inputs = [
    { transactionId: vestingUtxo.transactionId, index: vestingUtxo.index, value: vestingUtxo.value, scriptPublicKey: vestingSpk(k, curRedeem), signatureScript: claimSig, redeem: curRedeem, role: "vesting" },
    { transactionId: lockedToken.transactionId, index: lockedToken.index, value: lockedToken.value, scriptPublicKey: kcc20Spk(k, lockedRedeem), signatureScript: transferSigScript(k, lockedRedeem, [relockState, recipientState], [0]), redeem: lockedRedeem, role: "lockedToken" }
  ];
  const outputs = [
    { value: vestingUtxo.value, scriptPublicKey: vestingSpk(k, newRedeem), role: "vesting", binding: { covid: vestingCovidHex, authorizingInput: 0 } },
    // V continuation (claimed bumped)
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, relockState)), role: "relock", binding: tokenBinding },
    // re-locked (A, V-owned)
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, recipientState)), role: "recipient", binding: tokenBinding }
    // to creator (A, presence)
  ];
  return { kind: "claim", inputs, outputs, economics: { release, newClaimed }, covids: opts.tokenCovid ? { tokenCovid: opts.tokenCovid } : {} };
}
function buildVestingClaimFinal(k, vestTpl, tokenTpl, vestingUtxo, lockedToken, vestingCovid, creatorPubkey, claimed, opts = {}) {
  if (!opts.tokenCovid) throw new Error("opts.tokenCovid is required (the vested token covenant id, hex) \u2014 the recipient output needs the KIP-20 covenant binding or the tx fails on-chain");
  const total = BigInt(vestTpl.params.total);
  if (claimed < 0n || claimed >= total) throw new Error("nothing left to claim");
  const remaining = total - claimed;
  const dust = opts.tokenDust ?? 1000n;
  const vestingCovidHex = hexOf4(vestingCovid);
  const tokenBinding = opts.tokenCovid ? { covid: opts.tokenCovid, authorizingInput: 1 } : void 0;
  const curRedeem = materializeVestingScript(vestTpl, claimed);
  const newRedeem = materializeVestingScript(vestTpl, total);
  const lockedState = covenantIdOwned(vestingCovid, remaining, false);
  const recipientState = addressPresenceOwned(creatorPubkey, remaining);
  const lockedRedeem = materializeKcc20Script(tokenTpl, lockedState);
  const b = new SigScriptBuilder(k);
  pushKcc20StateScalar(b, recipientState);
  const claimSig = b.selector(VEST_SELECTOR.claimFinal).redeem(curRedeem).drain();
  const inputs = [
    { transactionId: vestingUtxo.transactionId, index: vestingUtxo.index, value: vestingUtxo.value, scriptPublicKey: vestingSpk(k, curRedeem), signatureScript: claimSig, redeem: curRedeem, role: "vesting" },
    { transactionId: lockedToken.transactionId, index: lockedToken.index, value: lockedToken.value, scriptPublicKey: kcc20Spk(k, lockedRedeem), signatureScript: transferSigScript(k, lockedRedeem, [recipientState], [0]), redeem: lockedRedeem, role: "lockedToken" }
  ];
  const outputs = [
    { value: vestingUtxo.value, scriptPublicKey: vestingSpk(k, newRedeem), role: "vesting", binding: { covid: vestingCovidHex, authorizingInput: 0 } },
    { value: dust, scriptPublicKey: kcc20Spk(k, materializeKcc20Script(tokenTpl, recipientState)), role: "recipient", binding: tokenBinding }
  ];
  return { kind: "claimFinal", inputs, outputs, economics: { release: remaining }, covids: opts.tokenCovid ? { tokenCovid: opts.tokenCovid } : {} };
}

// src/native/dispatchTag.ts
var dispatchTag_exports = {};
__export(dispatchTag_exports, {
  FAMILY_SIGNATURES: () => FAMILY_SIGNATURES,
  ORDER_STATE_TYPE: () => ORDER_STATE_TYPE,
  POOL_STATE_TYPE: () => POOL_STATE_TYPE,
  TOKEN_DISPATCH_TAGS: () => TOKEN_DISPATCH_TAGS,
  TOKEN_STATE_ARG_TYPE: () => TOKEN_STATE_ARG_TYPE,
  TOKEN_STATE_TYPE: () => TOKEN_STATE_TYPE,
  assertFamilyTagsV1: () => assertFamilyTagsV1,
  bytesOfHex: () => bytesOfHex,
  dispatchTagV1: () => dispatchTagV1,
  familyTagsV1: () => familyTagsV1,
  hexOf: () => hexOf5
});
import { blake3 } from "./blake3.js";
var te = new TextEncoder();
var hexOf5 = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
var bytesOfHex = (h) => Uint8Array.from((h.replace(/^0x/, "").match(/../g) ?? []).map((b) => parseInt(b, 16)));
var dispatchTagV1 = (signature) => blake3(te.encode(signature)).slice(0, 4);
var TOKEN_STATE_TYPE = "{int,byte[32],byte,byte,byte[32],byte[32]}";
var TOKEN_STATE_ARG_TYPE = "{byte[32],int,byte[32],byte,byte,byte[32],byte[32]}";
var POOL_STATE_TYPE = "{int,int,byte[32],int,byte[32]}";
var ORDER_STATE_TYPE = "{byte[32],byte[32],byte[32],int,int}";
var FAMILY_SIGNATURES = {
  token: {
    transfer: `transfer(${TOKEN_STATE_TYPE}[],byte[])`,
    transfer_delegator: "transfer_delegator(byte[])"
  },
  curve: {
    init: `init(int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},byte[],byte[],byte[32],int)`,
    // + the genesis outpoint (KV1-01)
    buy: `buy(int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    sell: `sell(int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    graduate: `graduate(${POOL_STATE_TYPE},${TOKEN_STATE_ARG_TYPE},byte[],byte[])`,
    batchBuy: `batchBuy(int,${TOKEN_STATE_ARG_TYPE})`
  },
  pool: {
    swapKasForToken: `swapKasForToken(int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    swapTokenForKas: `swapTokenForKas(int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    addLiquidity: `addLiquidity(int,int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    removeLiquidity: `removeLiquidity(int,int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    bindLp: `bindLp(${TOKEN_STATE_ARG_TYPE},byte[],byte[])`
  },
  // pool_open_kcc20.sil (audit KV1-05): the pool that locks nothing, for imported tokens — the seeder's shares at the bind,
  // and the exit of the holder of every outstanding share
  poolOpen: {
    swapKasForToken: `swapKasForToken(int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    swapTokenForKas: `swapTokenForKas(int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    addLiquidity: `addLiquidity(int,int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    removeLiquidity: `removeLiquidity(int,int,int,${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`,
    bindLpOpen: `bindLpOpen(${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},byte[],byte[])`,
    closePool: `closePool(${TOKEN_STATE_ARG_TYPE},${TOKEN_STATE_ARG_TYPE},int,byte[32])`
  },
  order: {
    settle: `settle(${TOKEN_STATE_ARG_TYPE})`,
    refund: "refund(int)"
  }
};
function familyTagsV1(program) {
  const out = {};
  for (const [entry, sig] of Object.entries(FAMILY_SIGNATURES[program])) out[entry] = hexOf5(dispatchTagV1(sig));
  return out;
}
var TOKEN_DISPATCH_TAGS = { transfer: "79c71c23", transfer_delegator: "fd3ef14a" };
function assertFamilyTagsV1(program, compiledTags) {
  const want = familyTagsV1(program);
  const out = {};
  for (const [entry, tagHex] of Object.entries(want)) {
    const got = compiledTags[entry];
    const gotHex = got == null ? "" : typeof got === "string" ? got.replace(/^0x/, "").toLowerCase() : hexOf5(got);
    if (gotHex !== tagHex) throw new Error(`${program}.${entry}: compiled dispatch tag ${gotHex || "(missing)"} != ${tagHex} derived from ${FAMILY_SIGNATURES[program][entry]} \u2014 the covenant ABI changed under this builder`);
    out[entry] = bytesOfHex(tagHex);
  }
  return out;
}

// src/native/templatesV1.ts
var templatesV1_exports = {};
__export(templatesV1_exports, {
  bytesOfHexV1: () => bytesOfHexV1,
  compiledFromServerV1: () => compiledFromServerV1,
  familyFromServerV1: () => familyFromServerV1,
  hexV1: () => hexV1,
  templateHashV1: () => templateHashV1
});
import { blake3 as blake32 } from "./blake3.js";
var hexV1 = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
var bytesOfHexV1 = (h) => {
  const s = String(h).replace(/^0x/, "");
  if (s.length % 2 || /[^0-9a-f]/i.test(s)) throw new Error(`bad hex: ${String(h).slice(0, 20)}`);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
};
var concat2 = (...a) => {
  const out = new Uint8Array(a.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of a) {
    out.set(x, p);
    p += x.length;
  }
  return out;
};
var le64 = (n) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
};
var templateHashV1 = (prefix, suffix) => blake32(concat2(le64(prefix.length), prefix, le64(suffix.length), suffix));
function compiledFromServerV1(name, p) {
  if (!p || typeof p.bytecodeHex !== "string" || !p.stateSpan) throw new Error(`${name}: malformed server template`);
  const bytecode = bytesOfHexV1(p.bytecodeHex);
  const offset = Number(p.stateSpan.offset), len = Number(p.stateSpan.len);
  if (!(offset >= 0 && len >= 0 && offset + len <= bytecode.length)) throw new Error(`${name}: state span out of range`);
  const prefix = bytecode.slice(0, offset), suffix = bytecode.slice(offset + len);
  if (p.prefixLen != null && Number(p.prefixLen) !== prefix.length) throw new Error(`${name}: prefix length ${p.prefixLen} disagrees with the state span`);
  if (p.suffixLen != null && Number(p.suffixLen) !== suffix.length) throw new Error(`${name}: suffix length ${p.suffixLen} disagrees with the state span`);
  const claimed = String(p.templateHash).replace(/^0x/, "").toLowerCase();
  const recomputed = hexV1(templateHashV1(prefix, suffix));
  if (claimed !== recomputed) throw new Error(`${name}: server template hash ${claimed.slice(0, 12)}\u2026 != KCC-1 recomputation ${recomputed.slice(0, 12)}\u2026`);
  const dispatchTags = {};
  for (const [fn, t] of Object.entries(p.dispatchTags ?? {})) dispatchTags[fn] = String(t).replace(/^0x/, "").toLowerCase();
  return { name: p.name ?? name, bytecode, bytecodeHex: hexV1(bytecode), stateSpan: { offset, len }, prefix, suffix, templateHash: claimed, dispatchTags, artifact: null };
}
var familyFromServerV1 = (r) => ({ token: compiledFromServerV1("token", r.token), curve: compiledFromServerV1("curve", r.curve), pool: compiledFromServerV1("pool", r.pool), order: compiledFromServerV1("order", r.order) });

// src/native/l1Fee.ts
var l1Fee_exports = {};
__export(l1Fee_exports, {
  COMPUTE_MASS_LIMIT: () => COMPUTE_MASS_LIMIT2,
  FEE_BUFFER_DEN: () => FEE_BUFFER_DEN,
  FEE_BUFFER_NUM: () => FEE_BUFFER_NUM,
  MIN_FEE_RATE: () => MIN_FEE_RATE,
  MIN_FEE_SOMPI: () => MIN_FEE_SOMPI,
  TRANSIENT_BYTE_TO_MASS_FACTOR: () => TRANSIENT_BYTE_TO_MASS_FACTOR2,
  TRANSIENT_MASS_LIMIT: () => TRANSIENT_MASS_LIMIT2,
  estimateCovenantL1Fee: () => estimateCovenantL1Fee,
  feeForMass: () => feeForMass,
  normalizedTransientMass: () => normalizedTransientMass
});
var TRANSIENT_BYTE_TO_MASS_FACTOR2 = 4n;
var COMPUTE_MASS_LIMIT2 = 500000n;
var TRANSIENT_MASS_LIMIT2 = 1000000n;
var FEE_BUFFER_NUM = 6n;
var FEE_BUFFER_DEN = 5n;
var MIN_FEE_SOMPI = 10000n;
var MIN_FEE_RATE = 100;
function normalizedTransientMass(serializedBytes) {
  const raw = serializedBytes * TRANSIENT_BYTE_TO_MASS_FACTOR2;
  return (raw * COMPUTE_MASS_LIMIT2 + TRANSIENT_MASS_LIMIT2 - 1n) / TRANSIENT_MASS_LIMIT2;
}
function feeForMass(billableMass, feeRate) {
  const rate = BigInt(Math.max(Math.ceil(feeRate), MIN_FEE_RATE));
  const fee = billableMass * rate * FEE_BUFFER_NUM / FEE_BUFFER_DEN;
  return fee > MIN_FEE_SOMPI ? fee : MIN_FEE_SOMPI;
}
function estimateCovenantL1Fee(redeemBytes, feeRate, overhead = 2e3, computeExtra = 0) {
  const serialized = BigInt(Math.max(0, Math.floor(redeemBytes)) + Math.max(0, Math.floor(overhead)));
  const transient = normalizedTransientMass(serialized);
  const compute = serialized + BigInt(Math.max(0, Math.floor(computeExtra)));
  return feeForMass(compute > transient ? compute : transient, feeRate);
}

// src/native/transactionIntent.ts
var transactionIntent_exports = {};
__export(transactionIntent_exports, {
  assertSignedTransactionPreservesIntent: () => assertSignedTransactionPreservesIntent,
  canonicalTransactionJson: () => canonicalTransactionJson
});
function canonicalTransactionJson(value) {
  return canonical(value);
}
function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value;
  return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`).join(",")}}`;
}
function parsed(value) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("wallet returned malformed transaction JSON");
  }
}
function assertSignedTransactionPreservesIntent(unsignedJson, signedJson, signInputs) {
  const unsigned = parsed(unsignedJson);
  const signed = parsed(signedJson);
  if (!Array.isArray(unsigned?.inputs) || !Array.isArray(signed?.inputs)) {
    throw new Error("wallet transaction is missing its inputs");
  }
  if (unsigned.inputs.length !== signed.inputs.length) {
    throw new Error("wallet changed the transaction input count");
  }
  const allowed = /* @__PURE__ */ new Set();
  for (const index of signInputs) {
    if (!Number.isInteger(index) || index < 0 || index >= unsigned.inputs.length || allowed.has(index)) {
      throw new Error(`invalid wallet signing input index ${index}`);
    }
    allowed.add(index);
  }
  for (let i = 0; i < signed.inputs.length; i++) {
    if (allowed.has(i)) {
      const script = signed.inputs[i]?.signatureScript;
      if (typeof script !== "string" || !/^41[0-9a-f]{130}$/i.test(script) || !script.toLowerCase().endsWith("01")) {
        const shape = typeof script !== "string" ? "a non-string signatureScript" : script.length === 0 ? "an unsigned (empty) input" : script.length % 2 !== 0 || /[^0-9a-f]/i.test(script) ? "a non-hex signatureScript" : `a ${script.length / 2}-byte script ending 0x${script.slice(-2).toLowerCase()}`;
        throw new Error(`wallet returned a funding signature without canonical SIGHASH_ALL (input ${i}: ${shape})`);
      }
      signed.inputs[i].signatureScript = unsigned.inputs[i].signatureScript;
    }
  }
  if (canonical(unsigned) !== canonical(signed)) {
    throw new Error("wallet changed the approved transaction intent; refusing to broadcast");
  }
}

// src/native/kcc20V1Tx.ts
var kcc20V1Tx_exports = {};
__export(kcc20V1Tx_exports, {
  BORROW_SCHEME: () => BORROW_SCHEME,
  KCC20V1_FRAMING: () => KCC20V1_FRAMING,
  KCC20V1_STATE_LEN: () => KCC20V1_STATE_LEN,
  KCC20V1_STATE_OFFSET: () => KCC20V1_STATE_OFFSET,
  OWNER_SCHEME: () => OWNER_SCHEME,
  SIG65_LEN: () => SIG65_LEN,
  SIG65_PLACEHOLDER: () => SIG65_PLACEHOLDER,
  ZERO32: () => ZERO322,
  assertHolderPieceV1: () => assertHolderPieceV1,
  assertSpendableKcc20V1State: () => assertSpendableKcc20V1State,
  authorityV1: () => authorityV1,
  changeLikeV1: () => changeLikeV1,
  concat: () => concat3,
  covenantOwnedV1: () => covenantOwnedV1,
  decodeKcc20V1State: () => decodeKcc20V1State,
  encodeKcc20V1State: () => encodeKcc20V1State,
  int8SM: () => int8SM,
  int8SMDecode: () => int8SMDecode,
  kcc20V1Address: () => kcc20V1Address,
  kcc20V1Spk: () => kcc20V1Spk,
  kcc20V1SpkForState: () => kcc20V1SpkForState,
  leaderWitnessV1: () => leaderWitnessV1,
  materializeKcc20V1Script: () => materializeKcc20V1Script,
  p2pkOwnedV1: () => p2pkOwnedV1,
  pushExplicit: () => pushExplicit,
  pushKcc20V1States: () => pushKcc20V1States,
  pushTokenStateV1: () => pushTokenStateV1,
  tokenTemplateFromCompiledV1: () => tokenTemplateFromCompiledV1,
  transferDelegatorSigScriptV1: () => transferDelegatorSigScriptV1,
  transferSigScriptV1: () => transferSigScriptV1
});
var KCC20V1_STATE_LEN = 145;
var KCC20V1_STATE_OFFSET = 1;
var OWNER_SCHEME = { P2PK_SCHNORR: 0, P2PKH_SCHNORR: 1, P2PKH_ECDSA: 2, P2SH: 3, COVENANT_ID: 4 };
var BORROW_SCHEME = { DISABLED: 0, AMOUNT_THRESHOLD: 1, SCHNORR_SIGNATURE: 2, HASH_CHAIN: 3 };
var ZERO322 = new Uint8Array(32);
var SIG65_LEN = 65;
function tokenTemplateFromCompiledV1(c) {
  const tags = assertFamilyTagsV1("token", c.dispatchTags);
  if (hexOf5(tags.transfer) !== TOKEN_DISPATCH_TAGS.transfer || hexOf5(tags.transfer_delegator) !== TOKEN_DISPATCH_TAGS.transfer_delegator) throw new Error("token dispatch tags differ from the reference program");
  if (c.stateSpan.offset !== KCC20V1_STATE_OFFSET || c.stateSpan.len !== KCC20V1_STATE_LEN) throw new Error(`token state span {${c.stateSpan.offset},${c.stateSpan.len}} is not the reference layout {1,145}`);
  return { prefix: c.prefix, suffix: c.suffix, templateHash: bytesOfHex(c.templateHash), tags: { transfer: tags.transfer, transfer_delegator: tags.transfer_delegator } };
}
var INT_MAX = (1n << 63n) - 1n;
function int8SM(v) {
  const neg = v < 0n;
  let m = neg ? -v : v;
  if (m > INT_MAX) throw new Error(`int ${v} outside \xB1(2^63-1)`);
  const b = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    b[i] = Number(m & 0xffn);
    m >>= 8n;
  }
  if (neg) b[7] |= 128;
  return b;
}
function int8SMDecode(b) {
  if (b.length !== 8) throw new Error(`int8 field must be 8 bytes (got ${b.length})`);
  const neg = (b[7] & 128) !== 0;
  let m = 0n;
  for (let i = 7; i >= 0; i--) m = m << 8n | BigInt(i === 7 ? b[7] & 127 : b[i]);
  return neg ? -m : m;
}
var KCC20V1_FRAMING = [[0, 32], [33, 8], [42, 32], [75, 1], [77, 1], [79, 32], [112, 32]];
function decodeKcc20V1State(redeem, offset = KCC20V1_STATE_OFFSET) {
  const s = redeem.subarray(offset, offset + KCC20V1_STATE_LEN);
  if (s.length !== KCC20V1_STATE_LEN) throw new Error(`redeem too short for a ${KCC20V1_STATE_LEN}-byte state at offset ${offset}`);
  for (const [pos, len] of KCC20V1_FRAMING) if (s[pos] !== len) throw new Error(`state framing byte at ${pos} is 0x${s[pos].toString(16).padStart(2, "0")}, expected 0x${len.toString(16).padStart(2, "0")}`);
  const state = {
    amount: int8SMDecode(s.slice(34, 42)),
    owner: s.slice(43, 75),
    ownerScheme: s[76],
    borrowScheme: s[78],
    borrowGuard: s.slice(80, 112),
    extensionCommitment: s.slice(113, 145)
  };
  return { templateHash: s.slice(1, 33), state };
}
function pushExplicit(p) {
  const n = p.length;
  if (n === 0) return Uint8Array.of(0);
  if (n <= 75) return concat3([Uint8Array.of(n), p]);
  if (n <= 255) return concat3([Uint8Array.of(76, n), p]);
  if (n <= 65535) return concat3([Uint8Array.of(77, n & 255, n >> 8), p]);
  return concat3([Uint8Array.of(78, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255), p]);
}
var concat3 = (parts) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
var b32 = (what, u8) => {
  if (u8.length !== 32) throw new Error(`${what} must be 32 bytes`);
  return u8;
};
function assertSpendableKcc20V1State(s) {
  if (!Number.isInteger(s.ownerScheme) || s.ownerScheme < 0 || s.ownerScheme > OWNER_SCHEME.COVENANT_ID) throw new Error(`owner scheme must be 0x00\u20130x04 (got ${s.ownerScheme}); the token refuses every spend of an unassigned scheme`);
  if (!Number.isInteger(s.borrowScheme) || s.borrowScheme < 0 || s.borrowScheme > BORROW_SCHEME.HASH_CHAIN) throw new Error(`borrow scheme must be 0x00\u20130x03 (got ${s.borrowScheme})`);
  if (s.amount < 0n) throw new Error("amount must be non-negative");
  b32("owner", s.owner);
  b32("borrow_guard", s.borrowGuard);
  b32("extension_commitment", s.extensionCommitment);
  if (s.ownerScheme === OWNER_SCHEME.COVENANT_ID && s.owner.every((x) => x === 0)) throw new Error("covenant-id owner must not be all-zero: OpInputCovenantId returns the zero hash for any ordinary input, making the balance anyone-can-spend");
}
function encodeKcc20V1State(tplHash, s) {
  assertSpendableKcc20V1State(s);
  return concat3([
    pushExplicit(b32("template hash", tplHash)),
    pushExplicit(int8SM(s.amount)),
    pushExplicit(s.owner),
    pushExplicit(Uint8Array.of(s.ownerScheme)),
    pushExplicit(Uint8Array.of(s.borrowScheme)),
    pushExplicit(s.borrowGuard),
    pushExplicit(s.extensionCommitment)
  ]);
}
var materializeKcc20V1Script = (tpl, s) => concat3([tpl.prefix, encodeKcc20V1State(tpl.templateHash, s), tpl.suffix]);
var kcc20V1Spk = (k, redeem) => k.payToScriptHashScript(redeem);
var kcc20V1SpkForState = (k, tpl, s) => kcc20V1Spk(k, materializeKcc20V1Script(tpl, s));
var kcc20V1Address = (k, tpl, s, network) => k.addressFromScriptPublicKey(kcc20V1SpkForState(k, tpl, s), network)?.toString() ?? "";
var covenantOwnedV1 = (covid32, amount, extensionCommitment = ZERO322) => ({ amount, owner: b32("covid", covid32), ownerScheme: OWNER_SCHEME.COVENANT_ID, borrowScheme: BORROW_SCHEME.DISABLED, borrowGuard: ZERO322, extensionCommitment });
var p2pkOwnedV1 = (pubkey32, amount, extensionCommitment = ZERO322) => ({ amount, owner: b32("pubkey", pubkey32), ownerScheme: OWNER_SCHEME.P2PK_SCHNORR, borrowScheme: BORROW_SCHEME.DISABLED, borrowGuard: ZERO322, extensionCommitment });
var changeLikeV1 = (piece, amount, extensionCommitment) => ({ amount, owner: piece.owner, ownerScheme: piece.ownerScheme, borrowScheme: piece.borrowScheme, borrowGuard: piece.borrowGuard, extensionCommitment });
function assertHolderPieceV1(piece, holderPubkey, blake3Of) {
  b32("holder pubkey", holderPubkey);
  if (piece.ownerScheme === OWNER_SCHEME.P2PK_SCHNORR) {
    if (hexOf5(piece.owner) !== hexOf5(holderPubkey)) throw new Error("this token piece is not owned by the connected wallet key");
    return;
  }
  if (piece.ownerScheme === OWNER_SCHEME.P2PKH_SCHNORR) {
    if (hexOf5(piece.owner) !== hexOf5(blake3Of(holderPubkey))) throw new Error("this token piece is not owned by the connected wallet key (p2pkh)");
    return;
  }
  throw new Error(`token pieces owned under scheme 0x${piece.ownerScheme.toString(16).padStart(2, "0")} cannot be traded here \u2014 only p2pk-schnorr and p2pkh-schnorr holders can sell or merge`);
}
function pushTokenStateV1(b, tplHash, s) {
  assertSpendableKcc20V1State(s);
  b.data(b32("template hash", tplHash)).int(s.amount).data(s.owner).byte(s.ownerScheme).byte(s.borrowScheme).data(s.borrowGuard).data(s.extensionCommitment);
}
function pushKcc20V1States(b, states) {
  if (states.length < 1) throw new Error("transfer requires at least one successor state");
  for (const s of states) assertSpendableKcc20V1State(s);
  b.column(states.map((s) => int8SM(s.amount)));
  b.column(states.map((s) => s.owner));
  b.column(states.map((s) => Uint8Array.of(s.ownerScheme)));
  b.column(states.map((s) => Uint8Array.of(s.borrowScheme)));
  b.column(states.map((s) => s.borrowGuard));
  b.column(states.map((s) => s.extensionCommitment));
}
function authorityV1(piece, sig65, holderPubkey) {
  switch (piece.ownerScheme) {
    case OWNER_SCHEME.COVENANT_ID:
      return new Uint8Array(0);
    case OWNER_SCHEME.P2PK_SCHNORR:
      if (!sig65 || sig65.length !== SIG65_LEN) throw new Error("p2pk-schnorr authority needs a 65-byte signature");
      return sig65;
    case OWNER_SCHEME.P2PKH_SCHNORR:
      if (!sig65 || sig65.length !== SIG65_LEN || !holderPubkey) throw new Error("p2pkh-schnorr authority needs the holder pubkey and a 65-byte signature");
      return concat3([b32("holder pubkey", holderPubkey), sig65]);
    default:
      throw new Error(`no builder authority form for owner scheme ${piece.ownerScheme}`);
  }
}
var leaderWitnessV1 = (authority) => concat3([Uint8Array.of(0), authority]);
var SIG65_PLACEHOLDER = new Uint8Array(SIG65_LEN);
function transferSigScriptV1(k, tpl, redeem, nextStates, witness) {
  if (witness.length < 1) throw new Error("leader witness needs at least the path byte");
  const b = new SigScriptBuilder(k);
  pushKcc20V1States(b, nextStates);
  b.data(witness).data(tpl.tags.transfer).redeem(redeem);
  return b.drain();
}
function transferDelegatorSigScriptV1(k, tpl, redeem, authority) {
  return new SigScriptBuilder(k).data(authority).data(tpl.tags.transfer_delegator).redeem(redeem).drain();
}

// src/native/covenantTxKcc20V1.ts
var covenantTxKcc20V1_exports = {};
__export(covenantTxKcc20V1_exports, {
  CURVE_V1_COMPUTE: () => CURVE_V1_COMPUTE,
  FUNDING_COMPUTE_V1: () => FUNDING_COMPUTE_V1,
  MASS_CAP: () => MASS_CAP,
  ORDER_V1_COMPUTE: () => ORDER_V1_COMPUTE,
  POOL_V1_COMPUTE: () => POOL_V1_COMPUTE,
  SUBNET_ZERO: () => SUBNET_ZERO2,
  TOKEN_V1_COMPUTE: () => TOKEN_V1_COMPUTE,
  TX_VERSION: () => TX_VERSION2,
  applyWalletSignaturesV1: () => applyWalletSignaturesV1,
  assembleFamilyTx: () => assembleFamilyTx,
  assertInvocationsV1: () => assertInvocationsV1,
  describeSpendV1: () => describeSpendV1,
  devKeySignerV1: () => devKeySignerV1,
  feeForTxV1: () => feeForTxV1,
  liftSignature65: () => liftSignature65,
  massDimsV1: () => massDimsV1,
  p2pkSigScript: () => p2pkSigScript,
  parsePushesV1: () => parsePushesV1,
  pushMinimalV1: () => pushMinimalV1,
  serializedSizeV1: () => serializedSizeV1,
  signFamilyTxV1: () => signFamilyTxV1,
  withinCapsV1: () => withinCapsV1
});
var TX_VERSION2 = 1;
var SUBNET_ZERO2 = "0000000000000000000000000000000000000000";
var MASS_CAP = 500000n;
var FUNDING_COMPUTE_V1 = 10;
var CURVE_V1_COMPUTE = 400;
var POOL_V1_COMPUTE = 400;
var ORDER_V1_COMPUTE = 100;
var TOKEN_V1_COMPUTE = 200;
function assembleFamilyTx(k, opts) {
  const kk = k;
  const { spend, fundingEntries, changeAddress, networkFee, networkId } = opts;
  const addressOf = (spk) => {
    if (!networkId) return void 0;
    try {
      return String(kk.addressFromScriptPublicKey(spk, networkId).toString());
    } catch {
      return void 0;
    }
  };
  const covInputs = spend.inputs.map((ci) => new kk.TransactionInput({
    previousOutpoint: { transactionId: ci.transactionId, index: ci.index },
    signatureScript: ci.signatureScript,
    sequence: 0n,
    sigOpCount: 0,
    computeBudget: ci.computeBudget,
    utxo: { outpoint: { transactionId: ci.transactionId, index: ci.index }, amount: ci.value, scriptPublicKey: ci.scriptPublicKey, blockDaaScore: 0n, isCoinbase: false, ...addressOf(ci.scriptPublicKey) ? { address: addressOf(ci.scriptPublicKey) } : {} }
  }));
  const fundingInputs = fundingEntries.map((e) => new kk.TransactionInput({ previousOutpoint: e.outpoint, signatureScript: "", sequence: 0n, sigOpCount: 0, computeBudget: FUNDING_COMPUTE_V1, utxo: e?.address || !addressOf(e?.scriptPublicKey) ? e : { ...e, address: addressOf(e.scriptPublicKey) } }));
  const covInValue = spend.inputs.reduce((s, ci) => s + ci.value, 0n);
  const fundingTotal = fundingEntries.reduce((s, e) => s + BigInt(e.amount), 0n);
  const totalIn = covInValue + fundingTotal;
  const covenantOut = spend.outputs.reduce((s, o) => s + o.value, 0n);
  const change = totalIn - covenantOut - networkFee;
  if (change < 0n) throw new Error(`insufficient funding: need ${covenantOut + networkFee} sompi, have ${totalIn}`);
  const outputs = spend.outputs.map((o) => o.covenant ? new kk.TransactionOutput(o.value, o.scriptPublicKey, new kk.CovenantBinding(o.covenant.authorizingInput, new kk.Hash(o.covenant.covid))) : new kk.TransactionOutput(o.value, o.scriptPublicKey));
  if (spend.fixedOutputs) {
    if (change !== 0n) throw new Error(`${spend.kind} pins its output count: fund it exactly (${change} sompi would be left over)`);
  } else if (change > 0n) {
    outputs.push(new kk.TransactionOutput(change, kk.payToAddressScript(changeAddress)));
  }
  const transaction = new kk.Transaction({ version: TX_VERSION2, inputs: [...covInputs, ...fundingInputs], outputs, lockTime: 0n, gas: 0n, payload: opts.payload ?? "", subnetworkId: SUBNET_ZERO2 });
  return {
    transaction,
    fundingInputIndexes: fundingInputs.map((_, i) => i + covInputs.length),
    tokenSignInputIndexes: spend.inputs.flatMap((ci, i) => ci.sign ? [i] : []),
    totalIn,
    covenantOut,
    change
  };
}
var hexBytes = (h) => BigInt(Math.ceil(String(h ?? "").length / 2));
function serializedSizeV1(tx) {
  let size = 2n + 8n + 8n + 8n + 20n + 8n + 32n + 8n;
  size += hexBytes(tx.payload);
  for (const inp of tx.inputs ?? []) {
    size += 32n + 4n + 8n + 8n + hexBytes(inp.signatureScript) + 2n;
  }
  for (const out of tx.outputs ?? []) {
    size += 8n + 2n + 8n + hexBytes(out.scriptPublicKey?.script ?? out.scriptPublicKey);
    if (out.covenant) size += 2n + 32n;
  }
  return size;
}
function massDimsV1(k, tx, networkId, placeholderIdxs) {
  const kk = k;
  const ins = tx.inputs;
  const saved = placeholderIdxs.map((i) => ins[i].signatureScript);
  for (const i of placeholderIdxs) ins[i].signatureScript = "00".repeat(66);
  tx.inputs = ins;
  let storage = 0n;
  try {
    storage = BigInt(kk.calculateTransactionMass(networkId, tx));
  } catch {
    storage = 0n;
  }
  let budgets = 0n;
  for (const inp of tx.inputs) budgets += BigInt(inp.computeBudget || 0) * 100n;
  let spkBytes = 0n;
  for (const out of tx.outputs ?? []) spkBytes += hexBytes(out.scriptPublicKey?.script ?? out.scriptPublicKey);
  const bytes = serializedSizeV1(tx);
  const ins2 = tx.inputs;
  placeholderIdxs.forEach((i, j) => ins2[i].signatureScript = saved[j]);
  tx.inputs = ins2;
  return { compute: bytes + spkBytes * 10n + budgets, transient: normalizedTransientMass(bytes), storage, bytes };
}
var withinCapsV1 = (d) => d.compute <= MASS_CAP && d.transient <= MASS_CAP && d.storage <= MASS_CAP;
function feeForTxV1(k, tx, networkId, feeRate, placeholderIdxs) {
  const d = massDimsV1(k, tx, networkId, placeholderIdxs);
  const billable = d.compute > d.transient ? d.compute : d.transient;
  return feeForMass(billable, feeRate);
}
var P2PK_SIG_RE = /^41[0-9a-f]{130}$/i;
function liftSignature65(sigScriptHex) {
  const s = String(sigScriptHex ?? "").replace(/^0x/, "").toLowerCase();
  if (!P2PK_SIG_RE.test(s) || !s.endsWith("01")) throw new Error(`wallet returned a signature without canonical SIGHASH_ALL (${s.length ? `${s.length / 2}-byte script ending 0x${s.slice(-2)}` : "empty"})`);
  return bytesOfHex(s).slice(1);
}
var p2pkSigScript = (sig65) => {
  if (sig65.length !== 65 || sig65[64] !== 1) throw new Error("signature must be 65 bytes ending in SIGHASH_ALL");
  return `41${hexOf5(sig65)}`;
};
function devKeySignerV1(k, privKey) {
  const kk = k;
  return (tx, index) => {
    const raw = bytesOfHex(String(kk.createInputSignature(tx, index, privKey, kk.SighashType.All)));
    const s = raw.length === 66 ? raw.slice(1) : raw;
    if (s.length !== 65 || s[64] !== 1) throw new Error(`unexpected signature shape (${raw.length} bytes)`);
    return s;
  };
}
async function signFamilyTxV1(k, asm, spend, signer) {
  const tx = asm.transaction;
  const sigs = /* @__PURE__ */ new Map();
  for (const i of [...asm.fundingInputIndexes, ...asm.tokenSignInputIndexes]) sigs.set(i, await signer(tx, i));
  const inputs = tx.inputs;
  for (const i of asm.fundingInputIndexes) inputs[i].signatureScript = p2pkSigScript(sigs.get(i));
  for (const i of asm.tokenSignInputIndexes) inputs[i].signatureScript = spend.inputs[i].sign.withSignature(sigs.get(i));
  tx.inputs = inputs;
  assertInvocationsV1(tx, spend);
  return tx;
}
function applyWalletSignaturesV1(k, asm, spend, signedInputs) {
  const kk = k;
  const tx = kk.Transaction.deserializeFromSafeJSON(asm.transaction.serializeToSafeJSON());
  const byIndex = new Map(signedInputs.map((s) => [s.index, s]));
  const sig65Of = (i) => {
    const s = byIndex.get(i);
    if (!s) throw new Error(`wallet did not sign input ${i}`);
    if (s.signature != null) {
      const b = bytesOfHex(String(s.signature).replace(/^0x/, ""));
      if (b.length === 64) return Uint8Array.from([...b, 1]);
      if (b.length !== 65 || b[64] !== 1) throw new Error(`input ${i}: signature is not 64 raw bytes or 65 bytes ending in SIGHASH_ALL (${b.length} bytes)`);
      return b;
    }
    return liftSignature65(s.signatureScript ?? "");
  };
  const inputs = tx.inputs;
  for (const i of asm.fundingInputIndexes) inputs[i].signatureScript = p2pkSigScript(sig65Of(i));
  for (const i of asm.tokenSignInputIndexes) inputs[i].signatureScript = spend.inputs[i].sign.withSignature(sig65Of(i));
  tx.inputs = inputs;
  assertInvocationsV1(tx, spend);
  return tx;
}
function parsePushesV1(bytes) {
  const out = [];
  let i = 0;
  while (i < bytes.length) {
    const op = bytes[i];
    let len = 0, hdr = 1, payload = null;
    if (op === 0) payload = new Uint8Array(0);
    else if (op >= 1 && op <= 75) len = op;
    else if (op === 76) {
      len = bytes[i + 1];
      hdr = 2;
    } else if (op === 77) {
      len = bytes[i + 1] | bytes[i + 2] << 8;
      hdr = 3;
    } else if (op === 78) {
      len = (bytes[i + 1] | bytes[i + 2] << 8 | bytes[i + 3] << 16 | bytes[i + 4] << 24) >>> 0;
      hdr = 5;
    } else if (op === 79) payload = Uint8Array.of(129);
    else if (op >= 81 && op <= 96) payload = Uint8Array.of(op - 80);
    else throw new Error(`non-push opcode 0x${op.toString(16)} at ${i}`);
    if (payload === null) {
      if (i + hdr + len > bytes.length) throw new Error("truncated data push");
      payload = bytes.slice(i + hdr, i + hdr + len);
    }
    out.push({ payload, raw: bytes.slice(i, i + hdr + len) });
    i += hdr + len;
  }
  return out;
}
function pushMinimalV1(p) {
  const n = p.length;
  if (n === 0) return Uint8Array.of(0);
  if (n === 1 && p[0] >= 1 && p[0] <= 16) return Uint8Array.of(80 + p[0]);
  if (n === 1 && p[0] === 129) return Uint8Array.of(79);
  if (n <= 75) return Uint8Array.from([n, ...p]);
  if (n <= 255) return Uint8Array.from([76, n, ...p]);
  if (n <= 65535) return Uint8Array.from([77, n & 255, n >> 8, ...p]);
  return Uint8Array.from([78, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255, ...p]);
}
var same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function assertInvocationsV1(tx, spend) {
  for (const [i, ci] of spend.inputs.entries()) {
    const script = String(tx.inputs[i].signatureScript ?? "");
    const pushes = parsePushesV1(bytesOfHex(script));
    if (pushes.length < 2) throw new Error(`input ${i} (${ci.role}): invocation needs a tag and a redeem push`);
    for (const [j, p] of pushes.entries()) if (!same(p.raw, pushMinimalV1(p.payload))) throw new Error(`input ${i} (${ci.role}): push ${j} is not PushMinimal`);
    if (pushes[pushes.length - 2].payload.length !== 4) throw new Error(`input ${i} (${ci.role}): dispatch tag push is not 4 bytes`);
    if (!same(pushes[pushes.length - 1].payload, ci.redeem)) throw new Error(`input ${i} (${ci.role}): the last push is not this input's redeem script`);
    if (ci.sign && script.includes("00".repeat(65))) throw new Error(`input ${i} (${ci.role}): holder signature placeholder is still present`);
  }
}
function describeSpendV1(spend) {
  return {
    inputs: spend.inputs.map((ci, index) => ({ index, role: ci.role, program: ci.invocation.program, entry: ci.invocation.entry, covid: ci.covid, signs: !!ci.sign })),
    nextStates: spend.inputs.flatMap((ci, inputIndex) => ci.invocation.program === "token" && ci.invocation.entry === "transfer" ? [{ inputIndex, states: ci.invocation.args[0] }] : [])
  };
}

// src/native/curveKcc20Tx.ts
var curveKcc20Tx_exports = {};
__export(curveKcc20Tx_exports, {
  CURVE_V1_STATE_LEN: () => CURVE_V1_STATE_LEN,
  MAX_BATCH: () => MAX_BATCH,
  MAX_MERGE_PIECES: () => MAX_MERGE_PIECES,
  MAX_SELL_PIECES: () => MAX_SELL_PIECES,
  MAX_TOKEN: () => MAX_TOKEN,
  OWNER_SCHEME: () => OWNER_SCHEME,
  SCALE: () => SCALE,
  buildCurveV1BatchBuy: () => buildCurveV1BatchBuy,
  buildCurveV1Buy: () => buildCurveV1Buy,
  buildCurveV1Genesis: () => buildCurveV1Genesis,
  buildCurveV1Graduate: () => buildCurveV1Graduate,
  buildCurveV1Init: () => buildCurveV1Init,
  buildCurveV1Sell: () => buildCurveV1Sell,
  curveTemplateFromCompiledV1: () => curveTemplateFromCompiledV1,
  curveV1Address: () => curveV1Address,
  curveV1Spk: () => curveV1Spk,
  encodeCurveV1State: () => encodeCurveV1State,
  materializeCurveV1Script: () => materializeCurveV1Script
});

// src/native/orderKcc20Tx.ts
var orderKcc20Tx_exports = {};
__export(orderKcc20Tx_exports, {
  MIN_ORDER_KAS: () => MIN_ORDER_KAS,
  ORDER_TOKEN_DUST: () => ORDER_TOKEN_DUST,
  ORDER_TX_FEE: () => ORDER_TX_FEE,
  ORDER_V1_STATE_LEN: () => ORDER_V1_STATE_LEN,
  buildOrderV1Genesis: () => buildOrderV1Genesis,
  buildOrderV1Refund: () => buildOrderV1Refund,
  encodeOrderV1State: () => encodeOrderV1State,
  materializeOrderV1Script: () => materializeOrderV1Script,
  orderEscrowV1: () => orderEscrowV1,
  orderFeesV1: () => orderFeesV1,
  orderSettleSigV1: () => orderSettleSigV1,
  orderTemplateFromCompiledV1: () => orderTemplateFromCompiledV1,
  orderV1Spk: () => orderV1Spk
});
var ORDER_V1_STATE_LEN = 117;
var MIN_ORDER_KAS = 50000000n;
var ORDER_TOKEN_DUST = 50000000n;
var ORDER_TX_FEE = 20000000n;
var SCALE3 = 1000000n;
var padFee4 = (f) => f > FEE_OUT_MIN ? f : FEE_OUT_MIN;
function orderTemplateFromCompiledV1(c, token) {
  const tags = assertFamilyTagsV1("order", c.dispatchTags);
  if (c.stateSpan.offset !== 1 || c.stateSpan.len !== ORDER_V1_STATE_LEN) throw new Error(`order state span {${c.stateSpan.offset},${c.stateSpan.len}} is not {1,117}`);
  if (!c.bytecodeHex.includes(hexOf5(token.templateHash))) throw new Error("this order template was not compiled against the given token template");
  return { prefix: c.prefix, suffix: c.suffix, templateHash: Uint8Array.from((c.templateHash.match(/../g) ?? []).map((b) => parseInt(b, 16))), tags, token };
}
function encodeOrderV1State(s) {
  if (s.curveCovid.length !== 32 || s.buyerIdentifier.length !== 32 || s.tokenCovid.length !== 32) throw new Error("order identifiers must be 32 bytes");
  if (!s.curveCovid.some(Boolean) || !s.buyerIdentifier.some(Boolean) || !s.tokenCovid.some(Boolean)) throw new Error("order identifiers must not be zero");
  if (s.kasIn < MIN_ORDER_KAS || s.kasIn % SCALE3 !== 0n || s.minTokenOut <= 0n || s.minTokenOut > 1000000000n) throw new Error("invalid order amount or minimum");
  return concat3([pushExplicit(s.curveCovid), pushExplicit(s.buyerIdentifier), pushExplicit(s.tokenCovid), pushExplicit(int8SM(s.kasIn)), pushExplicit(int8SM(s.minTokenOut))]);
}
var materializeOrderV1Script = (tpl, s) => concat3([tpl.prefix, encodeOrderV1State(s), tpl.suffix]);
var orderV1Spk = (k, redeem) => k.payToScriptHashScript(redeem);
var p2pkSpk4 = (k, pubkey) => {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
};
var orderFeesV1 = (kasIn, p) => ({ creator: padFee4(kasIn * p.creatorFeeBps / 10000n), platform: padFee4(kasIn * p.platformFeeBps / 10000n), devFund: padFee4(kasIn * p.devFundBps / 10000n) });
var orderEscrowV1 = (kasIn, p) => {
  const f = orderFeesV1(kasIn, p);
  return kasIn + ORDER_TOKEN_DUST + f.creator + f.platform + f.devFund + ORDER_TX_FEE;
};
function orderSettleSigV1(k, tpl, redeem, buyerOut) {
  const b = new SigScriptBuilder(k);
  pushTokenStateV1(b, tpl.token.templateHash, buyerOut);
  return b.data(tpl.tags.settle).redeem(redeem).drain();
}
var refundSig = (k, tpl, redeem, buyerWitness) => new SigScriptBuilder(k).int(BigInt(buyerWitness)).data(tpl.tags.refund).redeem(redeem).drain();
function buildOrderV1Genesis(k, tpl, state, fundingOutpoint, fees, network, outIndex = 0) {
  const redeem = materializeOrderV1Script(tpl, state), scriptPublicKey = orderV1Spk(k, redeem), value = orderEscrowV1(state.kasIn, fees);
  const orderCovid = genesisCovenantId(k, fundingOutpoint, [{ index: outIndex, value, scriptPublicKey }]);
  return { orderCovid, orderAddress: k.addressFromScriptPublicKey(scriptPublicKey, network)?.toString() ?? "", orderOutput: { value, scriptPublicKey }, redeem };
}
function buildOrderV1Refund(k, tpl, order, buyerWitness = 1) {
  const redeem = materializeOrderV1Script(tpl, order.state);
  return {
    family: "kcc20v1",
    kind: "refundOrder",
    inputs: [{ transactionId: order.transactionId, index: order.index, value: order.value, scriptPublicKey: orderV1Spk(k, redeem), redeem, covid: order.covid, role: "order", computeBudget: ORDER_V1_COMPUTE, signatureScript: refundSig(k, tpl, redeem, buyerWitness), invocation: { program: "order", entry: "refund", args: [BigInt(buyerWitness)] } }],
    outputs: [{ value: order.value, scriptPublicKey: p2pkSpk4(k, order.state.buyerIdentifier), role: "refund" }],
    economics: { refund: order.value },
    covids: { orderCovid: order.covid }
  };
}

// src/native/poolKcc20Tx.ts
var poolKcc20Tx_exports = {};
__export(poolKcc20Tx_exports, {
  MAX_SEED_SHARES: () => MAX_SEED_SHARES,
  MAX_SHARES: () => MAX_SHARES,
  MAX_TRADER_PIECES: () => MAX_TRADER_PIECES,
  OPEN_POOL_MIN_KAS_SOMPI: () => OPEN_POOL_MIN_KAS_SOMPI,
  POOL_V1_MAX_TOKEN_CAPPED: () => POOL_V1_MAX_TOKEN_CAPPED,
  POOL_V1_MAX_TOKEN_WIDE: () => POOL_V1_MAX_TOKEN_WIDE,
  POOL_V1_MAX_UNITS: () => POOL_V1_MAX_UNITS,
  POOL_V1_STATE_LEN: () => POOL_V1_STATE_LEN,
  addWithinBoundsV1: () => addWithinBoundsV1,
  buildPoolV1AddLiquidity: () => buildPoolV1AddLiquidity,
  buildPoolV1BindLp: () => buildPoolV1BindLp,
  buildPoolV1BindLpOpen: () => buildPoolV1BindLpOpen,
  buildPoolV1ClosePool: () => buildPoolV1ClosePool,
  buildPoolV1Genesis: () => buildPoolV1Genesis,
  buildPoolV1RemoveLiquidity: () => buildPoolV1RemoveLiquidity,
  buildPoolV1SwapKasForToken: () => buildPoolV1SwapKasForToken,
  buildPoolV1SwapTokenForKas: () => buildPoolV1SwapTokenForKas,
  encodePoolV1State: () => encodePoolV1State,
  isOpenPoolV1: () => isOpenPoolV1,
  materializePoolV1Script: () => materializePoolV1Script,
  maxAddKasUnitsV1: () => maxAddKasUnitsV1,
  openSeedSharesV1: () => openSeedSharesV1,
  poolBoundsV1: () => poolBoundsV1,
  poolTemplateFromCompiledV1: () => poolTemplateFromCompiledV1,
  poolV1Address: () => poolV1Address,
  poolV1GenesisState: () => poolV1GenesisState,
  poolV1Spk: () => poolV1Spk,
  quoteAddLiquidityExactV1: () => quoteAddLiquidityExactV1,
  quoteAddLiquidityV1: () => quoteAddLiquidity,
  quotePoolV1Buy: () => quotePoolCpBuy,
  quotePoolV1Sell: () => quotePoolCpSell,
  quoteRemoveLiquidityV1: () => quoteRemoveLiquidity,
  sellRoomV1: () => sellRoomV1
});
var POOL_V1_STATE_LEN = 93;
var MAX_TRADER_PIECES = 2;
var MAX_SEED_SHARES = 5000000n;
var OPEN_POOL_MIN_KAS_SOMPI = FEE_OUT_MIN;
var openLeg = (tpl, sompi) => isOpenPoolV1(tpl) && sompi < OPEN_POOL_MIN_KAS_SOMPI ? OPEN_POOL_MIN_KAS_SOMPI : sompi;
var p2pkSpk5 = (k, pubkey) => {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
};
var outpoint = (u) => ({ transactionId: u.transactionId, index: u.index });
var hexToBytes2 = (h) => Uint8Array.from((h.match(/../g) ?? []).map((b) => parseInt(b, 16)));
var noBlake3 = () => {
  throw new Error("a p2pkh-schnorr piece needs a BLAKE3 implementation (pass opts.blake3)");
};
var isOpenPoolV1 = (tpl) => tpl.program === "poolOpen";
function poolTemplateFromCompiledV1(c, params, token, program = "pool", schema = null) {
  const tags = assertFamilyTagsV1(program, c.dispatchTags);
  if (program === "poolOpen" ? params.lockedShares !== 0n : params.lockedShares < 1n) throw new Error(program === "poolOpen" ? "an open pool has no locked shares (lockedShares must be 0)" : "a LOCKED pool needs lockedShares >= 1 (0 is the open program)");
  if (c.stateSpan.offset !== 1 || c.stateSpan.len !== POOL_V1_STATE_LEN) throw new Error(`pool state span {${c.stateSpan.offset},${c.stateSpan.len}} is not {1,93}`);
  if (!c.bytecodeHex.includes(hexOf5(token.templateHash))) throw new Error("this pool was not compiled against the given token template");
  return { prefix: c.prefix, suffix: c.suffix, templateHash: hexToBytes2(c.templateHash), tags, params, token, program, bounds: poolBoundsV1(program, schema) };
}
var encodePoolV1State = (s) => {
  if (s.tokenCovid.length !== 32 || s.lpCovid.length !== 32) throw new Error("pool covenant ids must be 32 bytes");
  if (s.kasReserve < 0n || s.tokenReserve < 0n || s.totalShares < 0n) throw new Error("pool reserves must be non-negative");
  return concat3([pushExplicit(int8SM(s.kasReserve)), pushExplicit(int8SM(s.tokenReserve)), pushExplicit(s.tokenCovid), pushExplicit(int8SM(s.totalShares)), pushExplicit(s.lpCovid)]);
};
var materializePoolV1Script = (tpl, s) => concat3([tpl.prefix, encodePoolV1State(s), tpl.suffix]);
var poolV1Spk = (k, redeem) => k.payToScriptHashScript(redeem);
var poolV1Address = (k, tpl, s, network) => k.addressFromScriptPublicKey(poolV1Spk(k, materializePoolV1Script(tpl, s)), network)?.toString() ?? "";
function entrySig(k, tpl, entry, push, redeem) {
  const tag = tpl.tags[entry];
  if (!tag) throw new Error(`pool has no entry ${entry}`);
  const b = new SigScriptBuilder(k);
  push(b);
  return b.data(tag).redeem(redeem).drain();
}
function poolInput(k, tpl, utxo, poolCovid, entry, args, push) {
  const redeem = materializePoolV1Script(tpl, utxo.state);
  return { ...outpoint(utxo), value: utxo.state.kasReserve * SCALE, scriptPublicKey: poolV1Spk(k, redeem), redeem, covid: hexOf5(poolCovid), role: "pool", computeBudget: POOL_V1_COMPUTE, signatureScript: entrySig(k, tpl, entry, push, redeem), invocation: { program: tpl.program ?? "pool", entry, args } };
}
function poolOwnedLeader(k, token, u, amount, poolCovid, covid, role, nextStates) {
  const state = covenantOwnedV1(poolCovid, amount, u.extensionCommitment ?? ZERO322);
  const redeem = materializeKcc20V1Script(token, state);
  const witness = leaderWitnessV1(new Uint8Array(0));
  return { ...outpoint(u), value: u.value, scriptPublicKey: kcc20V1Spk(k, redeem), redeem, covid: hexOf5(covid), role, computeBudget: TOKEN_V1_COMPUTE, signatureScript: transferSigScriptV1(k, token, redeem, nextStates, witness), invocation: { program: "token", entry: "transfer", args: [nextStates, witness] } };
}
function holderDelegator(k, token, piece, holderPubkey, covid, role, blake3Of) {
  assertHolderPieceV1(piece.state, holderPubkey, blake3Of);
  const redeem = materializeKcc20V1Script(token, piece.state);
  const withSignature = (sig65) => transferDelegatorSigScriptV1(k, token, redeem, authorityV1(piece.state, sig65, holderPubkey));
  return { ...outpoint(piece), value: piece.value, scriptPublicKey: kcc20V1Spk(k, redeem), redeem, covid: hexOf5(covid), role, computeBudget: TOKEN_V1_COMPUTE, signatureScript: withSignature(SIG65_PLACEHOLDER), invocation: { program: "token", entry: "transfer_delegator", args: [authorityV1(piece.state, SIG65_PLACEHOLDER, holderPubkey)] }, sign: { holderPubkey, ownerScheme: piece.state.ownerScheme, withSignature } };
}
var covOut = (value, spk, role, covid, authorizingInput) => ({ value, scriptPublicKey: spk, role, covenant: { covid: typeof covid === "string" ? covid : hexOf5(covid), authorizingInput } });
var feeOut = (k, value, owner, role) => ({ value, scriptPublicKey: p2pkSpk5(k, owner), role });
var req = (q, what) => {
  if (q == null) throw new Error(`${what}: no quote for these amounts`);
  return q;
};
var creatorSlot = (k, tpl, q, traderPubkey) => isOpenPoolV1(tpl) && q.creatorFee + (q.creatorFloorRent ?? 0n) === 0n ? feeOut(k, FEE_OUT_MIN, traderPubkey, "traderSlot") : feeOut(k, q.creatorOut, tpl.params.creatorFeeOwner, "creatorFee");
function quoteAddLiquidityExactV1(state, maxKasUnits) {
  const K = state.kasReserve, T = state.tokenReserve, S = state.totalShares;
  if (K < 1n || T < 1n || S < 1n || maxKasUnits < 1n) return null;
  let dShares = S * maxKasUnits / K;
  if (dShares < 1n) return null;
  const dKas = (dShares * K + S - 1n) / S;
  dShares = S * dKas / K;
  const dToken = (T * dShares + S - 1n) / S;
  if (dToken < 1n) return null;
  return { dKas, dToken, dShares, newKas: K + dKas, newToken: T + dToken, newShares: S + dShares };
}
var POOL_V1_MAX_UNITS = 900000000n;
var POOL_V1_MAX_TOKEN_CAPPED = 1000000000n;
var POOL_V1_MAX_TOKEN_WIDE = 4000000000000000000n;
var CAPPED_OPEN_SCHEMAS_V1 = /* @__PURE__ */ new Set(["6509b4fb3f38", "aef9d6ae0e3d", "6b7ec42cd29a"]);
var poolBoundsV1 = (program, schema) => ({
  maxUnits: POOL_V1_MAX_UNITS,
  maxToken: program === "poolOpen" && !CAPPED_OPEN_SCHEMAS_V1.has(String(schema ?? "").toLowerCase().slice(0, 12)) ? POOL_V1_MAX_TOKEN_WIDE : POOL_V1_MAX_TOKEN_CAPPED
});
var addWithinBoundsV1 = (q, b) => q.dKas <= b.maxUnits && q.dToken <= b.maxToken && q.dShares <= MAX_SHARES && q.newKas <= b.maxUnits && q.newToken <= b.maxToken && q.newShares < MAX_SHARES;
function maxAddKasUnitsV1(state, b, quote = quoteAddLiquidityExactV1) {
  const K = state.kasReserve, S = state.totalShares;
  if (K < 1n || state.tokenReserve < 1n || S < 1n || K >= b.maxUnits) return 0n;
  const fits = (d) => {
    try {
      const q = quote(state, d);
      return !!q && addWithinBoundsV1(q, b);
    } catch {
      return false;
    }
  };
  let lo = (K + S - 1n) / S, hi = b.maxUnits - K;
  if (lo > hi || !fits(lo)) return 0n;
  while (lo < hi) {
    const mid = (lo + hi + 1n) / 2n;
    if (fits(mid)) lo = mid;
    else hi = mid - 1n;
  }
  return lo;
}
var sellRoomV1 = (state, b) => state.tokenReserve < b.maxToken ? b.maxToken - state.tokenReserve : 0n;
function buildPoolV1SwapKasForToken(k, tpl, utxo, poolCovid, traderPubkey, kasInSompi, opts = {}) {
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const q = req(quotePoolCpBuy(utxo.state, tpl.params, kasInSompi), "swapKasForToken");
  const { tokenCovid: A, totalShares, lpCovid } = utxo.state;
  const ext = utxo.tokenUtxo.extensionCommitment ?? ZERO322;
  const poolTokenOut = covenantOwnedV1(poolCovid, q.newToken, ext), traderOut = p2pkOwnedV1(traderPubkey, q.tokenOut, ext);
  const traderWitness = 2;
  const nextStates = [poolTokenOut, traderOut];
  const inputs = [
    poolInput(k, tpl, utxo, poolCovid, "swapKasForToken", [q.kasInUnits, q.tokenOut, poolTokenOut, traderOut, BigInt(traderWitness), traderPubkey], (b) => {
      b.int(q.kasInUnits).int(q.tokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, poolTokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, traderOut);
      b.int(BigInt(traderWitness)).data(traderPubkey);
    }),
    poolOwnedLeader(k, tpl.token, utxo.tokenUtxo, utxo.state.tokenReserve, poolCovid, A, "poolToken", nextStates)
  ];
  const outputs = [
    covOut(q.newKas * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, { ...utxo.state, kasReserve: q.newKas, tokenReserve: q.newToken, totalShares, lpCovid })), "pool", poolCovid, 0),
    covOut(continuationValue(dust, utxo.tokenUtxo.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolTokenOut)), "poolToken", A, 1),
    covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, traderOut)), "trader", A, 1),
    creatorSlot(k, tpl, q, traderPubkey),
    feeOut(k, q.platformOut, tpl.params.platformFeeOwner, "platformFee")
  ];
  const creatorOut = outputs[3].role === "traderSlot" ? 0n : q.creatorOut;
  return { family: "kcc20v1", kind: "swapKasForToken", inputs, outputs, economics: { kasIn: q.kasIn, tokenOut: q.tokenOut, creatorOut, platformOut: q.platformOut }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(A) }, quote: q };
}
function buildPoolV1SwapTokenForKas(k, tpl, utxo, poolCovid, traderPubkey, traderTokens, tokenIn, opts = {}) {
  if (traderTokens.length < 1 || traderTokens.length > MAX_TRADER_PIECES) throw new Error(`a swap sells 1..${MAX_TRADER_PIECES} pieces`);
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake3;
  const q = req(quotePoolCpSell(utxo.state, tpl.params, tokenIn), "swapTokenForKas");
  const traderIn = traderTokens.reduce((s, t) => s + t.state.amount, 0n);
  const change = traderIn - tokenIn;
  if (change < 0n) throw new Error("trader pieces hold less than the sell amount");
  const { tokenCovid: A } = utxo.state;
  const ext = utxo.tokenUtxo.extensionCommitment ?? ZERO322;
  const poolTokenOut = covenantOwnedV1(poolCovid, q.newToken, ext);
  const traderChangeOut = changeLikeV1(traderTokens[0].state, change > 0n ? change : 1n, ext);
  const traderWitness = 2 + traderTokens.length;
  const nextStates = change > 0n ? [poolTokenOut, traderChangeOut] : [poolTokenOut];
  const kasLeg = q.kasOut - q.creatorFee - q.platformFee;
  const inputs = [
    poolInput(k, tpl, utxo, poolCovid, "swapTokenForKas", [q.kasOutUnits, poolTokenOut, traderChangeOut, BigInt(traderWitness), traderPubkey], (b) => {
      b.int(q.kasOutUnits);
      pushTokenStateV1(b, tpl.token.templateHash, poolTokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, traderChangeOut);
      b.int(BigInt(traderWitness)).data(traderPubkey);
    }),
    poolOwnedLeader(k, tpl.token, utxo.tokenUtxo, utxo.state.tokenReserve, poolCovid, A, "poolToken", nextStates),
    ...traderTokens.map((piece) => holderDelegator(k, tpl.token, piece, traderPubkey, A, "traderToken", blake3Of))
  ];
  const outputs = [
    covOut(q.newKas * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, { ...utxo.state, kasReserve: q.newKas, tokenReserve: q.newToken })), "pool", poolCovid, 0),
    covOut(continuationValue(dust, utxo.tokenUtxo.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolTokenOut)), "poolToken", A, 1),
    creatorSlot(k, tpl, q, traderPubkey),
    feeOut(k, q.platformOut, tpl.params.platformFeeOwner, "platformFee"),
    feeOut(k, kasLeg, traderPubkey, "traderKas")
    // SWAP_KAS_OUT = 4
  ];
  if (change > 0n) outputs.push(covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, traderChangeOut)), "traderChange", A, 1));
  const creatorOut = outputs[2].role === "traderSlot" ? 0n : q.creatorOut;
  return { family: "kcc20v1", kind: "swapTokenForKas", inputs, outputs, economics: { tokenIn, kasOut: q.kasOut, change, kasLeg, creatorOut, platformOut: q.platformOut }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(A) }, quote: q };
}
function buildPoolV1AddLiquidity(k, tpl, utxo, lpInventory, poolCovid, lpCovid, deposit, lpPubkey, dKas, opts = {}) {
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake3;
  if (!utxo.state.lpCovid.some(Boolean)) throw new Error("the pool has not bound its LP token yet (bindLp first)");
  if (hexOf5(utxo.state.lpCovid) !== hexOf5(lpCovid)) throw new Error("lpCovid does not match the pool state");
  const q = req(quoteAddLiquidityExactV1(utxo.state, dKas), "addLiquidity");
  if (deposit.state.amount !== q.dToken) throw new Error(`the deposit piece must hold exactly ${q.dToken} tokens (split first)`);
  if (lpInventory.amount !== MAX_SHARES - utxo.state.totalShares) throw new Error("LP inventory does not match the pool state");
  const { tokenCovid: A } = utxo.state;
  const ext = utxo.tokenUtxo.extensionCommitment ?? ZERO322, lpExt = lpInventory.extensionCommitment ?? ZERO322;
  const poolTokenOut = covenantOwnedV1(poolCovid, q.newToken, ext);
  const poolLpOut = covenantOwnedV1(poolCovid, MAX_SHARES - q.newShares, lpExt);
  const lpSharesOut = p2pkOwnedV1(lpPubkey, q.dShares, lpExt);
  const lpWitness = 4;
  const inputs = [
    poolInput(k, tpl, utxo, poolCovid, "addLiquidity", [q.dKas, q.dToken, q.dShares, poolTokenOut, poolLpOut, lpSharesOut, BigInt(lpWitness), lpPubkey], (b) => {
      b.int(q.dKas).int(q.dToken).int(q.dShares);
      pushTokenStateV1(b, tpl.token.templateHash, poolTokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, poolLpOut);
      pushTokenStateV1(b, tpl.token.templateHash, lpSharesOut);
      b.int(BigInt(lpWitness)).data(lpPubkey);
    }),
    poolOwnedLeader(k, tpl.token, utxo.tokenUtxo, utxo.state.tokenReserve, poolCovid, A, "poolToken", [poolTokenOut]),
    holderDelegator(k, tpl.token, deposit, lpPubkey, A, "deposit", blake3Of),
    poolOwnedLeader(k, tpl.token, lpInventory, lpInventory.amount, poolCovid, lpCovid, "lpInventory", [poolLpOut, lpSharesOut])
  ];
  const outputs = [
    covOut(q.newKas * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, { ...utxo.state, kasReserve: q.newKas, tokenReserve: q.newToken, totalShares: q.newShares })), "pool", poolCovid, 0),
    covOut(continuationValue(dust, utxo.tokenUtxo.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolTokenOut)), "poolToken", A, 1),
    covOut(continuationValue(dust, lpInventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolLpOut)), "poolLp", lpCovid, 3),
    covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, lpSharesOut)), "lpShares", lpCovid, 3)
  ];
  return { family: "kcc20v1", kind: "addLiquidity", inputs, outputs, economics: { dKas: q.dKas, dToken: q.dToken, dShares: q.dShares }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(A), lpCovid: hexOf5(lpCovid) }, quote: q };
}
function buildPoolV1RemoveLiquidity(k, tpl, utxo, lpInventory, poolCovid, lpCovid, lpShares, lpPubkey, opts = {}) {
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake3;
  if (hexOf5(utxo.state.lpCovid) !== hexOf5(lpCovid)) throw new Error("lpCovid does not match the pool state");
  if (isOpenPoolV1(tpl) && lpShares.state.amount >= utxo.state.totalShares) throw new Error("withdrawing every share closes the pool (closePool), the last share never leaves through removeLiquidity");
  const q = quoteRemoveLiquidity(utxo.state, { lockedShares: tpl.params.lockedShares }, lpShares.state.amount);
  if (isOpenPoolV1(tpl) && q.newKas * SCALE < OPEN_POOL_MIN_KAS_SOMPI) throw new Error(`this withdrawal would leave ${q.newKas * SCALE} sompi in the pool, under ${OPEN_POOL_MIN_KAS_SOMPI} (KIP-9 storage mass): withdraw fewer shares, or close the pool with every share`);
  if (lpInventory.amount !== MAX_SHARES - utxo.state.totalShares) throw new Error("LP inventory does not match the pool state");
  const { tokenCovid: A } = utxo.state;
  const ext = utxo.tokenUtxo.extensionCommitment ?? ZERO322, lpExt = lpInventory.extensionCommitment ?? ZERO322;
  const poolTokenOut = covenantOwnedV1(poolCovid, q.newToken, ext);
  const lpTokenOut = p2pkOwnedV1(lpPubkey, q.dToken > 0n ? q.dToken : 1n, ext);
  const poolLpOut = covenantOwnedV1(poolCovid, MAX_SHARES - q.newShares, lpExt);
  const lpWitness = 4;
  const inputs = [
    poolInput(k, tpl, utxo, poolCovid, "removeLiquidity", [q.dShares, q.dKas, q.dToken, poolTokenOut, lpTokenOut, poolLpOut, BigInt(lpWitness), lpPubkey], (b) => {
      b.int(q.dShares).int(q.dKas).int(q.dToken);
      pushTokenStateV1(b, tpl.token.templateHash, poolTokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, lpTokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, poolLpOut);
      b.int(BigInt(lpWitness)).data(lpPubkey);
    }),
    poolOwnedLeader(k, tpl.token, utxo.tokenUtxo, utxo.state.tokenReserve, poolCovid, A, "poolToken", q.dToken > 0n ? [poolTokenOut, lpTokenOut] : [poolTokenOut]),
    poolOwnedLeader(k, tpl.token, lpInventory, lpInventory.amount, poolCovid, lpCovid, "lpInventory", [poolLpOut]),
    holderDelegator(k, tpl.token, lpShares, lpPubkey, lpCovid, "lpShares", blake3Of)
  ];
  const outputs = [
    covOut(q.newKas * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, { ...utxo.state, kasReserve: q.newKas, tokenReserve: q.newToken, totalShares: q.newShares })), "pool", poolCovid, 0),
    covOut(continuationValue(dust, utxo.tokenUtxo.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolTokenOut)), "poolToken", A, 1)
  ];
  if (q.dKas > 0n) outputs.push(feeOut(k, openLeg(tpl, q.dKas * SCALE), lpPubkey, "lpKas"));
  if (q.dToken > 0n) outputs.push(covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, lpTokenOut)), "lpToken", A, 1));
  outputs.push(covOut(continuationValue(dust, lpInventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolLpOut)), "poolLp", lpCovid, 2));
  return { family: "kcc20v1", kind: "removeLiquidity", inputs, outputs, economics: { dShares: q.dShares, dKas: q.dKas, dToken: q.dToken }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(A), lpCovid: hexOf5(lpCovid) }, quote: q };
}
var poolV1GenesisState = (tpl, tokenCovid, k0, t0) => ({ kasReserve: k0, tokenReserve: t0, tokenCovid, totalShares: isOpenPoolV1(tpl) ? openSeedSharesV1(k0) : tpl.params.lockedShares, lpCovid: ZERO322 });
var openSeedSharesV1 = (kasReserve) => kasReserve < MAX_SEED_SHARES ? kasReserve : MAX_SEED_SHARES;
function buildPoolV1Genesis(k, tpl, tokenCovid, pieces, seederPubkey, k0, t0, opts = {}) {
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake3;
  if (tokenCovid.length !== 32 || tokenCovid.every((b) => b === 0)) throw new Error("tokenCovid must be a non-zero 32-byte covenant id");
  if (pieces.length < 1 || pieces.length > MAX_TRADER_PIECES) throw new Error(`a pool genesis spends 1..${MAX_TRADER_PIECES} of the seeder's pieces`);
  if (k0 < 1n || k0 > tpl.bounds.maxUnits) throw new Error(`k0 must be 1..${tpl.bounds.maxUnits} KAS units (SCALE 1e6 sompi)`);
  if (t0 < 1n || t0 > tpl.bounds.maxToken) throw new Error(`t0 must be 1..${tpl.bounds.maxToken} raw token units`);
  const locked = tpl.params.lockedShares;
  if (!isOpenPoolV1(tpl) && (locked < 1n || locked >= MAX_SHARES)) throw new Error("lockedShares must be 1..MAX_SHARES-1 (bindLp requires it)");
  for (const p of pieces) assertHolderPieceV1(p.state, seederPubkey, blake3Of);
  const total = pieces.reduce((s, p) => s + p.state.amount, 0n);
  if (total < t0) throw new Error(`the seeder's pieces hold ${total}, less than the ${t0} to seed`);
  const state = poolV1GenesisState(tpl, tokenCovid, k0, t0);
  const poolSpk = poolV1Spk(k, materializePoolV1Script(tpl, state));
  const poolCovidHex = genesisCovenantId(k, outpoint(pieces[0]), [{ index: 0, value: k0 * SCALE, scriptPublicKey: poolSpk }]);
  const P = covidToBytes(poolCovidHex);
  if (hexOf5(P) === hexOf5(tokenCovid)) throw new Error("pool covenant id collides with the token covenant id");
  const first = pieces[0].state, ext = first.extensionCommitment;
  const reserve = covenantOwnedV1(P, t0, ext);
  const change = total - t0;
  const nextStates = change > 0n ? [reserve, changeLikeV1(first, change, ext)] : [reserve];
  const leaderRedeem = materializeKcc20V1Script(tpl.token, first);
  const leaderWith = (sig65) => transferSigScriptV1(k, tpl.token, leaderRedeem, nextStates, leaderWitnessV1(authorityV1(first, sig65, seederPubkey)));
  const inputs = [{
    ...outpoint(pieces[0]),
    value: pieces[0].value,
    scriptPublicKey: kcc20V1Spk(k, leaderRedeem),
    redeem: leaderRedeem,
    covid: hexOf5(tokenCovid),
    role: "seederLeader",
    computeBudget: TOKEN_V1_COMPUTE,
    signatureScript: leaderWith(SIG65_PLACEHOLDER),
    invocation: { program: "token", entry: "transfer", args: [nextStates, leaderWitnessV1(authorityV1(first, SIG65_PLACEHOLDER, seederPubkey))] },
    sign: { holderPubkey: seederPubkey, ownerScheme: first.ownerScheme, withSignature: leaderWith }
  }];
  for (const piece of pieces.slice(1)) inputs.push(holderDelegator(k, tpl.token, piece, seederPubkey, tokenCovid, "seederDelegator", blake3Of));
  const outputs = [
    covOut(k0 * SCALE, poolSpk, "pool", P, 0),
    covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, reserve)), "poolToken", tokenCovid, 0)
  ];
  if (change > 0n) outputs.push(covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, nextStates[1])), "seederChange", tokenCovid, 0));
  return { family: "kcc20v1", kind: "poolGenesis", inputs, outputs, economics: { k0, t0, change, pieces: BigInt(pieces.length), lockedShares: locked }, covids: { poolCovid: poolCovidHex, tokenCovid: hexOf5(tokenCovid) }, poolCovidHex, state, poolSpk };
}
function buildPoolV1BindLp(k, tpl, utxo, poolCovid, opts = {}) {
  if (isOpenPoolV1(tpl)) return buildPoolV1BindLpOpen(k, tpl, utxo, poolCovid, opts);
  if (utxo.state.lpCovid.some(Boolean)) throw new Error("the pool already bound its LP token");
  if (utxo.state.totalShares !== tpl.params.lockedShares) throw new Error("bindLp runs on the freshly graduated pool (totalShares == lockedShares)");
  const dust = opts.lpDust ?? COVENANT_DUST;
  const lpInventory = covenantOwnedV1(poolCovid, MAX_SHARES - tpl.params.lockedShares);
  const lpSpk = kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, lpInventory));
  const boundLp = genesisCovenantId(k, outpoint(utxo), [{ index: 1, value: dust, scriptPublicKey: lpSpk }]);
  const newState = { ...utxo.state, lpCovid: covidToBytes(boundLp) };
  const inputs = [poolInput(k, tpl, utxo, poolCovid, "bindLp", [lpInventory, tpl.token.prefix, tpl.token.suffix], (b) => {
    pushTokenStateV1(b, tpl.token.templateHash, lpInventory);
    b.data(tpl.token.prefix).data(tpl.token.suffix);
  })];
  const outputs = [
    covOut(utxo.state.kasReserve * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, newState)), "pool", poolCovid, 0),
    covOut(dust, lpSpk, "lpInventory", boundLp, 0)
  ];
  return { family: "kcc20v1", kind: "bindLp", inputs, outputs, economics: { lpInventory: lpInventory.amount }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(utxo.state.tokenCovid), lpCovid: boundLp } };
}
function buildPoolV1BindLpOpen(k, tpl, utxo, poolCovid, opts = {}) {
  if (!isOpenPoolV1(tpl)) throw new Error("bindLpOpen is the OPEN pool's bind");
  if (utxo.state.lpCovid.some(Boolean)) throw new Error("the pool already bound its LP token");
  const dust = opts.lpDust ?? COVENANT_DUST;
  const seed = openSeedSharesV1(utxo.state.kasReserve);
  if (seed < 1n) throw new Error("an empty pool cannot bind");
  const lpInventory = covenantOwnedV1(poolCovid, MAX_SHARES - seed);
  const seedShares = p2pkOwnedV1(tpl.params.creatorFeeOwner, seed);
  const invSpk = kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, lpInventory)), seedSpk = kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, seedShares));
  const boundLp = genesisCovenantId(k, outpoint(utxo), [{ index: 1, value: dust, scriptPublicKey: invSpk }, { index: 2, value: dust, scriptPublicKey: seedSpk }]);
  const newState = { ...utxo.state, totalShares: seed, lpCovid: covidToBytes(boundLp) };
  const inputs = [poolInput(k, tpl, utxo, poolCovid, "bindLpOpen", [lpInventory, seedShares, tpl.token.prefix, tpl.token.suffix], (b) => {
    pushTokenStateV1(b, tpl.token.templateHash, lpInventory);
    pushTokenStateV1(b, tpl.token.templateHash, seedShares);
    b.data(tpl.token.prefix).data(tpl.token.suffix);
  })];
  const outputs = [
    covOut(utxo.state.kasReserve * SCALE, poolV1Spk(k, materializePoolV1Script(tpl, newState)), "pool", poolCovid, 0),
    covOut(dust, invSpk, "lpInventory", boundLp, 0),
    covOut(dust, seedSpk, "seedShares", boundLp, 0)
  ];
  return { family: "kcc20v1", kind: "bindLpOpen", inputs, outputs, economics: { lpInventory: lpInventory.amount, seedShares: seed }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(utxo.state.tokenCovid), lpCovid: boundLp } };
}
function buildPoolV1ClosePool(k, tpl, utxo, lpInventory, poolCovid, lpCovid, lpShares, lpPubkey, opts = {}) {
  if (!isOpenPoolV1(tpl)) throw new Error("only an OPEN pool can be closed (a LOCKED pool keeps its floor forever)");
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake3;
  if (hexOf5(utxo.state.lpCovid) !== hexOf5(lpCovid) || !lpCovid.some(Boolean)) throw new Error("lpCovid does not match the pool state");
  if (lpShares.state.amount !== utxo.state.totalShares) throw new Error(`closing needs every outstanding share in one piece (${utxo.state.totalShares}); this piece holds ${lpShares.state.amount} \u2014 merge your LP pieces first, or withdraw part instead`);
  if (lpInventory.amount !== MAX_SHARES - utxo.state.totalShares) throw new Error("LP inventory does not match the pool state");
  const { tokenCovid: A } = utxo.state;
  const ext = utxo.tokenUtxo.extensionCommitment ?? ZERO322, lpExt = lpInventory.extensionCommitment ?? ZERO322;
  const tokenPayout = p2pkOwnedV1(lpPubkey, utxo.state.tokenReserve, ext);
  const retired = p2pkOwnedV1(lpPubkey, MAX_SHARES, lpExt);
  const lpWitness = 4;
  const inputs = [
    poolInput(k, tpl, utxo, poolCovid, "closePool", [tokenPayout, retired, BigInt(lpWitness), lpPubkey], (b) => {
      pushTokenStateV1(b, tpl.token.templateHash, tokenPayout);
      pushTokenStateV1(b, tpl.token.templateHash, retired);
      b.int(BigInt(lpWitness)).data(lpPubkey);
    }),
    poolOwnedLeader(k, tpl.token, utxo.tokenUtxo, utxo.state.tokenReserve, poolCovid, A, "poolToken", [tokenPayout]),
    poolOwnedLeader(k, tpl.token, lpInventory, lpInventory.amount, poolCovid, lpCovid, "lpInventory", [retired]),
    holderDelegator(k, tpl.token, lpShares, lpPubkey, lpCovid, "lpShares", blake3Of)
  ];
  const outputs = [
    feeOut(k, openLeg(tpl, utxo.state.kasReserve * SCALE), lpPubkey, "lpKas"),
    // CLOSE_KAS_OUT = 0
    covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, tokenPayout)), "lpToken", A, 1),
    covOut(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, retired)), "retiredLp", lpCovid, 2)
  ];
  return { family: "kcc20v1", kind: "closePool", inputs, outputs, economics: { dShares: utxo.state.totalShares, dKas: utxo.state.kasReserve, dToken: utxo.state.tokenReserve }, covids: { poolCovid: hexOf5(poolCovid), tokenCovid: hexOf5(A), lpCovid: hexOf5(lpCovid) } };
}

// src/native/curveKcc20Tx.ts
var MAX_TOKEN = 1000000000n;
var MAX_MERGE_PIECES = 2;
var MAX_SELL_PIECES = 2;
var MAX_BATCH = 2;
var CURVE_V1_STATE_LEN = 44;
var padFee5 = (f) => f > FEE_OUT_MIN ? f : FEE_OUT_MIN;
var p2pkSpk6 = (k, pubkey) => {
  const sb = new k.ScriptBuilder();
  sb.addData(pubkey).addOp(172);
  return new k.ScriptPublicKey(0, sb.drain());
};
var outpoint2 = (u) => ({ transactionId: u.transactionId, index: u.index });
function curveTemplateFromCompiledV1(c, params, token) {
  const tags = assertFamilyTagsV1("curve", c.dispatchTags);
  if (c.stateSpan.offset !== 1 || c.stateSpan.len !== CURVE_V1_STATE_LEN) throw new Error(`curve state span {${c.stateSpan.offset},${c.stateSpan.len}} is not {1,44}`);
  if (!c.bytecodeHex.includes(hexOf5(token.templateHash))) throw new Error("this curve was not compiled against the given token template");
  for (const key of ["creatorFeeOwner", "platformFeeOwner", "devFundOwner", "creatorIdentifier"]) if (params[key].length !== 32) throw new Error(`${key} must be 32 bytes`);
  return { prefix: c.prefix, suffix: c.suffix, templateHash: hexToBytes3(c.templateHash), tags, params, token };
}
var hexToBytes3 = (h) => Uint8Array.from((h.match(/../g) ?? []).map((b) => parseInt(b, 16)));
var encodeCurveV1State = (s) => {
  if (s.tokenCovid.length !== 32) throw new Error("tokenCovid must be 32 bytes");
  if (s.tokenReserve < 0n) throw new Error("tokenReserve must be non-negative");
  return concat3([pushExplicit(Uint8Array.of(s.graduated ? 1 : 0)), pushExplicit(s.tokenCovid), pushExplicit(int8SM(s.tokenReserve))]);
};
var materializeCurveV1Script = (tpl, s) => concat3([tpl.prefix, encodeCurveV1State(s), tpl.suffix]);
var curveV1Spk = (k, redeem) => k.payToScriptHashScript(redeem);
var curveV1Address = (k, tpl, s, network) => k.addressFromScriptPublicKey(curveV1Spk(k, materializeCurveV1Script(tpl, s)), network)?.toString() ?? "";
function entrySig2(k, tpl, entry, push, redeem) {
  const tag = tpl.tags[entry];
  if (!tag) throw new Error(`curve has no entry ${entry}`);
  const b = new SigScriptBuilder(k);
  push(b);
  return b.data(tag).redeem(redeem).drain();
}
function curveInput(k, tpl, utxo, curveCovid, entry, args, push) {
  const redeem = materializeCurveV1Script(tpl, utxo.state);
  return { ...outpoint2(utxo), value: utxo.realKas, scriptPublicKey: curveV1Spk(k, redeem), redeem, covid: hexOf5(curveCovid), role: "curve", computeBudget: CURVE_V1_COMPUTE, signatureScript: entrySig2(k, tpl, entry, push, redeem), invocation: { program: "curve", entry, args } };
}
function inventoryLeader(k, tpl, inv, curveCovid, tokenCovid, nextStates) {
  const state = covenantOwnedV1(curveCovid, inv.amount, inv.extensionCommitment ?? ZERO322);
  const redeem = materializeKcc20V1Script(tpl.token, state);
  const witness = leaderWitnessV1(new Uint8Array(0));
  return { ...outpoint2(inv), value: inv.value, scriptPublicKey: kcc20V1Spk(k, redeem), redeem, covid: hexOf5(tokenCovid), role: "inventory", computeBudget: TOKEN_V1_COMPUTE, signatureScript: transferSigScriptV1(k, tpl.token, redeem, nextStates, witness), invocation: { program: "token", entry: "transfer", args: [nextStates, witness] } };
}
function holderDelegator2(k, token, piece, holderPubkey, tokenCovid, role, blake3Of) {
  assertHolderPieceV1(piece.state, holderPubkey, blake3Of);
  const redeem = materializeKcc20V1Script(token, piece.state);
  const withSignature = (sig65) => transferDelegatorSigScriptV1(k, token, redeem, authorityV1(piece.state, sig65, holderPubkey));
  return { ...outpoint2(piece), value: piece.value, scriptPublicKey: kcc20V1Spk(k, redeem), redeem, covid: hexOf5(tokenCovid), role, computeBudget: TOKEN_V1_COMPUTE, signatureScript: withSignature(SIG65_PLACEHOLDER), invocation: { program: "token", entry: "transfer_delegator", args: [authorityV1(piece.state, SIG65_PLACEHOLDER, holderPubkey)] }, sign: { holderPubkey, ownerScheme: piece.state.ownerScheme, withSignature } };
}
var covOut2 = (value, spk, role, covid, authorizingInput) => ({ value, scriptPublicKey: spk, role, covenant: { covid: typeof covid === "string" ? covid : hexOf5(covid), authorizingInput } });
var feeOut2 = (k, value, owner, role) => ({ value, scriptPublicKey: p2pkSpk6(k, owner), role });
function buildCurveV1Genesis(k, tpl, fundingOutpoint, seedKas, network, curveOutIndex = 0) {
  if (seedKas <= 0n || seedKas % SCALE !== 0n) throw new Error("the seed must be a positive multiple of SCALE (0.01 KAS)");
  const redeem = materializeCurveV1Script(tpl, { graduated: false, tokenCovid: ZERO322, tokenReserve: 0n });
  const spk = curveV1Spk(k, redeem);
  const curveCovid = genesisCovenantId(k, fundingOutpoint, [{ index: curveOutIndex, value: seedKas, scriptPublicKey: spk }]);
  return { curveCovid, curveAddress: k.addressFromScriptPublicKey(spk, network)?.toString() ?? "", curveOutput: { value: seedKas, scriptPublicKey: spk }, redeem };
}
function buildCurveV1Init(k, tpl, utxo, curveCovid, inventoryAmount, devAmount, genesisOutpoint, opts = {}) {
  if (hexOf5(tpl.params.creatorIdentifier) !== hexOf5(tpl.params.creatorFeeOwner)) throw new Error("init is unsatisfiable unless creatorIdentifier == creatorFeeOwner (the covenant requires the witness input to be both)");
  if (inventoryAmount < 1n) throw new Error("inventory must be >= 1");
  if (devAmount < 1n) throw new Error('dev allocation must be >= 1 (use 1 for "no dev")');
  if (inventoryAmount > MAX_TOKEN - devAmount) throw new Error("inventory + dev allocation exceeds the 1,000,000,000 token cap");
  if (utxo.state.tokenCovid.some(Boolean)) throw new Error("this curve is already bound to a token");
  const dust = opts.tokenDust ?? COVENANT_DUST;
  const inventory = covenantOwnedV1(curveCovid, inventoryAmount);
  const devAlloc = p2pkOwnedV1(tpl.params.creatorIdentifier, devAmount);
  const invSpk = kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, inventory)), devSpk = kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, devAlloc));
  const tokenCovidHex = genesisCovenantId(k, outpoint2(utxo), [{ index: 1, value: dust, scriptPublicKey: invSpk }, { index: 2, value: dust, scriptPublicKey: devSpk }]);
  const tokenCovid = covidToBytes(tokenCovidHex);
  const newRedeem = materializeCurveV1Script(tpl, { graduated: false, tokenCovid, tokenReserve: inventoryAmount });
  const genTxid = /^[0-9a-f]{64}$/i.test(String(genesisOutpoint?.transactionId ?? "")) ? covidToBytes(genesisOutpoint.transactionId) : null;
  const genIndex = Number(genesisOutpoint?.index);
  if (!genTxid || !Number.isInteger(genIndex) || genIndex < 0 || genIndex > 65535) throw new Error("init needs the outpoint that authorized the curve genesis (a 32-byte txid and an index in [0, 65535]) for its singleton proof");
  const args = [1n, inventory, devAlloc, tpl.token.prefix, tpl.token.suffix, genTxid, BigInt(genIndex)];
  const inputs = [curveInput(k, tpl, utxo, curveCovid, "init", args, (b) => {
    b.int(1n);
    pushTokenStateV1(b, tpl.token.templateHash, inventory);
    pushTokenStateV1(b, tpl.token.templateHash, devAlloc);
    b.data(tpl.token.prefix).data(tpl.token.suffix);
    b.data(genTxid).int(BigInt(genIndex));
  })];
  const outputs = [
    covOut2(utxo.realKas, curveV1Spk(k, newRedeem), "curve", curveCovid, 0),
    covOut2(dust, invSpk, "inventory", tokenCovidHex, 0),
    covOut2(dust, devSpk, "devAlloc", tokenCovidHex, 0)
  ];
  return { family: "kcc20v1", kind: "init", inputs, outputs, economics: { inventoryAmount, devAmount }, covids: { tokenCovid: tokenCovidHex, curveCovid: hexOf5(curveCovid) } };
}
function buildCurveV1Buy(k, tpl, utxo, inventory, curveCovid, buyerPubkey, kasIn, tokenOut, mergeTokens = [], opts = {}) {
  if (utxo.state.graduated) throw new Error("curve has graduated, buys are locked");
  if (kasIn <= 0n || kasIn % SCALE !== 0n) throw new Error("kasIn must be a positive multiple of SCALE (0.01 KAS)");
  if (tokenOut <= 0n || tokenOut >= inventory.amount) throw new Error("invalid tokenOut");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory does not match the committed curve reserve");
  if (mergeTokens.length > MAX_MERGE_PIECES) throw new Error(`a buy merges at most ${MAX_MERGE_PIECES} existing pieces`);
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake32;
  const newKas = utxo.realKas + kasIn;
  if (newKas > MAX_KAS) throw new Error("buy exceeds the curve max raise (9,000,000 KAS)");
  const newToken = inventory.amount - tokenOut;
  if ((tpl.params.vKas + newKas / SCALE) * newToken < (tpl.params.vKas + utxo.realKas / SCALE) * inventory.amount) throw new Error("tokenOut exceeds the constant-product quote");
  const ext = inventory.extensionCommitment ?? ZERO322;
  const mergeSum = mergeTokens.reduce((s, t) => s + t.state.amount, 0n);
  const inventoryOut = covenantOwnedV1(curveCovid, newToken, ext);
  const buyerOut = mergeTokens.length ? changeLikeV1(mergeTokens[0].state, tokenOut + mergeSum, ext) : p2pkOwnedV1(buyerPubkey, tokenOut, ext);
  const buyerWitness = 2 + mergeTokens.length;
  const creatorFee = kasIn * tpl.params.creatorFeeBps / 10000n, platformFee = kasIn * tpl.params.platformFeeBps / 10000n, devFundFee = kasIn * tpl.params.devFundBps / 10000n;
  const nextStates = [inventoryOut, buyerOut];
  const A = utxo.state.tokenCovid;
  const inputs = [
    curveInput(k, tpl, utxo, curveCovid, "buy", [kasIn, tokenOut, inventoryOut, buyerOut, BigInt(buyerWitness), buyerPubkey], (b) => {
      b.int(kasIn).int(tokenOut);
      pushTokenStateV1(b, tpl.token.templateHash, inventoryOut);
      pushTokenStateV1(b, tpl.token.templateHash, buyerOut);
      b.int(BigInt(buyerWitness)).data(buyerPubkey);
    }),
    inventoryLeader(k, tpl, inventory, curveCovid, A, nextStates),
    ...mergeTokens.map((piece) => holderDelegator2(k, tpl.token, piece, buyerPubkey, A, "buyerToken", blake3Of))
  ];
  const outputs = [
    covOut2(newKas, curveV1Spk(k, materializeCurveV1Script(tpl, { graduated: false, tokenCovid: A, tokenReserve: newToken })), "curve", curveCovid, 0),
    covOut2(continuationValue(dust, inventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, inventoryOut)), "inventory", A, 1),
    covOut2(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, buyerOut)), "recipient", A, 1),
    feeOut2(k, padFee5(creatorFee), tpl.params.creatorFeeOwner, "creatorFee"),
    feeOut2(k, padFee5(platformFee), tpl.params.platformFeeOwner, "platformFee"),
    feeOut2(k, padFee5(devFundFee), tpl.params.devFundOwner, "devFundFee")
  ];
  return { family: "kcc20v1", kind: "buy", inputs, outputs, economics: { kasIn, tokenOut, creatorFee, platformFee, devFundFee, newRealKas: newKas, newTokenReserve: newToken, merged: mergeSum }, covids: { tokenCovid: hexOf5(A), curveCovid: hexOf5(curveCovid) } };
}
var noBlake32 = () => {
  throw new Error("a p2pkh-schnorr piece needs a BLAKE3 implementation (pass opts.blake3)");
};
function buildCurveV1Sell(k, tpl, utxo, sellerTokens, inventory, curveCovid, sellerPubkey, tokenIn, kasOut, opts = {}) {
  if (utxo.state.graduated) throw new Error("curve has graduated, sells are locked");
  if (sellerTokens.length < 1 || sellerTokens.length > MAX_SELL_PIECES) throw new Error(`a sell takes 1..${MAX_SELL_PIECES} of the seller's pieces`);
  if (tokenIn <= 0n) throw new Error("tokenIn must be positive");
  if (kasOut <= 0n || kasOut % SCALE !== 0n || kasOut >= utxo.realKas) throw new Error("invalid kasOut \u2014 must leave at least 0.01 KAS in the curve");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory does not match the committed curve reserve");
  const dust = opts.tokenDust ?? COVENANT_DUST, blake3Of = opts.blake3 ?? noBlake32;
  const sellerIn = sellerTokens.reduce((s, t) => s + t.state.amount, 0n);
  const change = sellerIn - tokenIn;
  if (change < 0n) throw new Error("seller pieces hold less than the sell amount");
  const newToken = inventory.amount + tokenIn, newKas = utxo.realKas - kasOut;
  if (newToken > MAX_TOKEN) throw new Error("sell exceeds the token cap");
  if ((tpl.params.vKas + newKas / SCALE) * newToken < (tpl.params.vKas + utxo.realKas / SCALE) * inventory.amount) throw new Error("kasOut exceeds the constant-product quote");
  const ext = inventory.extensionCommitment ?? ZERO322;
  const inventoryOut = covenantOwnedV1(curveCovid, newToken, ext);
  const first = sellerTokens[0].state;
  const traderChangeOut = changeLikeV1(first, change > 0n ? change : 1n, ext);
  const sellerWitness = 2 + sellerTokens.length;
  const creatorFee = kasOut * tpl.params.creatorFeeBps / 10000n, platformFee = kasOut * tpl.params.platformFeeBps / 10000n, devFundFee = kasOut * tpl.params.devFundBps / 10000n;
  const kasLeg = kasOut - creatorFee - platformFee - devFundFee;
  const nextStates = change > 0n ? [inventoryOut, traderChangeOut] : [inventoryOut];
  const A = utxo.state.tokenCovid;
  const inputs = [
    curveInput(k, tpl, utxo, curveCovid, "sell", [tokenIn, kasOut, inventoryOut, traderChangeOut, BigInt(sellerWitness), sellerPubkey], (b) => {
      b.int(tokenIn).int(kasOut);
      pushTokenStateV1(b, tpl.token.templateHash, inventoryOut);
      pushTokenStateV1(b, tpl.token.templateHash, traderChangeOut);
      b.int(BigInt(sellerWitness)).data(sellerPubkey);
    }),
    inventoryLeader(k, tpl, inventory, curveCovid, A, nextStates),
    ...sellerTokens.map((piece) => holderDelegator2(k, tpl.token, piece, sellerPubkey, A, "sellerToken", blake3Of))
  ];
  const outputs = [
    covOut2(newKas, curveV1Spk(k, materializeCurveV1Script(tpl, { graduated: false, tokenCovid: A, tokenReserve: newToken })), "curve", curveCovid, 0),
    covOut2(continuationValue(dust, inventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, inventoryOut)), "inventory", A, 1),
    feeOut2(k, padFee5(creatorFee), tpl.params.creatorFeeOwner, "creatorFee"),
    feeOut2(k, padFee5(platformFee), tpl.params.platformFeeOwner, "platformFee"),
    feeOut2(k, padFee5(devFundFee), tpl.params.devFundOwner, "devFundFee"),
    feeOut2(k, kasLeg, sellerPubkey, "sellerKas")
    // SELL_KAS_OUT = 5 (rule 5)
  ];
  if (change > 0n) outputs.push(covOut2(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, traderChangeOut)), "sellerChange", A, 1));
  return { family: "kcc20v1", kind: "sell", inputs, outputs, economics: { tokenIn, kasOut, change, creatorFee, platformFee, devFundFee, kasLeg, newRealKas: newKas, newTokenReserve: newToken }, covids: { tokenCovid: hexOf5(A), curveCovid: hexOf5(curveCovid) } };
}
function buildCurveV1Graduate(k, tpl, utxo, inventory, curveCovid, poolTpl, opts = {}) {
  if (utxo.state.graduated) throw new Error("already graduated");
  if (utxo.realKas < tpl.params.graduationKas) throw new Error("reserve has not reached the graduation target");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory does not match the committed curve reserve");
  if (!tpl.suffix.length || !hexOf5(concat3([tpl.prefix, tpl.suffix])).includes(hexOf5(poolTpl.templateHash))) throw new Error("this curve was not compiled against the given pool template");
  const lockedValue = opts.lockedCurveValue ?? COVENANT_DUST, dust = opts.tokenDust ?? COVENANT_DUST;
  const poolKasUnits = utxo.realKas * (10000n - tpl.params.graduationFeeBps) / 10000n / SCALE;
  const poolKas = poolKasUnits * SCALE, gradFee = utxo.realKas - poolKas;
  const A = utxo.state.tokenCovid, ext = inventory.extensionCommitment ?? ZERO322;
  const poolState = { kasReserve: poolKasUnits, tokenReserve: inventory.amount, tokenCovid: A, totalShares: tpl.params.poolLockedShares, lpCovid: ZERO322 };
  const poolRedeem = concat3([poolTpl.prefix, encodePoolV1State(poolState), poolTpl.suffix]);
  const poolSpk = k.payToScriptHashScript(poolRedeem);
  const poolCovidHex = genesisCovenantId(k, outpoint2(utxo), [{ index: 1, value: poolKas, scriptPublicKey: poolSpk }]);
  const poolTokens = covenantOwnedV1(covidToBytes(poolCovidHex), inventory.amount, ext);
  const lockedRedeem = materializeCurveV1Script(tpl, { graduated: true, tokenCovid: A, tokenReserve: inventory.amount });
  const inputs = [
    curveInput(k, tpl, utxo, curveCovid, "graduate", [poolState, poolTokens, poolTpl.prefix, poolTpl.suffix], (b) => {
      b.int(poolState.kasReserve).int(poolState.tokenReserve).data(poolState.tokenCovid).int(poolState.totalShares).data(poolState.lpCovid);
      pushTokenStateV1(b, tpl.token.templateHash, poolTokens);
      b.data(poolTpl.prefix).data(poolTpl.suffix);
    }),
    inventoryLeader(k, tpl, inventory, curveCovid, A, [poolTokens])
  ];
  const outputs = [
    covOut2(lockedValue, curveV1Spk(k, lockedRedeem), "curve", curveCovid, 0),
    covOut2(poolKas, poolSpk, "pool", poolCovidHex, 0),
    covOut2(continuationValue(dust, inventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, poolTokens)), "poolToken", A, 1),
    feeOut2(k, padFee5(gradFee), tpl.params.platformFeeOwner, "gradFee")
  ];
  return { family: "kcc20v1", kind: "graduate", inputs, outputs, economics: { poolKas, gradFee, leftover: inventory.amount, poolLockedShares: tpl.params.poolLockedShares }, covids: { tokenCovid: hexOf5(A), curveCovid: hexOf5(curveCovid), poolCovid: poolCovidHex } };
}
function buildCurveV1BatchBuy(k, tpl, orderTpl, utxo, inventory, curveCovid, orders, opts = {}) {
  if (utxo.state.graduated) throw new Error("curve has graduated, buys are locked");
  if (inventory.amount !== utxo.state.tokenReserve) throw new Error("inventory does not match the committed curve reserve");
  if (orders.length < 2 || orders.length > MAX_BATCH) throw new Error(`batchBuy settles 2..${MAX_BATCH} orders`);
  const dust = opts.tokenDust ?? ORDER_TOKEN_DUST;
  if (dust !== ORDER_TOKEN_DUST) throw new Error("the covenant pins each buyer output at exactly ORDER_TOKEN_DUST");
  const A = utxo.state.tokenCovid, ext = inventory.extensionCommitment ?? ZERO322;
  let totalKas = 0n, totalUnits = 0n, creatorFees = 0n, platformFees = 0n, devFundFees = 0n;
  for (const o of orders) {
    if (hexOf5(o.state.curveCovid) !== hexOf5(curveCovid)) throw new Error("order is bound to a different curve");
    if (hexOf5(o.state.tokenCovid) !== hexOf5(A)) throw new Error("order names a different token (rule 6)");
    if (o.state.kasIn < MIN_ORDER_KAS || o.state.kasIn % SCALE !== 0n) throw new Error("order kasIn must be at least 0.5 KAS and a SCALE multiple");
    const f = orderFeesV1(o.state.kasIn, tpl.params);
    if (o.value !== orderEscrowV1(o.state.kasIn, tpl.params)) throw new Error("order escrow value is not exact");
    totalKas += o.state.kasIn;
    totalUnits += o.state.kasIn / SCALE;
    creatorFees += f.creator;
    platformFees += f.platform;
    devFundFees += f.devFund;
  }
  const newKas = utxo.realKas + totalKas;
  if (newKas > MAX_KAS) throw new Error("batch exceeds the curve reserve bound");
  const q = tpl.params.vKas + newKas / SCALE, kFloor = (tpl.params.vKas + utxo.realKas / SCALE) * inventory.amount;
  const newToken = (kFloor + q - 1n) / q;
  if (newToken < 1n || newToken >= inventory.amount) throw new Error("batch leaves no inventory or buys nothing");
  const totalTokenOut = inventory.amount - newToken;
  let allocated = 0n;
  const buyers = orders.map((o, i) => {
    let share = totalTokenOut * (o.state.kasIn / SCALE) / totalUnits;
    if (i === orders.length - 1) share = totalTokenOut - allocated;
    allocated += share;
    if (share < o.state.minTokenOut) throw new Error(`order ${i} would receive ${share} < its minimum ${o.state.minTokenOut}`);
    return p2pkOwnedV1(o.state.buyerIdentifier, share, ext);
  });
  const inventoryOut = covenantOwnedV1(curveCovid, newToken, ext);
  const nextStates = [inventoryOut, ...buyers];
  const inputs = [
    curveInput(k, tpl, utxo, curveCovid, "batchBuy", [BigInt(orders.length), inventoryOut], (b) => {
      b.int(BigInt(orders.length));
      pushTokenStateV1(b, tpl.token.templateHash, inventoryOut);
    }),
    inventoryLeader(k, tpl, inventory, curveCovid, A, nextStates),
    ...orders.map((o, slot) => {
      const redeem = materializeOrderV1Script(orderTpl, o.state);
      return { ...outpoint2(o), value: o.value, scriptPublicKey: orderV1Spk(k, redeem), redeem, covid: o.covid, role: "order", computeBudget: ORDER_V1_COMPUTE, signatureScript: orderSettleSigV1(k, orderTpl, redeem, buyers[slot]), invocation: { program: "order", entry: "settle", args: [buyers[slot]] } };
    })
  ];
  const outputs = [
    covOut2(newKas, curveV1Spk(k, materializeCurveV1Script(tpl, { graduated: false, tokenCovid: A, tokenReserve: newToken })), "curve", curveCovid, 0),
    covOut2(continuationValue(dust, inventory.value), kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, inventoryOut)), "inventory", A, 1),
    ...buyers.map((buyer) => covOut2(dust, kcc20V1Spk(k, materializeKcc20V1Script(tpl.token, buyer)), "recipient", A, 1)),
    feeOut2(k, creatorFees, tpl.params.creatorFeeOwner, "creatorFee"),
    // exact sums (the covenant uses ==)
    feeOut2(k, platformFees, tpl.params.platformFeeOwner, "platformFee"),
    feeOut2(k, devFundFees, tpl.params.devFundOwner, "devFundFee")
  ];
  return { family: "kcc20v1", kind: "batchBuy", inputs, outputs, fixedOutputs: true, economics: { count: BigInt(orders.length), totalKas, totalTokenOut, creatorFees, platformFees, devFundFees, newRealKas: newKas, newTokenReserve: newToken }, covids: { tokenCovid: hexOf5(A), curveCovid: hexOf5(curveCovid) } };
}

// src/native/transferKcc20Tx.ts
var transferKcc20Tx_exports = {};
__export(transferKcc20Tx_exports, {
  COVENANT_DUST_V1: () => COVENANT_DUST_V1,
  MAX_TRANSFER_PIECES: () => MAX_TRANSFER_PIECES,
  OWNER_SCHEME: () => OWNER_SCHEME,
  buildTokenTransferV1: () => buildTokenTransferV1
});
var COVENANT_DUST_V1 = 50000000n;
var MAX_TRANSFER_PIECES = 2;
var noBlake33 = () => {
  throw new Error("p2pkh-schnorr holder pieces need a blake3 implementation");
};
var outpoint3 = (u) => ({ transactionId: u.transactionId, index: u.index });
function buildTokenTransferV1(k, tpl, tokenCovid, pieces, holderPubkey, recipientPubkey, amount, opts = {}) {
  if (pieces.length < 1 || pieces.length > MAX_TRANSFER_PIECES) throw new Error(`a transfer spends 1..${MAX_TRANSFER_PIECES} of the holder's pieces`);
  if (recipientPubkey.length !== 32) throw new Error("recipient must be a 32-byte x-only pubkey");
  if (amount <= 0n) throw new Error("amount must be positive");
  const dust = opts.tokenDust ?? COVENANT_DUST_V1, blake3Of = opts.blake3 ?? noBlake33;
  for (const p of pieces) assertHolderPieceV1(p.state, holderPubkey, blake3Of);
  const total = pieces.reduce((s, p) => s + p.state.amount, 0n);
  if (amount > total) throw new Error(`the pieces hold ${total}, less than the ${amount} to transfer`);
  const first = pieces[0].state, ext = first.extensionCommitment;
  const recipient = p2pkOwnedV1(recipientPubkey, amount, ext);
  const change = total - amount;
  const nextStates = change > 0n ? [recipient, changeLikeV1(first, change, ext)] : [recipient];
  const leaderRedeem = materializeKcc20V1Script(tpl, first);
  const leaderWith = (sig65) => transferSigScriptV1(k, tpl, leaderRedeem, nextStates, leaderWitnessV1(authorityV1(first, sig65, holderPubkey)));
  const inputs = [{
    ...outpoint3(pieces[0]),
    value: pieces[0].value,
    scriptPublicKey: kcc20V1Spk(k, leaderRedeem),
    redeem: leaderRedeem,
    covid: hexOf5(tokenCovid),
    role: "holderLeader",
    computeBudget: TOKEN_V1_COMPUTE,
    signatureScript: leaderWith(SIG65_PLACEHOLDER),
    invocation: { program: "token", entry: "transfer", args: [nextStates, leaderWitnessV1(authorityV1(first, SIG65_PLACEHOLDER, holderPubkey))] },
    sign: { holderPubkey, ownerScheme: first.ownerScheme, withSignature: leaderWith }
  }];
  for (const piece of pieces.slice(1)) {
    const redeem = materializeKcc20V1Script(tpl, piece.state);
    const withSignature = (sig65) => transferDelegatorSigScriptV1(k, tpl, redeem, authorityV1(piece.state, sig65, holderPubkey));
    inputs.push({ ...outpoint3(piece), value: piece.value, scriptPublicKey: kcc20V1Spk(k, redeem), redeem, covid: hexOf5(tokenCovid), role: "holderDelegator", computeBudget: TOKEN_V1_COMPUTE, signatureScript: withSignature(SIG65_PLACEHOLDER), invocation: { program: "token", entry: "transfer_delegator", args: [authorityV1(piece.state, SIG65_PLACEHOLDER, holderPubkey)] }, sign: { holderPubkey, ownerScheme: piece.state.ownerScheme, withSignature } });
  }
  const outputs = nextStates.map((s, i) => ({ value: dust, scriptPublicKey: kcc20V1Spk(k, materializeKcc20V1Script(tpl, s)), role: i === 0 ? "recipient" : "change", covenant: { covid: hexOf5(tokenCovid), authorizingInput: 0 } }));
  return { family: "kcc20v1", kind: "transfer", inputs, outputs, economics: { amount, change, pieces: BigInt(pieces.length) }, covids: { tokenCovid: hexOf5(tokenCovid) } };
}

// src/native/spendV1.ts
var spendV1_exports = {};
__export(spendV1_exports, {
  SIGHASH_ALL: () => SIGHASH_ALL,
  assertSighashAllV1: () => assertSighashAllV1,
  assertSplicedTransactionPreservesIntentV1: () => assertSplicedTransactionPreservesIntentV1,
  confirmSummaryV1: () => confirmSummaryV1,
  holderAccountAddressV1: () => holderAccountAddressV1,
  normalizeSignInputsAnswerV1: () => normalizeSignInputsAnswerV1,
  signWithWalletV1: () => signWithWalletV1,
  walletRequestV1: () => walletRequestV1
});

// src/native/sighashV1.ts
var SIGHASH_ALL = 1;
var AUTHORITY_LENGTHS = /* @__PURE__ */ new Set([65, 97, 98]);
var LEADER_LENGTHS = /* @__PURE__ */ new Set([66, 98, 99]);
function assertSighashAllV1(tx, roles) {
  const j = typeof tx === "string" ? JSON.parse(tx) : typeof tx?.serializeToSafeJSON === "function" ? JSON.parse(tx.serializeToSafeJSON()) : tx;
  if (!Array.isArray(j?.inputs)) throw new Error("assertSighashAllV1: not a transaction (no inputs)");
  const scriptOf = (i) => {
    const s = j.inputs[i]?.signatureScript;
    if (typeof s !== "string" || s.length === 0) throw new Error(`input ${i}: unsigned (empty signature script)`);
    return bytesOfHex(s);
  };
  const out = [];
  for (const i of roles.fundingInputIndexes) {
    const pushes = parsePushesV1(scriptOf(i));
    if (pushes.length !== 1 || pushes[0].payload.length !== 65) throw new Error(`input ${i} (funding): expected one 65-byte signature push, got ${pushes.map((p) => p.payload.length).join("/") || "nothing"}`);
    if (pushes[0].payload[64] !== SIGHASH_ALL) throw new Error(`input ${i} (funding): signature sighash byte 0x${pushes[0].payload[64].toString(16).padStart(2, "0")} is not SIGHASH_ALL (0x01)`);
    out.push({ index: i, kind: "funding", witness: "p2pk", bytes: 65 });
  }
  for (const i of roles.tokenSignInputIndexes) {
    const pushes = parsePushesV1(scriptOf(i));
    if (pushes.length < 3) throw new Error(`input ${i} (token): invocation needs a witness, a tag and a redeem push`);
    const w = pushes[pushes.length - 3].payload;
    let witness, authority;
    if (LEADER_LENGTHS.has(w.length) && w[0] === 0) {
      witness = "leader";
      authority = w.slice(1);
    } else if (AUTHORITY_LENGTHS.has(w.length)) {
      witness = "delegator";
      authority = w;
    } else throw new Error(`input ${i} (token): witness push is ${w.length} bytes \u2014 not a KCC-20 owner witness (65/97/98, or 0x00-prefixed on the leader)`);
    if (authority.every((b) => b === 0)) throw new Error(`input ${i} (token): witness is still the zero placeholder (unsigned)`);
    if (authority[64] !== SIGHASH_ALL) throw new Error(`input ${i} (token, ${witness}): signature sighash byte 0x${authority[64].toString(16).padStart(2, "0")} is not SIGHASH_ALL (0x01)`);
    out.push({ index: i, kind: "token", witness, bytes: w.length });
  }
  return out;
}

// src/native/spendV1.ts
var SIG64_HEX = /^[0-9a-f]{128}$/i;
var SIG65_HEX = /^[0-9a-f]{130}$/i;
function holderAccountAddressV1(k, holderPubkey, networkId) {
  const kk = k;
  const sb = new kk.ScriptBuilder();
  sb.addData(holderPubkey).addOp(172);
  return String(kk.addressFromScriptPublicKey(new kk.ScriptPublicKey(0, sb.drain()), networkId).toString());
}
function walletRequestV1(k, asm, spend, opts = {}) {
  const kk = k;
  const tx = kk.Transaction.deserializeFromSafeJSON(asm.transaction.serializeToSafeJSON());
  const inputs = tx.inputs;
  const toSign = [...asm.fundingInputIndexes, ...asm.tokenSignInputIndexes];
  const j = JSON.parse(asm.transaction.serializeToSafeJSON());
  const signInputs = toSign.map((index) => {
    let address = "";
    const holder = spend.inputs[index]?.sign?.holderPubkey;
    if (holder) {
      if (!opts.networkId) throw new Error(`input ${index}: the holder's account address needs the network id`);
      address = holderAccountAddressV1(k, holder, opts.networkId);
    } else {
      const u = j.inputs?.[index]?.utxo ?? {};
      address = String(u.address ?? "");
      const spkHex = typeof u.scriptPublicKey === "string" ? u.scriptPublicKey.slice(4) : String(u.scriptPublicKey?.script ?? "");
      if (!address && opts.networkId && spkHex) {
        try {
          address = String(kk.addressFromScriptPublicKey(new kk.ScriptPublicKey(0, spkHex), opts.networkId)?.toString() ?? "");
        } catch {
          address = "";
        }
      }
      if (!address) throw new Error(`input ${index} has no address label; assemble the transaction with networkId so the wallet can name the account that signs`);
    }
    return { index, address, sighashType: 1 };
  });
  for (const i of toSign) inputs[i].signatureScript = "";
  tx.inputs = inputs;
  return { txJson: tx.serializeToSafeJSON(), signInputs, tokenInputIndexes: [...asm.tokenSignInputIndexes], fundingInputIndexes: [...asm.fundingInputIndexes] };
}
function normalizeSignInputsAnswerV1(answer, request) {
  if (!Array.isArray(answer) || answer.length !== request.signInputs.length) throw new Error(`wallet returned ${Array.isArray(answer) ? answer.length : "no"} signatures for ${request.signInputs.length} requested inputs`);
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  answer.forEach((a, pos) => {
    const positional = typeof a === "string";
    const index = positional ? request.signInputs[pos].index : Number(a?.index);
    const signature = String(positional ? a : a?.signature ?? "").replace(/^0x/, "").toLowerCase();
    if (!request.signInputs.some((s) => s.index === index) || seen.has(index)) throw new Error(`wallet signed input ${index}, which was not requested (or twice)`);
    seen.add(index);
    if (!(SIG64_HEX.test(signature) || SIG65_HEX.test(signature) && signature.endsWith("01"))) {
      throw new Error(`input ${index}: signature is not 64 raw bytes or 65 bytes ending in SIGHASH_ALL (${signature.length / 2}-byte value${SIG65_HEX.test(signature) ? ` ending 0x${signature.slice(-2)}` : ""})`);
    }
    out.push({ index, signature });
  });
  return out;
}
function assertSplicedTransactionPreservesIntentV1(assembledJson, signedJson, signInputs) {
  const a = JSON.parse(assembledJson), b = JSON.parse(signedJson);
  if (!Array.isArray(a?.inputs) || !Array.isArray(b?.inputs) || a.inputs.length !== b.inputs.length) throw new Error("signed transaction changed the input count");
  const allowed = new Set(signInputs);
  for (let i = 0; i < b.inputs.length; i++) {
    if (!allowed.has(i)) continue;
    if (typeof b.inputs[i]?.signatureScript !== "string" || b.inputs[i].signatureScript.length === 0) throw new Error(`input ${i} is still unsigned after the splice`);
    b.inputs[i].signatureScript = a.inputs[i].signatureScript;
  }
  if (canonicalTransactionJson(a) !== canonicalTransactionJson(b)) throw new Error("the signed transaction differs from the approved intent outside the requested signatures; refusing");
}
async function signWithWalletV1(k, wallet, asm, spend, opts) {
  const dims = massDimsV1(k, asm.transaction, opts.networkId, [...asm.fundingInputIndexes, ...asm.tokenSignInputIndexes]);
  if (!withinCapsV1(dims)) throw new Error(`tx mass (compute ${dims.compute}, transient ${dims.transient}, storage ${dims.storage}) exceeds the ${MASS_CAP} consensus cap. Use fewer token pieces or a larger amount`);
  if (wallet.covenantInputSigning === "refused" && asm.tokenSignInputIndexes.length) throw new Error(`${wallet.label} declines to sign covenant inputs; connect a wallet that supports KCC-12 signing`);
  const request = walletRequestV1(k, asm, spend, { networkId: opts.networkId });
  const assembledJson = asm.transaction.serializeToSafeJSON();
  let signedTx, path;
  const kindOf = (index) => request.tokenInputIndexes.includes(index) ? "token" : "funding";
  const shapeOfHex = (index, h) => {
    const x = String(h ?? "").replace(/^0x/, "");
    return { index, kind: kindOf(index), bytes: /^[0-9a-f]*$/i.test(x) ? x.length / 2 : -1, tail: x.length >= 2 ? x.slice(-2).toLowerCase() : null };
  };
  let answerShape = [];
  if (typeof wallet.signInputs === "function") {
    const answer = await wallet.signInputs(request.txJson, request.signInputs);
    answerShape = Array.isArray(answer) ? answer.map((a, pos) => shapeOfHex(typeof a === "string" ? request.signInputs[pos]?.index ?? -1 : Number(a?.index), typeof a === "string" ? a : a?.signature)) : [];
    const sigs = normalizeSignInputsAnswerV1(answer, request);
    signedTx = applyWalletSignaturesV1(k, asm, spend, sigs);
    path = "signInputs";
  } else if (typeof wallet.signPskt === "function") {
    const signedJson2 = await wallet.signPskt(request.txJson, request.signInputs);
    try {
      const sj = JSON.parse(signedJson2);
      answerShape = request.signInputs.map(({ index }) => shapeOfHex(index, sj?.inputs?.[index]?.signatureScript));
    } catch {
      answerShape = [];
    }
    assertSignedTransactionPreservesIntent(request.txJson, signedJson2, request.signInputs.map((s) => s.index));
    const signed = JSON.parse(signedJson2);
    signedTx = applyWalletSignaturesV1(k, asm, spend, request.signInputs.map(({ index }) => ({ index, signatureScript: String(signed.inputs[index]?.signatureScript ?? "") })));
    path = "signPskt";
  } else {
    throw new Error(`${wallet.label} cannot sign KRON transactions (no signInputs / signPskt). Connect a signing-capable wallet`);
  }
  const signedJson = signedTx.serializeToSafeJSON();
  assertSplicedTransactionPreservesIntentV1(assembledJson, signedJson, request.signInputs.map((s) => s.index));
  const txid = String(signedTx.id?.toString?.() ?? signedTx.id ?? "");
  if (!txid) throw new Error("signed transaction has no id");
  return { signedTx, signedJson, txid, path, request, answer: answerShape };
}
var confirmSummaryV1 = describeSpendV1;

// src/walletMatrix/walletMatrix.ts
var walletMatrix_exports = {};
__export(walletMatrix_exports, {
  WALLET_MATRIX_COVERAGE: () => WALLET_MATRIX_COVERAGE,
  WALLET_MATRIX_NOTE: () => WALLET_MATRIX_NOTE,
  WALLET_MATRIX_RECORD_VERSION: () => WALLET_MATRIX_RECORD_VERSION,
  WALLET_MATRIX_SHAPES: () => WALLET_MATRIX_SHAPES,
  buildWalletMatrixShapes: () => buildWalletMatrixShapes,
  fakeOutpoint: () => fakeOutpoint,
  formatWalletMatrixRecord: () => formatWalletMatrixRecord,
  referenceTemplatesV1: () => referenceTemplatesV1,
  runWalletMatrix: () => runWalletMatrix,
  walletMatrixWalletInfo: () => walletMatrixWalletInfo,
  withApprovalScreens: () => withApprovalScreens
});

// src/client/templatesV1.ts
var POOL_LOCKED_SHARES_DEFAULT_V1 = 1000n;
var DEX_LP_FEE_BPS_DEFAULT_V1 = 20n;
var key32 = (what, v) => {
  if (typeof v !== "string" || !/^[0-9a-f]{64}$/i.test(v)) throw new Error(`curveParams.${what} must be a 32-byte x-only pubkey hex`);
  return bytesOfHex(v);
};
var big = (what, v, fallback) => {
  if (v == null) {
    if (fallback !== void 0) return fallback;
    throw new Error(`curveParams.${what} is required for a KCC-20 standard-family token`);
  }
  if (typeof v === "bigint") return v;
  if (typeof v === "number" && Number.isSafeInteger(v)) return BigInt(v);
  if (typeof v === "string" && /^-?\d+$/.test(v)) return BigInt(v);
  throw new Error(`curveParams.${what} is not an integer`);
};
function familyCurveParamsV1(p) {
  const creator = key32("creatorFeeOwner", p.creatorFeeOwner);
  return {
    creatorFeeOwner: creator,
    platformFeeOwner: key32("platformFeeOwner", p.platformFeeOwner),
    devFundOwner: key32("devFundOwner", p.devFundOwner),
    creatorIdentifier: creator,
    vKas: big("vKas", p.vKas),
    graduationKas: big("graduationKas", p.graduationKas),
    creatorFeeBps: big("creatorFeeBps", p.creatorFeeBps),
    platformFeeBps: big("platformFeeBps", p.platformFeeBps),
    graduationFeeBps: big("graduationFeeBps", p.graduationFeeBps),
    devFundBps: big("devFundBps", p.devFundBps),
    poolLockedShares: big("poolLockedShares", p.poolLockedShares, POOL_LOCKED_SHARES_DEFAULT_V1)
  };
}
function familyPoolParamsV1(p) {
  return {
    creatorFeeOwner: key32("creatorFeeOwner", p.creatorFeeOwner),
    platformFeeOwner: key32("platformFeeOwner", p.platformFeeOwner),
    creatorFeeBps: big("dexCreatorFeeBps", p.dexCreatorFeeBps),
    platformFeeBps: big("dexPlatformFeeBps", p.dexPlatformFeeBps),
    lpFeeBps: big("dexLpFeeBps", p.dexLpFeeBps, DEX_LP_FEE_BPS_DEFAULT_V1),
    lockedShares: big("poolLockedShares", p.poolLockedShares, POOL_LOCKED_SHARES_DEFAULT_V1)
  };
}
var FAMILY_COMPILE_KEYS = ["creatorFeeOwner", "platformFeeOwner", "devFundOwner", "vKas", "graduationKas", "creatorFeeBps", "platformFeeBps", "graduationFeeBps", "devFundBps", "dexCreatorFeeBps", "dexPlatformFeeBps", "dexLpFeeBps", "poolLockedShares"];
function familyCompileBodyV1(curveParams, o = {}) {
  const body = {};
  for (const k of FAMILY_COMPILE_KEYS) if (curveParams[k] != null) body[k] = curveParams[k];
  if (o.tokenCovid) body.tokenCovid = o.tokenCovid;
  if (o.templateVersion?.schema) body.templateVersion = { family: "kcc20v1", schema: o.templateVersion.schema };
  return body;
}
function shapeFamilyTemplates(r, curveParams) {
  const c = familyFromServerV1(r);
  const token = tokenTemplateFromCompiledV1(c.token);
  const curve = curveTemplateFromCompiledV1(c.curve, familyCurveParamsV1(curveParams), token);
  const pool = poolTemplateFromCompiledV1(c.pool, familyPoolParamsV1(curveParams), token);
  const order = orderTemplateFromCompiledV1(c.order, token);
  const tv = r.templateVersion;
  const schema = tv && typeof tv.schema === "string" ? tv.schema.toLowerCase() : null;
  return { schema, token, curve, pool, order, compiled: c, bytes: { token: c.token.bytecode.length, curve: c.curve.bytecode.length, pool: c.pool.bytecode.length, order: c.order.bytecode.length } };
}
async function fetchFamilyTemplates(o) {
  const f = o.fetchImpl ?? globalThis.fetch;
  if (typeof f !== "function") throw new Error("no fetch available \u2014 pass opts.fetchImpl");
  const url = `${o.baseUrl.replace(/\/+$/, "")}/api/native/kcc20v1-template`;
  const body = familyCompileBodyV1(o.curveParams, { tokenCovid: o.tokenCovid, templateVersion: o.templateVersion });
  const res = await f(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), ...o.signal ? { signal: o.signal } : {} });
  const text = await res.text();
  if (!res.ok) throw new Error(`kcc20v1-template ${res.status}: ${text.slice(0, 300)}`);
  let parsed2;
  try {
    parsed2 = JSON.parse(text);
  } catch {
    throw new Error(`kcc20v1-template: non-JSON response: ${text.slice(0, 120)}`);
  }
  const shaped = shapeFamilyTemplates(parsed2, o.curveParams);
  if (o.templateVersion?.schema && shaped.schema && shaped.schema !== o.templateVersion.schema.toLowerCase()) throw new Error(`kcc20v1-template: the server compiled schema ${shaped.schema.slice(0, 12)}\u2026, not the token's pinned ${o.templateVersion.schema.slice(0, 12)}\u2026`);
  return shaped;
}

// src/walletMatrix/referenceTemplates.ts
var REFERENCE_TEMPLATES_V1 = {
  "schema": "de046fcd1374e65b8b92f5aae92b8185f96863e86eac3d583e70d7f6a8b6cd10",
  "params": {
    "creatorFeeOwner": "f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef176443",
    "platformFeeOwner": "e90f208fb3cf3a276404b8213af59fa30bff2aa1fb92cc2c7f433a9f0331d123",
    "devFundOwner": "438a4f623099e7c238970a8481b03d449fd45cc2c2185e739b28f28ce5342bb3",
    "vKas": 1e3,
    "graduationKas": 5e7,
    "creatorFeeBps": 25,
    "platformFeeBps": 90,
    "graduationFeeBps": 500,
    "devFundBps": 10,
    "dexCreatorFeeBps": 10,
    "dexPlatformFeeBps": 70,
    "dexLpFeeBps": 20,
    "poolLockedShares": 1e3
  },
  "token": {
    "name": "KCC20",
    "bytecodeHex": "6b209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7080000000000000000200000000000000000000000000000000000000000000000000000000000000000010401002000000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000006c760479c71c238763755779825197009d755d7982765897009d7c755896765e798276012097009d7c750120969d765d7982765197009d7c759d765c7982765197009d7c759d765b798276012097009d7c750120969d765a798276012097009d7c750120969d750401000000042d0f0000b9cf7600d1b99c6976d051947600a2697652a169000000000000005779787853799452a1697652799f63765b7951527993d176bf785279c90111790291009301117993945379c9011279029100930112799394011279029100930112799393bcaa02000001aa7e01207e7c7e01877e880115795f7958cd52795379c90112790291009301127993945479c901137902910093011379939401137993bc7e5f7958cd53795479c901137902910093011379939401137993029100935579c9011479029100930114799394011479930291009301137993bc7e7ed9887678c96079029100936079939460795193935279c9011179029100930111799394011179519393012093bc785279c9011179029100930111799394011179012293935379c9011279029100930112799394011279012293935893bc52795379c9011279029100930112799394011279012b93935479c9011379029100930113799394011379012b9393012093bc53795479c9011379029100930113799394011379014c93935579c9011479029100930114799394011479014c93935193bc54795579c9011479029100930114799394011479014e93935679c9011579029100930115799394011579014e93935193bc55795679c9011579029100930115799394011579015093935779c901167902910093011679939401167901509393012093bc56795779c9011679029100930116799394011679017193935879c901177902910093011779939401177901719393012093bc011179567958cd7e01117956797e01117956797e01117956797e01117956797e01117956797e557901187a75557901187a75557901187a75557901187a75557901187a75557901187a75567a75567a75567a75567a75567a75567a755e795193607a75577a75577a75577a75577a75577a75577a75577a75577a75577a756b567a6b567a6b6c6c6c687652799f63765b7951527993d176bf785279c90111790291009301117993945379c9011279029100930112799394011279029100930112799393bcaa02000001aa7e01207e7c7e01877e880115795f7958cd52795379c90112790291009301127993945479c901137902910093011379939401137993bc7e5f7958cd53795479c901137902910093011379939401137993029100935579c9011479029100930114799394011479930291009301137993bc7e7ed9887678c96079029100936079939460795193935279c9011179029100930111799394011179519393012093bc785279c9011179029100930111799394011179012293935379c9011279029100930112799394011279012293935893bc52795379c9011279029100930112799394011279012b93935479c9011379029100930113799394011379012b9393012093bc53795479c9011379029100930113799394011379014c93935579c9011479029100930114799394011479014c93935193bc54795579c9011479029100930114799394011479014e93935679c9011579029100930115799394011579014e93935193bc55795679c9011579029100930115799394011579015093935779c901167902910093011679939401167901509393012093bc56795779c9011679029100930116799394011679017193935879c901177902910093011779939401177901719393012093bc011179567958cd7e01117956797e01117956797e01117956797e01117956797e01117956797e557901187a75557901187a75557901187a75557901187a75557901187a75557901187a75567a75567a75567a75567a75567a75567a755e795193607a75577a75577a75577a75577a75577a75577a75577a75577a75577a756b567a6b567a6b6c6c6c68b9cb7651a2697653a1695b79d2b9cb9c69011b79827c755896789c69011579827c75519600a069011379005c79787853799452a1697652799f63767660797800a26978789f69785c7978012095760120937f011779876953790113797800a26978789f69785a79011579527958957658937f935b7a7557795193597a757b757b757b757b757b757b757b75727b687652799f63767660797800a26978789f69785c7978012095760120937f011779876953790113797800a26978789f69785a79011579527958957658937f935b7a7557795193597a757b757b757b757b757b757b757b75727b680000012179827c755896787853799453a1697652799f63760124797858957658937f00a2690122797851957651937f7601007e010401007ea169012279527951957651937f7601007e010301007ea1690121795379012095760120937f011a7987695679012779547958957658937f93577a7553795193557a757b757b757b75727b687652799f63760124797858957658937f00a2690122797851957651937f7601007e010401007ea169012279527951957651937f7601007e010301007ea1690121795379012095760120937f011a7987695679012779547958957658937f93577a7553795193557a757b757b757b75727b687652799f63760124797858957658937f00a2690122797851957651937f7601007e010401007ea169012279527951957651937f7601007e010301007ea1690121795379012095760120937f011a7987695679012779547958957658937f93577a7553795193557a757b757b757b75727b68537958799c69011d790051957651937f011e7951012079827c7551967f7801008763011c79011c7952797801008763765379ac6967780101876376827c75519601619c69760001207f78012001617f7876d9765779876952795479ac697575757567780102876376827c75519601629c69760001217f78012101627f7876d9765779876952795479ab697575757567780103876376827c755196519c69760051957651937f01007e76bf547902000001aa7e01207e7c7e01877e87697567780104876376827c755196009c695279d000a069670069686868686875757567780101876300011a79011c7901008763006967011c79010187635279827c755196009c69011b7900587f7b7576009f6300776867011c79010287635279011c79ac6967011c79010387635279827c7551960281009c6952790001207f775279012001407f537901400281007f527952797ed9011e798769765279ac69757567006968687c687c6801267900012095760120937f011f7987690125790051957651937f011e7987690124790051957651937f011d79876901237900012095760120937f7887690127790058957658937f01207994765379a069b900ccc2b9bea2697575756700696868012579827c7558965b799c69005b79787853799453a1697652799f63760129797858957658937f0129795279012095760120937f012979537951957651937f012979547951957651937f0129795579012095760120937f0129795679012095760120937f012879567956795679567956795679012057797e0108577958cd7e012057797e010157797e010157797e012057797e012057797e7e7e7e7e7e7eb976c902bf0f94765193bc7c7eb976c976022d8f937cbc7eaa02000001aa7e01207e7c7e01877eb95f79ccc3885d7951935f7a757777777777777777777777777777687652799f63760129797858957658937f0129795279012095760120937f012979537951957651937f012979547951957651937f0129795579012095760120937f0129795679012095760120937f012879567956795679567956795679012057797e0108577958cd7e012057797e010157797e010157797e012057797e012057797e7e7e7e7e7e7eb976c902bf0f94765193bc7c7eb976c976022d8f937cbc7eaa02000001aa7e01207e7c7e01877eb95f79ccc3885d7951935f7a757777777777777777777777777777687652799f63760129797858957658937f0129795279012095760120937f012979537951957651937f012979547951957651937f0129795579012095760120937f0129795679012095760120937f012879567956795679567956795679012057797e0108577958cd7e012057797e010157797e010157797e012057797e012057797e7e7e7e7e7e7eb976c902bf0f94765193bc7c7eb976c976022d8f937cbc7eaa02000001aa7e01207e7c7e01877eb95f79ccc3885d7951935f7a75777777777777777777777777777768757575757575757575757575757575757575757575757575757575757575757575757575757575757551677604fd3ef14a8763755779825197009d750401000000042d0f0000b9cf76d052a2697600d1b99e697600d176bf785279c9567902910093567993945379c95779029100935779939457790291009357799393bcaa02000001aa7e01207e7c7e01877e885a79547958cd52795379c9577902910093577993945479c958790291009358799394587993bc7e547958cd53795479c958790291009358799394587993029100935579c95979029100935979939459799302910093587993bc7e7ed9887678c95579029100935579939455795193935279c9567902910093567993945679519393012093bc785279c9567902910093567993945679012293935379c9577902910093577993945779012293935893bc52795379c9577902910093577993945779012b93935479c9587902910093587993945879012b9393012093bc53795479c9587902910093587993945879014c93935579c9597902910093597993945979014c93935193bc54795579c9597902910093597993945979014e93935679c95a79029100935a7993945a79014e93935193bc55795679c95a79029100935a7993945a79015093935779c95b79029100935b7993945b7901509393012093bc56795779c95b79029100935b7993945b79017193935879c95c79029100935c7993945c7901719393012093bcb9cb009c695f795f790114797801008763765379ac6967780101876376827c75519601619c69760001207f78012001617f7876d9765779876952795479ac697575757567780102876376827c75519601629c69760001217f78012101627f7876d9765779876952795479ab697575757567780103876376827c755196519c69760051957651937f01007e76bf547902000001aa7e01207e7c7e01877e87697567780104876376827c755196009c695279d000a06967006968686868687575757575757575757575757575757575757575757551676a6868",
    "stateSpan": {
      "offset": 1,
      "len": 145
    },
    "prefixLen": 1,
    "suffixLen": 3885,
    "templateHash": "9703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7",
    "dispatchTags": {
      "transfer": "79c71c23",
      "transfer_delegator": "fd3ef14a"
    }
  },
  "curve": {
    "name": "CurveKcc20",
    "bytecodeHex": "6b01002000000000000000000000000000000000000000000000000000000000000000000800000000000000006c7604ee1fa82687637501157982599f69750114798201209d7501137982599f69750112798201209d7501117982519d75607982519d755f798201209d755e798201209d755d798201209d755c7982599f69755b798201209d755a7982519d75597982519d7558798201209d7557798201209d755679825197009d755579825197009d7554798201209d75537982599f6975782000000000000000000000000000000000000000000000000000000000000000008769011900a2011902d007a19a015a00a29a015a02d007a19a02f40100a29a02f40102d007a19a5a00a29a5a02d007a19a766902e80351a202e8030400e9a435a19a6902e80351a202e8030340420fa19a690480f0fa0200a20480f0fa020700404c948b3203a19a69b9be7600a2780700404c948b3203a19a780340420f960340420f9552799c9a6901177900a2011879b39f9a69011779bf0300002020f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764437e01ac7e8769011779bf0300002020f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764437e01ac7e876951d57620000000000000000000000000000000000000000000000000000000000000000087916976d0009c6952d5788769b47658a1690078787853799458a1697652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b7577687652799f637676519e78529e9a6376d55679879169687651937b757768b9009c69b9cf76d0519c6976d2519c697600d3009c697676765f795f797600a278030000019f9a69b9bf76827c75519601259c697600527f0200008769b9bb7600a278030000019f9a69b9be7600a2695479547954cd7e0801000000000000007e527954cd7e7858cd7e0200007e0823000000000000007e53795201257f7e760a436f76656e616e744944a75779876901247951a20125790400ca9a3ba19a690125790125790125790125790125790125790125795e79012c792000000000000000000000000000000000000000000000000000000000000000005979209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7876957795379876956790104876955790100876954792000000000000000000000000000000000000000000000000000000000000000008769587952799c69537978876901277951a20128790400ca9a3ba19a6901287901287901287901287901287901287901287920f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764432000000000000000000000000000000000000000000000000000000000000000005879209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf787695679527987695579010087695479010087695379200000000000000000000000000000000000000000000000000000000000000000876952797887690137790400ca9a3b01327994a169209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7012b79827c75519658cd012c797e012b79827c75519658cd012c797e7ed98801200139797e010801397958cd7e01200139797e01010139797e01010139797e01200139797e01200139797e7e7e7e7e7e7e012b797c7e012a797eaa02000001aa7e01207e7c7e01877e51c388209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7012b79827c75519658cd012c797e012b79827c75519658cd012c797e7ed98801200132797e010801327958cd7e01200132797e01010132797e01010132797e01200132797e01200132797e7e7e7e7e7e7e012b797c7e012a797eaa02000001aa7e01207e7c7e01877e52c38800c20123799c69012679012279013979010153799251cd7e012053797e0108537958cd7e7e7eb976c902b33994765193bc7c7eb976c9760286b9937cbc7eaa02000001aa7e01207e7c7e01877e00c3887575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757551677604bd268a3987637501147982599f697501137982599f69750112798201209d7501117982599f697560798201209d755f7982519d755e7982519d755d798201209d755c798201209d755b798201209d755a7982599f697559798201209d75587982519d75577982519d7556798201209d7555798201209d75547982599f697553798201209d755279916978200000000000000000000000000000000000000000000000000000000000000000879169011900a2011902d007a19a015a00a29a015a02d007a19a02f40100a29a02f40102d007a19a5a00a29a5a02d007a19a7669b9be7600a2780700404c948b3203a19a69760340420f96760340420f9552799c6901177900a0690117790700404c948b3203537994a1690117790340420f96760340420f950119799c6902e80351a202e8030400e9a435a19a69547951a255790400ca9a3ba19a6901177900a001187956799f9a69b9009c69b9cf76d0519c6976d2519c697600d3009c697676517878bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5879cf011279876901117900d159799c6954795879876953790104876952790100876978200000000000000000000000000000000000000000000000000000000000000000876955790111799c697676607901277993760700404c948b3203a1696079607993760400e9a435a1690114790128799402e803527993789502e8030114799301177995a26900c253799c69000117795279010153799251cd7e012053797e0108537958cd7e7e7eb976c902b33994765193bc7c7eb976c9760286b9937cbc7eaa02000001aa7e01207e7c7e01877e00c388011979d07651a278515293a19a69011a79d2529c69012b79012b79012b79012b79012b79012b79012b790119795c7960795979209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7876957795379876956790104876955790100876954792000000000000000000000000000000000000000000000000000000000000000008769587952799c695379788769012d79013779a2690127790127797800a25279b39f9a6978bf0300002052797e01ac7e87695c79519c63013079013079013079013079013079013079013079012f79011b795879209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf78769567952798769557901008769547901008769537920000000000000000000000000000000000000000000000000000000000000000087695279788769757575757575757575685c7952a263013079013079013079013079013079013079013079012f79012679011c7952cf013179876952bf5252c95102910093022d0f939452c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd5252c95102910093022d0f939452c95102910093022d0f93945193bc7e022d0f58cd5252c95102910093022d0f939451930291009352c95102910093022d0f9394519302910093022d0f93bc7e7ed9885252c95102910093022d0f93945151939352c95102910093022d0f939451519393012093bc5252c95102910093022d0f9394510122939352c95102910093022d0f939451012293935893bc5252c95102910093022d0f939451012b939352c95102910093022d0f939451012b9393012093bc5252c95102910093022d0f939451014c939352c95102910093022d0f939451014c93935193bc5252c95102910093022d0f939451014e939352c95102910093022d0f939451014e93935193bc5252c95102910093022d0f9394510150939352c95102910093022d0f93945101509393012093bc5252c95102910093022d0f9394510171939352c95102910093022d0f93945101719393012093bc54795979879169567956795679567956795679567960795779209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf78769547901008763557978876967547901018769557978d9876968011879011879011879011879011879011879011879011579011579011579011579011579011579011579011d795e79209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf787695c79567987695b79557987695a7954798769597953798769587978876975757575757575757575757575757575757575757575757575757575757575757575757575757575685c79539c63525193011f7978cf012979876978bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5479587987916975757575757575757568005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed9880120013a797e0108013a7958cd7e0120013a797e0101013a797e0101013a797e0120013a797e0120013a797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e01297900d3c388005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed98801200135797e010801357958cd7e01200135797e01010135797e01010135797e01200135797e01200135797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e012b7951d3c388012a7900d3c251bea269013d7901199502102796013e79015a9502102796013f795a950210279653c30300002020f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764437e01ac7e876953c25379a26954c30300002020e90f208fb3cf3a276404b8213af59fa30bff2aa1fb92cc2c7f433a9f0331d1237e01ac7e876954c25279a26955c30300002020438a4f623099e7c238970a8481b03d449fd45cc2c2185e739b28f28ce5342bb37e01ac7e876955c278a2697575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575516776047504c8b287637501147982599f697501137982599f69750112798201209d7501117982599f697560798201209d755f7982519d755e7982519d755d798201209d755c798201209d755b798201209d755a7982599f697559798201209d75587982519d75577982519d7556798201209d7555798201209d75547982599f697553798201209d755279916978200000000000000000000000000000000000000000000000000000000000000000879169011900a2011902d007a19a015a00a29a015a02d007a19a02f40100a29a02f40102d007a19a5a00a29a5a02d007a19a7669b9be7600a2780700404c948b3203a19a69760340420f96760340420f9552799c6901167900a0690116795279a1690116790340420f96760340420f950118799c6902e80351a202e8030400e9a435a19a6901187900a069547951a255790400ca9a3ba19a69b9009c69b9cf76d0519c6976d2519c697600d3009c697676517878bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5879cf011279876901117900d159799c6954795879876953790104876952790100876978200000000000000000000000000000000000000000000000000000000000000000876955790111799c6976760116790116797800a25279b39f9a6978bf0300002052797e01ac7e8769011579d07652a278515293a19a6952cf011779876952bf5252c95102910093022d0f939452c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd5252c95102910093022d0f939452c95102910093022d0f93945193bc7e022d0f58cd5252c95102910093022d0f939451930291009352c95102910093022d0f9394519302910093022d0f93bc7e7ed9885252c95102910093022d0f93945151939352c95102910093022d0f939451519393012093bc5252c95102910093022d0f9394510122939352c95102910093022d0f939451012293935893bc5252c95102910093022d0f939451012b939352c95102910093022d0f939451012b9393012093bc5252c95102910093022d0f939451014c939352c95102910093022d0f939451014c93935193bc5252c95102910093022d0f939451014e939352c95102910093022d0f939451014e93935193bc5252c95102910093022d0f9394510150939352c95102910093022d0f93945101509393012093bc5252c95102910093022d0f9394510171939352c95102910093022d0f93945101719393012093bc547901167987916956795679567956795679567956790126795779209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf78769547901008763557978876967547901018769557978d98769685f79539c63525193011e7978cf012879876978bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5479587987916975757575757575757568012279013879947651a26901227901227994012679013b7993760400ca9a3ba16902e803527993789502e8030126799301297995a26900c253799c69000129795279010153799251cd7e012053797e0108537958cd7e7e7eb976c902b33994765193bc7c7eb976c9760286b9937cbc7eaa02000001aa7e01207e7c7e01877e00c388012b79d27651a27852a19a69013d79013d79013d79013d79013d79013d79013d79012b795c790122795979209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7876957795379876956790104876955790100876954792000000000000000000000000000000000000000000000000000000000000000008769587952799c695379788769005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed9880120014a797e0108014a7958cd7e0120014a797e0101014a797e0101014a797e0120014a797e0120014a797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e01397900d3c38801387900d3c251bea2695c79529c6301417951a20142790400ca9a3ba19a690142790142790142790142790142790142790142790128790128790128790128790128790128790128790133795e79209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf787695c79567987695b79557987695a79547987695979537987695879788769005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed98801200154797e010801547958cd7e01200154797e01010154797e01010154797e01200154797e01200154797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e014a7951d3c388757575757575757575757575757575757568014a7901199502102796014b79015a9502102796014c795a950210279652c30300002020f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764437e01ac7e876952c25379a26953c30300002020e90f208fb3cf3a276404b8213af59fa30bff2aa1fb92cc2c7f433a9f0331d1237e01ac7e876953c25279a26954c30300002020438a4f623099e7c238970a8481b03d449fd45cc2c2185e739b28f28ce5342bb37e01ac7e876954c278a26955013e79014f795579945479945379945279c30300002053797e01ac7e87695279c278a26975757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575516776047b483a36876375607982599f69755f7982599f69755e798201209d755d7982599f69755c798201209d755b798201209d755a7982599f697559798201209d75587982519d75577982519d7556798201209d7555798201209d755479825197009d755379825197009d755279916978200000000000000000000000000000000000000000000000000000000000000000879169011900a2011902d007a19a015a00a29a015a02d007a19a02f40100a29a02f40102d007a19a5a00a29a5a02d007a19a766902e80351a202e8030340420fa19a69b9be760480f0fa02a269760700404c948b3203a1690112790340420f957651a2780700404c948b3203a19a697878947600a2697602102795537902f40195a2697602102795537902f40195520340420f950210279593a16954797651a2780400ca9a3ba19a69b9009c69b9cf76d0519c6976d2519c697600d3009c6976765979d0519c69517878bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5879cf011379876901127900d159799c6954795879876953790104876952790100876978200000000000000000000000000000000000000000000000000000000000000000876955790112799c69767600c251a26951011579011579010153799251cd7e012053797e0108537958cd7e7e7eb976c902b33994765193bc7c7eb976c9760286b9937cbc7eaa02000001aa7e01207e7c7e01877e00c3880125790112799c69012479011879876901237902e8039c69012279200000000000000000000000000000000000000000000000000000000000000000876951c20114799c69201d5e6ebba3a63cf3764edc71f3adb45a31375a9246008072138227bfe14cd54d011b79827c75519658cd011c797e011b79827c75519658cd011c797e7ed988010801277958cd7e010801277958cd7e01200127797e010801277958cd7e01200127797e7e7e7e7e011b797c7e011a797eaa02000001aa7e01207e7c7e01877e51c38851d57620000000000000000000000000000000000000000000000000000000000000000087917801117987919a6976d0009c69b47658a1690078787853799458a1697652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b7577687652799f637676519e6376d55679879169687651937b757768011c79d2519c690126790126790126790126790126790126790126795b79011e790111795979209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7876957795379876956790104876955790100876954792000000000000000000000000000000000000000000000000000000000000000008769587952799c695379788769005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed98801200133797e010801337958cd7e01200133797e01010133797e01010133797e01200133797e01200133797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e01297900d3c38801287900d3c251bea26953c30300002020e90f208fb3cf3a276404b8213af59fa30bff2aa1fb92cc2c7f433a9f0331d1237e01ac7e876953c2012479a269757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757551677604adc52c918763755a7982599f697559798201209d75587982599f697557798201209d75567982519d75557982519d7554798201209d7553798201209d75011900a2011902d007a19a015a00a29a015a02d007a19a02f40100a29a02f40102d007a19a5a00a29a5a02d007a19a537991537920000000000000000000000000000000000000000000000000000000000000000087919a789a695b7952a25c7952a19a69b45c7955939c69b9be7600a2780700404c948b3203a19a780340420f960340420f9552799c9a6902e80351a202e8030400e9a435a19a537951a29a53790400ca9a3ba19a69b9009c69b9cf76d0519c6976d2519c697600d3009c6976765679d0519c69517878bf52795379c95102910093022d0f93945479c95102910093022d0f93945102910093022d0f9393bcaa02000001aa7e01207e7c7e01877e88209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75158cd53795479c95102910093022d0f93945579c95102910093022d0f93945193bc7e022d0f58cd54795579c95102910093022d0f93945193029100935679c95102910093022d0f9394519302910093022d0f93bc7e7ed988785279c95102910093022d0f9394515193935379c95102910093022d0f939451519393012093bc52795379c95102910093022d0f939451012293935479c95102910093022d0f939451012293935893bc53795479c95102910093022d0f939451012b93935579c95102910093022d0f939451012b9393012093bc54795579c95102910093022d0f939451014c93935679c95102910093022d0f939451014c93935193bc55795679c95102910093022d0f939451014e93935779c95102910093022d0f939451014e93935193bc56795779c95102910093022d0f939451015093935879c95102910093022d0f93945101509393012093bc57795879c95102910093022d0f939451017193935979c95102910093022d0f93945101719393012093bc5879cf607987695f7900d159799c6954795879876953790104876952790100876978200000000000000000000000000000000000000000000000000000000000000000876955795f799c697676011179d2011b7951939c69000000000000012079787853799452a1697652799f6376527893bf5252799352537993c951017593021102939452547993c9510175930211029394510175930211029393bcaa02000001aa7e01207e7c7e01877e882048c62d549a75253bb57a245782d5e1ae020566745c538eca957dea682222740a5158cd5253799352547993c951017593021102939452557993c95101759302110293945193bc7e02110258cd5254799352557993c9510175930211029394519301759352567993c9510175930211029394519301759302110293bc7e7ed98852789352527993c95101759302110293945151939352537993c951017593021102939451519393012093bc5252799352537993c9510175930211029394510122939352547993c95101759302110293945101229393012093bc5253799352547993c9510175930211029394510143939352557993c95101759302110293945101439393012093bc5254799352557993c9510175930211029394510164939352567993c951017593021102939451016493935893bc5255799352567993c951017593021102939451016d939352577993c951017593021102939451016d93935893bc5479011a7987547920000000000000000000000000000000000000000000000000000000000000000087919a6952790120798769780480f0fa02a252790340420f960340420f9553799c9a69780700404c948b3203011e79945f7994a1697651a2780400ca9a3ba19a6978011995021027965279015a950210279653795a9502102796527904002d31019f6304002d3101537a757b7b687804002d31019f6304002d31017b757c687604002d31019f6304002d3101776852597993be55790480f0fa029354799353799352799304002d3101939c69607955799301117a75607956790340420f969301117a75607955799301117a75607955799301117a75607955799301117a755d7951935f7a75567a75567a75567a75567a75567a75567a75567a75567a75567a756b557a6b557a6b6c6c6c687652799f6376527893bf5252799352537993c951017593021102939452547993c9510175930211029394510175930211029393bcaa02000001aa7e01207e7c7e01877e882048c62d549a75253bb57a245782d5e1ae020566745c538eca957dea682222740a5158cd5253799352547993c951017593021102939452557993c95101759302110293945193bc7e02110258cd5254799352557993c9510175930211029394519301759352567993c9510175930211029394519301759302110293bc7e7ed98852789352527993c95101759302110293945151939352537993c951017593021102939451519393012093bc5252799352537993c9510175930211029394510122939352547993c95101759302110293945101229393012093bc5253799352547993c9510175930211029394510143939352557993c95101759302110293945101439393012093bc5254799352557993c9510175930211029394510164939352567993c951017593021102939451016493935893bc5255799352567993c951017593021102939451016d939352577993c951017593021102939451016d93935893bc5479011a7987547920000000000000000000000000000000000000000000000000000000000000000087919a6952790120798769780480f0fa02a252790340420f960340420f9553799c9a69780700404c948b3203011e79945f7994a1697651a2780400ca9a3ba19a6978011995021027965279015a950210279653795a9502102796527904002d31019f6304002d3101537a757b7b687804002d31019f6304002d31017b757c687604002d31019f6304002d3101776852597993be55790480f0fa029354799353799352799304002d3101939c69607955799301117a75607956790340420f969301117a75607955799301117a75607955799301117a75607955799301117a755d7951935f7a75567a75567a75567a75567a75567a75567a75567a75567a75567a756b557a6b557a6b6c6c6c680116795879930121797651a278011c799f9a6902e80352790340420f969302e803011a790340420f9693011c799578537995765279a269765279547993a16900c255799c6900011f795579010153799251cd7e012053797e0108537958cd7e7e7eb976c902b33994765193bc7c7eb976c9760286b9937cbc7eaa02000001aa7e01207e7c7e01877e00c3880129790129790129790129790129790129790129790122795e790119795979209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7876957795379876956790104876955790100876954792000000000000000000000000000000000000000000000000000000000000000008769587952799c695379788769005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed98801200136797e010801367958cd7e01200136797e01010136797e01010136797e01200136797e01200136797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e012e7900d3c388012d7900d3c251bea269012c7901137994011b7951a269000000013a79787853799452a1697652799f6376527893bf5252799352537993c951017593021102939452547993c9510175930211029394510175930211029393bcaa02000001aa7e01207e7c7e01877e882048c62d549a75253bb57a245782d5e1ae020566745c538eca957dea682222740a5158cd5253799352547993c951017593021102939452557993c95101759302110293945193bc7e02110258cd5254799352557993c9510175930211029394519301759352567993c9510175930211029394519301759302110293bc7e7ed98852789352527993c95101759302110293945151939352537993c951017593021102939451519393012093bc5252799352537993c9510175930211029394510122939352547993c95101759302110293945101229393012093bc5253799352547993c9510175930211029394510143939352557993c95101759302110293945101439393012093bc5254799352557993c9510175930211029394510164939352567993c951017593021102939451016493935893bc5255799352567993c951017593021102939451016d939352577993c951017593021102939451016d93935893bc5b7952790340420f9695012779965a7978935b7a75577901447951949c635c795c79947b757c685b795279935c7a7552795479a269209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75379587901000100200000000000000000000000000000000000000000000000000000000000000000012f79005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed988012059797e0108597958cd7e012059797e010159797e010159797e012059797e012059797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e0144790113795193d3c3880143790112795193d3c20480f0fa029c69011179519301137a75777777777777777777537a75537a75537a75537a75537a75537a75537a756b7b6b7b6b7c6b6c6c6c6c687652799f6376527893bf5252799352537993c951017593021102939452547993c9510175930211029394510175930211029393bcaa02000001aa7e01207e7c7e01877e882048c62d549a75253bb57a245782d5e1ae020566745c538eca957dea682222740a5158cd5253799352547993c951017593021102939452557993c95101759302110293945193bc7e02110258cd5254799352557993c9510175930211029394519301759352567993c9510175930211029394519301759302110293bc7e7ed98852789352527993c95101759302110293945151939352537993c951017593021102939451519393012093bc5252799352537993c9510175930211029394510122939352547993c95101759302110293945101229393012093bc5253799352547993c9510175930211029394510143939352557993c95101759302110293945101439393012093bc5254799352557993c9510175930211029394510164939352567993c951017593021102939451016493935893bc5255799352567993c951017593021102939451016d939352577993c951017593021102939451016d93935893bc5b7952790340420f9695012779965a7978935b7a75577901447951949c635c795c79947b757c685b795279935c7a7552795479a269209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75379587901000100200000000000000000000000000000000000000000000000000000000000000000012f79005151c95102910093022d0f939451c95102910093022d0f93945193bc77005151c95102910093022d0f939451930291009351c95102910093022d0f9394519302910093022d0f93bc77209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf75279827c75519658cd53797e5279827c75519658cd53797e7ed988012059797e0108597958cd7e012059797e010159797e010159797e012059797e012059797e7e7e7e7e7e7e52797c7e787eaa02000001aa7e01207e7c7e01877e0144790113795193d3c3880143790112795193d3c20480f0fa029c69011179519301137a75777777777777777777537a75537a75537a75537a75537a75537a75537a756b7b6b7b6b7c6b6c6c6c6c6853795679a169013c795293c30300002020f4f6a5667475b3b52468751c478faad9ea15075c79adeca9f5288311ef1764437e01ac7e8769013c795293c20120799c69013c795393c30300002020e90f208fb3cf3a276404b8213af59fa30bff2aa1fb92cc2c7f433a9f0331d1237e01ac7e8769013c795393c2011f799c69013c795493c30300002020438a4f623099e7c238970a8481b03d449fd45cc2c2185e739b28f28ce5342bb37e01ac7e8769013c795493c2011e799c697575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757575757551676a6868686868",
    "stateSpan": {
      "offset": 1,
      "len": 44
    },
    "prefixLen": 1,
    "suffixLen": 14726,
    "templateHash": "1f4a74c2097c05e15676d36f148dce852e1fb534b3672dab915fd49aaf51b006",
    "dispatchTags": {
      "batchBuy": "adc52c91",
      "buy": "bd268a39",
      "graduate": "7b483a36",
      "init": "ee1fa826",
      "sell": "7504c8b2"
    }
  }
};

// src/walletMatrix/walletMatrix.ts
var WALLET_MATRIX_RECORD_VERSION = "KRON-WALLET-MATRIX-1";
var WALLET_MATRIX_SHAPES = ["transfer (1 piece)", "transfer (2 pieces)", "sell (2 pieces + change)", "buy (1 merge)"];
var WALLET_MATRIX_COVERAGE = [
  "1-input transfer \u2192 transfer (1 piece)",
  "2-piece sell \u2192 sell (2 pieces + change)",
  "2 covenant + 1 funding input \u2192 transfer (2 pieces)",
  "owner-witness length variants 64/66/0 \u2192 covenant facts, proven in the VM by verify:kcc20v1-sighash (wallet-independent)",
  "kaspa_signInputs where offered \u2192 the path column"
];
var WALLET_MATRIX_NOTE = "dry run over fake outpoints \u2014 proves the wallet signs the requested inputs with the shapes shown; on-chain acceptance is the tn10 flow run";
var KAS = 100000000n;
var DUST = 50000000n;
var NETWORK_FEE = 10000n;
var RECIPIENT = "b2".repeat(32);
var TOKEN_COVID = "11".repeat(32);
var CURVE_COVID = "cc".repeat(32);
var fakeOutpoint = (i) => ({ transactionId: (160 + i).toString(16).padStart(2, "0").repeat(32), index: 0 });
function referenceTemplatesV1() {
  const R = REFERENCE_TEMPLATES_V1;
  const token = tokenTemplateFromCompiledV1(compiledFromServerV1("token", R.token));
  const curve = curveTemplateFromCompiledV1(compiledFromServerV1("curve", R.curve), familyCurveParamsV1(R.params), token);
  return { schema: R.schema, token, curve };
}
var xOnlyHex = (h) => {
  const s = String(h ?? "").replace(/^0x/, "").toLowerCase();
  return /^[0-9a-f]{64}$/.test(s) ? s : null;
};
function assertTestNetwork(network) {
  if (!network) throw new Error("wallet matrix: pass the network id the wallet is on (e.g. testnet-10)");
  if (/^mainnet/i.test(network)) throw new Error(`wallet matrix: refusing network "${network}". This is a testnet tool; run it with a testnet-10 wallet`);
}
function buildWalletMatrixShapes(k, o) {
  const pubHex = xOnlyHex(o.holderPubkey);
  if (!pubHex) throw new Error("wallet matrix: holderPubkey must be a 32-byte x-only public key (64 hex)");
  const kk = k;
  const { token, curve } = o.templates ?? referenceTemplatesV1();
  const holder = bytesOfHexV1(pubHex);
  const A = bytesOfHexV1(TOKEN_COVID), C = bytesOfHexV1(CURVE_COVID), recipient = bytesOfHexV1(RECIPIENT);
  const piece = (i, amount) => ({ ...fakeOutpoint(i), value: DUST, state: p2pkOwnedV1(holder, amount) });
  const funding = (i) => ({ outpoint: fakeOutpoint(i), amount: 20n * KAS, scriptPublicKey: new kk.ScriptPublicKey(0, `20${pubHex}ac`), blockDaaScore: 0n, isCoinbase: false, address: o.address });
  const assemble = (spend, f) => assembleFamilyTx(k, { spend, fundingEntries: f, changeAddress: o.address, networkFee: NETWORK_FEE, networkId: o.network });
  const live = { graduated: false, tokenCovid: A, tokenReserve: 1000000n };
  const curveUtxo = () => ({ ...fakeOutpoint(0), realKas: 100n * KAS, state: live });
  const inventory = () => ({ ...fakeOutpoint(1), value: DUST, amount: 1000000n });
  const blake33 = void 0;
  const built = [
    ["transfer (1 piece)", buildTokenTransferV1(k, token, A, [piece(0, 1000n)], holder, recipient, 400n), [funding(1)]],
    ["transfer (2 pieces)", buildTokenTransferV1(k, token, A, [piece(0, 600n), piece(1, 400n)], holder, recipient, 1000n), [funding(2)]],
    ["sell (2 pieces + change)", buildCurveV1Sell(k, curve, curveUtxo(), [piece(2, 6000n), piece(3, 4400n)], inventory(), C, holder, 10000n, 1n * KAS, { tokenDust: DUST, blake3: blake33 }), [funding(4)]],
    ["buy (1 merge)", buildCurveV1Buy(k, curve, curveUtxo(), inventory(), C, holder, 10n * KAS, 9009n, [piece(2, 500n)], { tokenDust: DUST, blake3: blake33 }), [funding(3)]]
  ];
  return built.map(([shape, spend, f]) => {
    const asm = assemble(spend, f);
    return { shape, spend, asm, signIndexes: [...asm.fundingInputIndexes, ...asm.tokenSignInputIndexes] };
  });
}
var now = () => typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
function walletMatrixWalletInfo(wallet, build) {
  return { label: wallet.label, provider: wallet.provider, covenantInputSigning: wallet.covenantInputSigning ?? null, signInputs: typeof wallet.signInputs === "function", signPskt: typeof wallet.signPskt === "function", build: String(build ?? "") };
}
async function runWalletMatrix(k, wallet, opts) {
  const network = String(opts?.network ?? "");
  assertTestNetwork(network);
  const address = wallet.getAddress();
  if (!address) throw new Error(`wallet matrix: connect ${wallet.label} first (getAddress() returned nothing)`);
  const holderPubkey = xOnlyHex(await wallet.getXOnlyPublicKey?.());
  if (!holderPubkey) throw new Error(`${wallet.label} did not return its public key`);
  const kk = k;
  const derived = String(kk.addressFromScriptPublicKey(new kk.ScriptPublicKey(0, `20${holderPubkey}ac`), network)?.toString() ?? "");
  if (derived.toLowerCase() !== String(address).toLowerCase()) {
    throw new Error(`wallet matrix: ${wallet.label}'s address ${address} is not the ${network} address of the public key it returned (${derived}). Check the wallet is on ${network} and getXOnlyPublicKey returns the account's x-only key`);
  }
  const shapes = buildWalletMatrixShapes(k, { holderPubkey, address, network, templates: opts.templates });
  const results = [];
  for (const [index, { shape, spend, asm, signIndexes }] of shapes.entries()) {
    const approvalScreen = opts.approvalScreens?.[shape] ?? "";
    opts.onProgress?.({ phase: "signing", shape, index, of: shapes.length, signIndexes: [...signIndexes] });
    const t0 = now();
    let row;
    try {
      const mass = massDimsV1(k, asm.transaction, network, signIndexes);
      const result = await signWithWalletV1(k, wallet, asm, spend, { networkId: network });
      row = { shape, status: "ok", path: result.path, requested: result.request.signInputs.length, answer: result.answer, error: null, ms: Math.round(now() - t0), mass: { compute: String(mass.compute), transient: String(mass.transient), storage: String(mass.storage) }, approvalScreen };
    } catch (e) {
      row = { shape, status: "error", path: null, requested: null, answer: null, error: String(e?.message ?? e), ms: Math.round(now() - t0), mass: null, approvalScreen };
    }
    results.push(row);
    opts.onProgress?.({ phase: "done", shape, index, of: shapes.length, result: row });
  }
  return { v: WALLET_MATRIX_RECORD_VERSION, recordedAt: (/* @__PURE__ */ new Date()).toISOString(), network, wallet: walletMatrixWalletInfo(wallet, opts.build), synthetic: true, note: WALLET_MATRIX_NOTE, results };
}
function withApprovalScreens(record, texts) {
  for (const key of Object.keys(texts)) if (!WALLET_MATRIX_SHAPES.includes(key)) throw new Error(`wallet matrix: unknown shape "${key}" (expected one of: ${WALLET_MATRIX_SHAPES.join(", ")})`);
  return { ...record, results: record.results.map((r) => ({ ...r, approvalScreen: texts[r.shape] ?? r.approvalScreen })) };
}
var formatWalletMatrixRecord = (record) => JSON.stringify(record, null, 2);

// src/wallet/index.ts
var wallet_exports = {};
__export(wallet_exports, {
  ExampleWalletAdapter: () => ExampleWalletAdapter,
  KASPA_ANNOUNCE_PROVIDER_EVENT: () => KASPA_ANNOUNCE_PROVIDER_EVENT,
  KASPA_NETWORKS: () => KASPA_NETWORKS,
  KASPA_REQUEST_PROVIDER_EVENT: () => KASPA_REQUEST_PROVIDER_EVENT,
  WalletCapabilityError: () => WalletCapabilityError,
  announceKaspaWallet: () => announceKaspaWallet,
  normalizeKaspaNetworkId: () => normalizeKaspaNetworkId,
  requestKaspaWallets: () => requestKaspaWallets
});

// src/wallet/types.ts
var WalletCapabilityError = class extends Error {
  constructor(provider2, method, hint) {
    super(`${provider2} does not implement ${method}()${hint ? ` \u2014 ${hint}` : ""}`);
    this.provider = provider2;
    this.method = method;
    this.name = "WalletCapabilityError";
  }
  provider;
  method;
};

// src/wallet/discovery.ts
var KASPA_NETWORKS = {
  MAINNET: "mainnet",
  TESTNET_10: "testnet-10",
  TESTNET_11: "testnet-11",
  DEVNET: "devnet"
};
var normalizeKaspaNetworkId = (id) => id.startsWith("kaspa_") ? id.slice("kaspa_".length).replace(/_/g, "-") : id;
var KASPA_REQUEST_PROVIDER_EVENT = "kaspa:requestProvider";
var KASPA_ANNOUNCE_PROVIDER_EVENT = "kaspa:provider";
function announceKaspaWallet(info, provider2) {
  if (typeof window === "undefined") return () => {
  };
  const detail = Object.freeze({ info: Object.freeze({ ...info }), provider: provider2 });
  const announce = () => window.dispatchEvent(new CustomEvent(KASPA_ANNOUNCE_PROVIDER_EVENT, { detail }));
  window.addEventListener(KASPA_REQUEST_PROVIDER_EVENT, announce);
  announce();
  return () => window.removeEventListener(KASPA_REQUEST_PROVIDER_EVENT, announce);
}
var isSafeIcon = (icon) => typeof icon === "string" && /^data:/i.test(icon.trim());
function requestKaspaWallets(onAnnounce) {
  if (typeof window === "undefined") return () => {
  };
  const listener = (e) => {
    const detail = e.detail;
    if (!detail?.info?.uuid || !detail?.info?.name) return;
    if (typeof detail.provider?.requestAccounts !== "function") return;
    if (detail.info.icon != null && !isSafeIcon(detail.info.icon)) {
      onAnnounce({ info: { ...detail.info, icon: "" }, provider: detail.provider });
      return;
    }
    onAnnounce(detail);
  };
  window.addEventListener(KASPA_ANNOUNCE_PROVIDER_EVENT, listener);
  window.dispatchEvent(new Event(KASPA_REQUEST_PROVIDER_EVENT));
  return () => window.removeEventListener(KASPA_ANNOUNCE_PROVIDER_EVENT, listener);
}

// src/wallet/example.ts
var GLOBAL_NAME = "exampleWallet";
var provider = () => {
  const p = globalThis[GLOBAL_NAME];
  if (!p) throw new Error(`${GLOBAL_NAME} not installed`);
  return p;
};
var ExampleWalletAdapter = class {
  provider = GLOBAL_NAME;
  label = "Example Wallet (template)";
  address = null;
  isAvailable() {
    return typeof globalThis[GLOBAL_NAME] !== "undefined";
  }
  capabilities() {
    return { signPskt: true, getXOnlyPublicKey: true, signMessage: true, reconnect: true };
  }
  async connect() {
    const p = provider();
    const accounts = await p.requestAccounts();
    this.address = accounts?.[0] ?? null;
    if (!this.address) throw new Error("No account authorized");
    return this.address;
  }
  async reconnect() {
    const p = globalThis[GLOBAL_NAME];
    if (!p) return null;
    try {
      const accounts = await p.getAccounts?.() ?? [];
      if (!accounts.length) return null;
      this.address = accounts[0];
      return this.address;
    } catch {
      return null;
    }
  }
  getAddress() {
    return this.address;
  }
  async signPskt(txJsonString, signInputs) {
    const p = provider();
    const options = { signInputs: signInputs.map((s) => ({ index: s.index, sighashType: s.sighashType ?? 1 })) };
    const res = await p.signPskt({ txJsonString, options });
    return typeof res === "string" ? res : res?.txJsonString ?? res?.signedTx ?? res?.tx ?? JSON.stringify(res);
  }
  async getXOnlyPublicKey() {
    const p = provider();
    const pub = await p.getPublicKey?.();
    if (!pub) return null;
    const hex = pub.replace(/^0x/, "").toLowerCase();
    if (hex.length === 64) return hex;
    if (hex.length === 66 && /^0[23]/.test(hex)) return hex.slice(2);
    if (hex.length === 130 && hex.startsWith("04")) return hex.slice(2, 66);
    return null;
  }
  async signMessage(message) {
    const p = provider();
    const publicKey = await this.getXOnlyPublicKey();
    if (!publicKey) return null;
    const signature = await p.signMessage(message);
    return { signature, publicKey };
  }
  disconnect() {
    this.address = null;
  }
};

// src/client/index.ts
var client_exports = {};
__export(client_exports, {
  DEX_LP_FEE_BPS_DEFAULT_V1: () => DEX_LP_FEE_BPS_DEFAULT_V1,
  FAMILY_COMPILE_KEYS: () => FAMILY_COMPILE_KEYS,
  IndexerClient: () => IndexerClient,
  POOL_LOCKED_SHARES_DEFAULT_V1: () => POOL_LOCKED_SHARES_DEFAULT_V1,
  RegistryClient: () => RegistryClient,
  SequencerClient: () => SequencerClient,
  familyCompileBodyV1: () => familyCompileBodyV1,
  familyCurveParamsV1: () => familyCurveParamsV1,
  familyPoolParamsV1: () => familyPoolParamsV1,
  fetchCpTemplates: () => fetchCpTemplates,
  fetchFamilyTemplates: () => fetchFamilyTemplates,
  shapeCpTemplates: () => shapeCpTemplates,
  shapeFamilyTemplates: () => shapeFamilyTemplates
});

// src/client/indexerClient.ts
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const body = await res.json();
  return body.result;
}
var qs = (params) => {
  const parts = Object.entries(params).filter(([, v]) => v !== void 0).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
};
var IndexerClient = class {
  /** @param baseUrl mainnet: 'https://idx.kron.technology/v1/kcc20' · TN10 staging:
   *  'https://idx.krontest.xyz/v1/kcc20' — no default baked in; pass the network-appropriate URL. */
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }
  baseUrl;
  info() {
    return fetchJson(`${this.baseUrl}/info`);
  }
  /** The indexer serves 50 rows unless told otherwise and 500 at most, so a bare `markets()` is only the first page: pass `limit`, and
   *  `offset` to page past 500, to read them all. */
  markets(opts = {}) {
    return fetchJson(`${this.baseUrl}/markets${qs(opts)}`);
  }
  topTraders() {
    return fetchJson(`${this.baseUrl}/top-traders`);
  }
  token(tick) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}`);
  }
  balance(tick, address) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/address/${encodeURIComponent(address)}`);
  }
  tokenlist(address) {
    return fetchJson(`${this.baseUrl}/address/${encodeURIComponent(address)}/tokenlist`);
  }
  tokenUtxos(tick, address) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/address/${encodeURIComponent(address)}/utxos`);
  }
  holders(tick) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/holders`);
  }
  trades(tick, opts = {}) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/trades${qs(opts)}`);
  }
  ohlc(tick, opts) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/ohlc${qs(opts)}`);
  }
  addressTrades(address, opts = {}) {
    return fetchJson(`${this.baseUrl}/address/${encodeURIComponent(address)}/trades${qs(opts)}`);
  }
  /** One address's trade history on ONE token (a wallet's per-token history view). */
  tokenAddressTrades(tick, address, opts = {}) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/address/${encodeURIComponent(address)}/trades${qs(opts)}`);
  }
  poolhead(tick) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/poolhead`);
  }
  /** LP-bind integrity for `tick`'s pool: `true` safe, `false` counterfeit, `null` not-yet-verifiable. See
   *  `CpState.lpBindVerified`. Returns `null` (fail-safe) when the field is absent (indexer predates it). */
  async lpBindVerified(tick) {
    const info = await this.token(tick);
    const row = Array.isArray(info) ? info[0] : info;
    const v = row?.cpState?.lpBindVerified;
    return v === true ? true : v === false ? false : null;
  }
  /** MANDATORY gate before `poolCp.buildAddLiquidity`: throws unless the pool's LP shares are provably honest.
   *  A pre-`e5469a7ad482` pool can be counterfeit-bound so that added liquidity is drained by counterfeit shares;
   *  only an exact L-supply match clears it. Fail-safe: an unverifiable (`null`) pool also throws. Removing
   *  liquidity does not need this. */
  async assertLpBindSafe(tick) {
    const v = await this.lpBindVerified(tick);
    if (v !== true) {
      throw new Error(v === false ? `Refusing to add liquidity to ${tick}: the pool's LP shares failed an on-chain integrity check (its bindLp was not a genuine genesis \u2014 counterfeit shares could drain your deposit).` : `Refusing to add liquidity to ${tick}: the pool's LP-share integrity is not confirmed yet (retry shortly).`);
    }
  }
  lpUtxos(tick, address) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/lp/${encodeURIComponent(address)}/utxos`);
  }
  /** Throws on the route's 404: a tick the indexer doesn't know or whose pool has no LP shares bound yet, or a token of the KCC-20
   *  standard family (imported tokens included), whose pools the indexer doesn't count fees for yet. */
  lpEarnings(tick, address) {
    return fetchJson(`${this.baseUrl}/token/${encodeURIComponent(tick)}/lp/${encodeURIComponent(address)}/earnings`);
  }
  /**
   * Subscribe to the SSE update stream (all tokens, or one if `tick` is given). Returns an unsubscribe
   * function. Browser: uses the native EventSource. Node: pass an EventSource-compatible constructor (e.g.
   * the `eventsource` npm package) via `EventSourceImpl` — Node has no built-in EventSource on most
   * supported versions.
   */
  stream(onUpdate, opts = {}) {
    const ES = opts.EventSourceImpl ?? globalThis.EventSource;
    if (!ES) throw new Error('No EventSource available \u2014 in Node, pass EventSourceImpl (e.g. from the "eventsource" package)');
    const es = new ES(`${this.baseUrl}/stream${qs({ tick: opts.tick })}`);
    es.addEventListener("update", (ev) => {
      try {
        onUpdate(JSON.parse(ev.data));
      } catch {
      }
    });
    return () => es.close();
  }
};

// src/client/registryClient.ts
var RegistryClient = class {
  /** @param baseUrl mainnet: 'https://api.kron.technology' · TN10 staging: 'https://api.krontest.xyz' */
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }
  baseUrl;
  async tokens() {
    const res = await fetch(`${this.baseUrl}/api/registry/tokens`);
    if (!res.ok) throw new Error(`registry tokens -> HTTP ${res.status}`);
    const body = await res.json();
    return body.tokens;
  }
  /** Fetch the public token list — a tokenlists.org-shaped index of KRON tokens for wallets/explorers/
   *  aggregators. Default = chain-verified tokens only (anti-phishing); `{ all: true }` adds unverified ones
   *  (each tagged `extensions.chainVerified:false`). Verify any entry against the chain with
   *  verify.verifyTokenListEntry before trusting it. */
  async tokenlist(opts) {
    const q = opts?.all ? "?all=1" : "";
    const res = await fetch(`${this.baseUrl}/api/registry/tokenlist${q}`);
    if (!res.ok) throw new Error(`registry tokenlist -> HTTP ${res.status}`);
    return await res.json();
  }
};

// src/client/sequencerClient.ts
var SequencerClient = class {
  /** @param baseUrl mainnet: 'https://seq.kron.technology' · TN10 staging: 'https://seq.krontest.xyz'.
   *  CORS is deliberately locked to KRON's own site, so an ordinary web page gets a CORS failure, not a
   *  sequencer response. Server-side callers work, as do MV3 extensions that declare
   *  `host_permissions: ["https://seq.kron.technology/*"]` and call from the extension page or service
   *  worker (not a content script). Rate limits are per client IP. */
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }
  baseUrl;
  async health() {
    const res = await fetch(`${this.baseUrl}/health`);
    return res.json();
  }
  /** The in-flight head + queue depth for a pool — use this instead of the indexer's confirmed `poolhead`
   *  when the pool is busy, so you build on the latest unconfirmed state.
   *  `tick` is the token TICK (e.g. 'pepe'), NOT the pool P2SH — earlier releases named this parameter
   *  `poolP2sh`, but the deployed sequencer has always keyed pools by tick; a P2SH gets an unknown-pool gate. */
  async head(tick) {
    const res = await fetch(`${this.baseUrl}/head?pool=${encodeURIComponent(tick)}`);
    if (!res.ok) throw new Error(`sequencer head -> HTTP ${res.status}`);
    return res.json();
  }
  /** Enqueue a signed swap tx built against a `head()` snapshot. A 409-shaped `{ok:false, retry:true}`
   *  means `prevHead` is stale — re-fetch `head()` and rebuild.
   *
   *  `ref` (optional) — your partner tag (kron.technology/wallets): 2–32 chars of `a-z 0-9 - _`,
   *  case-insensitive. A malformed tag is rejected with 400 so a misconfigured integration fails on the
   *  first submit rather than silently at settlement. NOTE: the canonical attribution path is the ON-CHAIN
   *  payload tag (`encodePartnerTag` — UTF-8 `kron:r:<ref>` hex-encoded in `tx.payload`), which is credited
   *  route-independently (sequencer or direct submission); this field is the legacy sequencer-side record. */
  async submit(body) {
    const res = await fetch(`${this.baseUrl}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    return res.json();
  }
  /** The in-flight curve head + queue depth for a pre-graduation token, keyed by its curve covenant id
   *  (hex). `head: null` with `ok: true` means no chain is in flight — the normal state for any idle curve,
   *  and for every curve right after a sequencer restart. It does NOT mean the curve is unknown or untradeable:
   *  build against the node's live curve UTXO and submit HERE anyway (the sequencer adopts that head). Whether
   *  a curve is legitimate is a token-list question (`verifyTokenListEntry`), never a sequencer one.
   *
   *  Fallback policy (what KRON's own web client does):
   *  - sequencer unreachable (this throws / HTTP error), or a definitive submit rejection (malformed,
   *    reserve-mismatch) → build against the node and submit directly; the covenant enforces everything.
   *  - submit `409` with `retry: true` (`stale-head`, `full`) → rebuild on a fresh head, a few times; then
   *    show "market busy" rather than going direct (a direct build would orphan against the in-flight chain).
   *    Make each rebuild share at least one funding input with the attempt it replaces, so at most one lands.
   *  - `ambiguous` or a lost response → never direct, never rebuild: reconcile via `curveStatus()`. */
  async curveHead(curveCovid) {
    const res = await fetch(`${this.baseUrl}/curve/head?covid=${encodeURIComponent(curveCovid)}`);
    if (!res.ok && res.status !== 409) throw new Error(`sequencer curve head -> HTTP ${res.status}`);
    return res.json();
  }
  /** Enqueue a signed pre-graduation buy/sell built against a `curveHead()` snapshot. A 409-shaped
   *  `{ok:false, retry:true}` means `prevHead` is stale — re-fetch `curveHead()` and rebuild.
   *  `ref` — optional partner tag, same contract as `submit()`. */
  async curveSubmit(body) {
    const res = await fetch(`${this.baseUrl}/curve/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    return res.json();
  }
  /** The sequencer's view of a submitted tx: `state` is one of `broadcasting`, `accepted`, `rejected`,
   *  `broadcast-ambiguous`, `confirmed`, `dropped` (chain evicted), or `unknown` (never seen / aged out).
   *  On-chain acceptance is the settlement truth; poll this (or subscribe to `events()`) after `submit()`.
   *  `broadcast-ambiguous` means the tx may already be in the mempool — do NOT re-submit a REBUILT tx
   *  (new txid) on a timeout without checking here first, or you can double-spend your own funding inputs. */
  async status(tick, txid) {
    const res = await fetch(`${this.baseUrl}/status?pool=${encodeURIComponent(tick)}&txid=${encodeURIComponent(txid)}`);
    if (!res.ok) throw new Error(`sequencer status -> HTTP ${res.status}`);
    return res.json();
  }
  /** `status()` for a pre-graduation curve trade, keyed by the curve covenant id (the same key as
   *  `curveHead()` / `curveSubmit()`). Use it to reconcile a `curveSubmit()` whose response was lost or
   *  came back `broadcast-ambiguous`.
   *
   *  The sequencer keeps this state in memory: a restart or age-out turns any txid into `unknown`, so
   *  `unknown` does NOT mean the tx failed — check the chain (node, or `api.kaspa.org/transactions/<txid>`)
   *  before concluding.
   *
   *  Safe retry after a lost response or `broadcast-ambiguous`: re-send the IDENTICAL stored signed tx
   *  string to `curveSubmit()`. The sequencer answers a txid it already holds from its record
   *  (`{ ok: true, duplicate: true, state }`) instead of re-ordering it, and re-broadcasts an ambiguous one.
   *  If the resend comes back `stale-head` / `retry: true` (a sequencer that restarted, or one predating
   *  duplicate handling), that does NOT mean the first copy failed: reconcile with this method and the chain
   *  first. Rebuild only once the original is `rejected` / `dropped`, or absent from the chain after the
   *  head has moved — a rebuilt tx is a second trade. */
  async curveStatus(curveCovid, txid) {
    const res = await fetch(`${this.baseUrl}/curve/status?covid=${encodeURIComponent(curveCovid)}&txid=${encodeURIComponent(txid)}`);
    if (!res.ok) throw new Error(`sequencer curve status -> HTTP ${res.status}`);
    return res.json();
  }
  /** SSE: head changes for a pool (`tick`, same key as `head()`). Same Node-EventSource caveat as
   *  IndexerClient.stream. */
  events(tick, onEvent, EventSourceImpl) {
    const ES = EventSourceImpl ?? globalThis.EventSource;
    if (!ES) throw new Error('No EventSource available \u2014 in Node, pass EventSourceImpl (e.g. from the "eventsource" package)');
    const es = new ES(`${this.baseUrl}/events?pool=${encodeURIComponent(tick)}`);
    es.onmessage = (ev) => {
      try {
        onEvent(JSON.parse(ev.data));
      } catch {
      }
    };
    return () => es.close();
  }
};

// src/client/templates.ts
var hexToBytes4 = (h) => Uint8Array.from((h.replace(/^0x/, "").match(/../g) ?? []).map((b) => parseInt(b, 16)));
var DISCRIMINATORS = ["tradeRecipientBound", "poolRecipientBound", "zeroRemoveAllowed", "canonicalLpInventory"];
function shapeCpTemplates(t) {
  const p = t.params;
  if (!p || !DISCRIMINATORS.some((f) => p[f] !== void 0)) {
    throw new Error(
      "cp-template response carries no ABI discriminators (" + DISCRIMINATORS.join(", ") + ') \u2014 this backend predates the recipient-bound covenant schemas. Shaping it would silently build the LEGACY ABI, which recipient-bound tokens reject at submit with "pick at an invalid location". Point at a current deployment (e.g. https://api.kron.technology).'
    );
  }
  return {
    token: { script: hexToBytes4(t.token.scriptHex), stateStart: t.token.stateStart, maxIns: t.token.maxIns, maxOuts: t.token.maxOuts },
    pool: {
      script: hexToBytes4(t.pool.scriptHex),
      stateStart: t.pool.stateStart,
      canonicalInventoryRequired: !!Number(p.canonicalLpInventory),
      zeroRemoveAllowed: !!Number(p.zeroRemoveAllowed),
      // HLK-L07; absent ⇒ legacy throw-on-zero
      recipientBound: !!Number(p.poolRecipientBound)
      // HLK-L12; absent ⇒ legacy pool ABI (4/3/6/6 args)
    },
    curve: {
      script: hexToBytes4(t.curve.scriptHex),
      stateStart: t.curve.stateStart,
      recipientBound: !!Number(p.tradeRecipientBound),
      // HLK-L04; absent ⇒ legacy 4-arg buy/sell
      params: {
        creatorFeeOwner: hexToBytes4(p.creatorFeeOwner),
        platformFeeOwner: hexToBytes4(p.platformFeeOwner),
        vKas: BigInt(p.vKas),
        graduationKas: BigInt(p.graduationKas),
        creatorFeeBps: BigInt(p.creatorFeeBps),
        platformFeeBps: BigInt(p.platformFeeBps),
        graduationFeeBps: BigInt(p.graduationFeeBps),
        // Dual-ABI: hydrate the dev-fund leg from the COMPILER'S echo (not the raw record) so the
        // discriminator always reflects the pinned schema actually compiled — old-pinned tokens stay on
        // the two-fee output shape.
        ...p.devFundOwner != null ? { devFundOwner: hexToBytes4(String(p.devFundOwner)), devFundBps: BigInt(p.devFundBps) } : {}
      }
    }
  };
}
async function fetchCpTemplates(o) {
  const f = o.fetchImpl ?? globalThis.fetch;
  if (typeof f !== "function") throw new Error("no fetch available \u2014 pass opts.fetchImpl");
  const url = `${o.baseUrl.replace(/\/+$/, "")}/api/native/cp-template`;
  const body = { ...o.curveParams, tokenCovid: o.tokenCovid, ...o.templateVersion ? { templateVersion: o.templateVersion } : {} };
  const res = await f(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...o.signal ? { signal: o.signal } : {}
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`cp-template ${res.status}: ${text.slice(0, 300)}`);
  let parsed2;
  try {
    parsed2 = JSON.parse(text);
  } catch {
    throw new Error(`cp-template returned non-JSON (${text.slice(0, 120)})`);
  }
  return shapeCpTemplates(parsed2);
}

// src/verify/index.ts
var verify_exports = {};
__export(verify_exports, {
  KRON_TOKENLIST_PUBLIC_KEY: () => KRON_TOKENLIST_PUBLIC_KEY,
  canonicalTokenListMsg: () => canonicalTokenListMsg,
  canonicalTokenListMsgV2: () => canonicalTokenListMsgV2,
  kaspaRestFetchTx: () => kaspaRestFetchTx,
  verifyTokenListEntry: () => verifyTokenListEntry,
  verifyTokenListSignature: () => verifyTokenListSignature
});

// src/verify/tokenList.ts
var lc = (s) => String(s ?? "").toLowerCase();
async function verifyTokenListEntry(entry, fetchTx) {
  const covid = lc(entry?.covenantId);
  const txid = entry?.extensions?.genesisTxid ?? null;
  if (!covid) return { ok: false, covenantIdPresent: false, reason: "entry has no covenantId" };
  if (!txid) return { ok: false, covenantIdPresent: false, reason: "entry has no genesisTxid to verify against" };
  let tx;
  try {
    tx = await fetchTx(txid);
  } catch (e) {
    return { ok: false, covenantIdPresent: false, reason: `fetchTx failed for ${txid}: ${e?.message ?? e}` };
  }
  const outs = Array.isArray(tx?.outputs) ? tx.outputs : [];
  const present = outs.some((o) => lc(o?.covenant_id ?? o?.covenantId) === covid);
  return present ? { ok: true, covenantIdPresent: true } : { ok: false, covenantIdPresent: false, reason: `covenantId ${entry.covenantId} not found on any output of genesis tx ${txid}` };
}
function kaspaRestFetchTx(baseUrl) {
  const base = baseUrl.replace(/\/+$/, "");
  return async (txid) => {
    const res = await fetch(`${base}/transactions/${encodeURIComponent(txid)}?outputs=true`);
    if (!res.ok) throw new Error(`kaspa REST tx ${txid} -> HTTP ${res.status}`);
    return await res.json();
  };
}
var KRON_TOKENLIST_PUBLIC_KEY = "f0ff44a11b3f315703b1dced26a2197b4c9869834c791a1e9131df2f6652a3be";
var canonicalTokenListMsg = (doc) => JSON.stringify({
  v: "KRON-TOKENLIST-1",
  network: lc(doc.network),
  variant: { all: !!doc.variant?.all, tier: doc.variant?.tier ?? null },
  version: { major: Number(doc.version?.major ?? 0), minor: Number(doc.version?.minor ?? 0), patch: Number(doc.version?.patch ?? 0) },
  tokens: doc.tokens ?? []
});
var canonicalTokenListMsgV2 = (doc) => JSON.stringify({
  v: "KRON-TOKENLIST-2",
  network: lc(doc.network),
  variant: { all: !!doc.variant?.all, tier: doc.variant?.tier ?? null },
  version: { major: Number(doc.version?.major ?? 0), minor: Number(doc.version?.minor ?? 0), patch: Number(doc.version?.patch ?? 0) },
  seq: Number(doc.seq ?? 0),
  signedAt: Number(doc.signedAt ?? 0),
  ttlSeconds: Number(doc.ttlSeconds ?? 0),
  tokens: doc.tokens ?? []
});
var xOnly = (key) => {
  let h = lc(key).replace(/^0x/, "");
  if (h.length === 66 && (h.startsWith("02") || h.startsWith("03"))) h = h.slice(2);
  else if (h.length === 130 && h.startsWith("04")) h = h.slice(2, 66);
  return h;
};
function verifyTokenListSignature(kaspa, list, opts = {}) {
  if (!list?.signature) return { ok: false, signed: false, reason: "list is unsigned (older backend or signing key not configured)" };
  const builtin = !opts.trustResponseKey && lc(list.network) === "mainnet" ? KRON_TOKENLIST_PUBLIC_KEY : "";
  const pinned = xOnly(opts.pinnedPublicKey) || builtin;
  const pinSource = opts.pinnedPublicKey ? "pinned" : "builtin";
  const fromResponse = xOnly(list.publicKey);
  let keySource;
  let publicKey;
  if (pinned) {
    if (fromResponse && fromResponse !== pinned) {
      return { ok: false, signed: true, keySource: pinSource, reason: `signer mismatch: response publicKey ${fromResponse} != ${pinSource} ${pinned}` };
    }
    keySource = pinSource;
    publicKey = pinned;
  } else if (fromResponse) {
    keySource = "response";
    publicKey = fromResponse;
  } else {
    return { ok: false, signed: true, reason: "signed list carries no publicKey and no pinnedPublicKey was provided" };
  }
  if (!list.variant) return { ok: false, signed: true, keySource, reason: "signed list has no variant field (cannot rule out cross-variant replay)" };
  const expected = { all: false, tier: null, ...opts.expectedVariant };
  const got = { all: !!list.variant.all, tier: list.variant.tier ?? null };
  if (got.all !== expected.all || got.tier !== expected.tier) {
    return { ok: false, signed: true, keySource, reason: `variant mismatch: document is signed for ${JSON.stringify(got)} but ${JSON.stringify(expected)} was expected (possible replay)` };
  }
  let valid = false;
  try {
    valid = kaspa.verifyMessage({ message: canonicalTokenListMsg(list), signature: String(list.signature), publicKey }) === true;
  } catch (e) {
    return { ok: false, signed: true, keySource, reason: `verifyMessage failed: ${e?.message ?? e}` };
  }
  if (!valid) return { ok: false, signed: true, keySource, reason: "signature verification failed (document was modified, or signed by a different key)" };
  if (!list.signatureV2) {
    return opts.requireFresh ? { ok: false, signed: true, keySource, reason: "requireFresh: document has no signatureV2 (older backend, or the freshness signature was stripped)" } : { ok: true, signed: true, keySource };
  }
  let validV2 = false;
  try {
    validV2 = kaspa.verifyMessage({ message: canonicalTokenListMsgV2(list), signature: String(list.signatureV2), publicKey }) === true;
  } catch (e) {
    return { ok: false, signed: true, keySource, reason: `verifyMessage (v2) failed: ${e?.message ?? e}` };
  }
  if (!validV2) return { ok: false, signed: true, keySource, reason: "signatureV2 verification failed (seq/signedAt/ttlSeconds were modified)" };
  const seq = Number(list.seq ?? 0);
  const expiresAtMs = (Number(list.signedAt ?? 0) + Number(list.ttlSeconds ?? 0)) * 1e3;
  const fresh = (opts.now ?? Date.now()) <= expiresAtMs;
  if (opts.minSeq != null && seq < opts.minSeq) {
    return { ok: false, signed: true, keySource, fresh, seq, reason: `rollback: document seq ${seq} is older than minSeq ${opts.minSeq}` };
  }
  if (opts.requireFresh && !fresh) {
    return { ok: false, signed: true, keySource, fresh, seq, reason: `requireFresh: document expired at ${new Date(expiresAtMs).toISOString()}` };
  }
  return { ok: true, signed: true, keySource, fresh, seq };
}
export {
  client_exports as client,
  covenantSelect_exports as covenantSelect,
  covenantTxKcc20V1_exports as covenantV1,
  cpCurve_exports as curve,
  curveCpTx_exports as curveCp,
  curveKcc20Tx_exports as curveKcc20,
  dispatchTag_exports as dispatchTag,
  genesis_exports as genesis,
  kcc20Tx_exports as kcc20,
  kcc20V1Tx_exports as kcc20V1,
  l1Fee_exports as l1Fee,
  orderKcc20Tx_exports as orderKcc20,
  partnerTag_exports as partnerTag,
  poolCpTx_exports as poolCp,
  poolCpV3Tx_exports as poolCpV3,
  poolKcc20Tx_exports as poolKcc20,
  sigscript_exports as sigscript,
  spend_exports as spend,
  spendV1_exports as spendV1,
  templatesV1_exports as templatesV1,
  transactionIntent_exports as transactionIntent,
  transferKcc20Tx_exports as transferKcc20,
  verify_exports as verify,
  vestingTx_exports as vesting,
  wallet_exports as wallet,
  walletMatrix_exports as walletMatrix
};