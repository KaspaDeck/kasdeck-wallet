# Kasdeck Wallet

A small Kaspa trading wallet for Chrome, made for [Kasdeck](https://kasdeck.com). Sign every trade yourself, or sign once for a trading session and trade without pop-ups until it ends.

**Version 0.4.5. It has not had an outside security review. Only keep an amount in it that you can afford to lose.**

## How it keeps your money safe

- **Your keys stay on your computer.** The recovery phrase is 24 standard BIP39 words made from 256 bits of `crypto.getRandomValues`. The path is `m/44'/111111'/0'/0/0`, so the words also open in other Kaspa wallets.
- **Encrypted at rest.** AES-256-GCM, with a key from your password through scrypt (N = 131072). The unlocked key is only held in the browser's memory storage, which is wiped when the browser closes.
- **It does not trust the website.** Before signing without asking, the wallet reads the transaction itself:
  - a routed trade must be locked to the known Braid router program, with this wallet as the receiver and the refund address;
  - a direct KRON trade must put the KAS back into KRON's own curve or pool program, unchanged except for its stock counters, and the coins must end up with this wallet;
  - a sell must put exactly the coins you chose into the router and return the rest to this wallet. For KaspaRocket, KForge, KasForge and Kasseal coins the website sends the coin's details along, and the wallet only believes them when they give the exact fingerprint in the transaction;
  - network, launchpad and site fees are capped, and nothing may go anywhere else;
  - a signature does not cover what the website says about every coin in a trade, so the wallet looks those coins up on the Kaspa network itself. If the website described one wrongly, the wallet refuses to sign. If the network cannot confirm them, it asks you first;
  - a routed trade must end within 40 minutes, so your money cannot be held up for long.
- **You choose how to trade.** While setting up you pick *Trading sessions* or *Sign every trade*. You can change it later in the settings.
- **A session has hard limits.** It starts only with your password and has a fixed end (15 minutes, 1 hour or 4 hours), a total amount of KAS, a limit for one buy, and a choice whether selling is included. It lives only in the browser's memory. It ends when the time is up, when you press Stop, when the wallet locks and when the browser closes. The website can ask for a session or stop one, but it cannot start one or change its limits.
- **Sells are checked against a second source.** Before a sell goes through without a click, the wallet asks kascov.io for the price of the coin. If the sell guarantees over 30% less once its own costs are taken off, or the price cannot be checked, the wallet asks you first. Very small sells, worth a few KAS, ask for the same reason.
- **You see which coin it is.** The approval window shows the coin's ID from the transaction, and its name as kascov.io knows it, not as the website calls it.
- **Everything else asks first:** messages, unknown contract versions, swaps, and anything over a limit. Sending KAS always needs the password.
- **It talks to these places only:** `api.kaspa.org` for your balance, your payments and the coins in a trade, and Kasdeck for prices, coins and activity. To show those, it sends Kasdeck your public address while the wallet is open on screen. Those prices are only for show and have no say in what gets signed. Coin pictures, the coin's name in the approval window and the price check before a sell in a session come from kascov.io, which can see which coin is asked for. There is no tracking.

## What it cannot protect you from

While a session runs, a hacked Kasdeck page could still make you buy a worthless coin, up to the KAS you gave that session. If selling is included, it could sell your coins without you wanting it, each time at up to 30% below the price at that moment. The KAS from it still comes to your wallet. Outside a session nothing is signed without your click. A virus on your computer can defeat any browser wallet.

## Check it yourself

| File | What it does |
| --- | --- |
| `ext/lib/policy.js` | The rules for what is signed without asking |
| `ext/lib/facts.js` | Checks the website's claims with the Kaspa network |
| `ext/lib/keys.js`, `ext/lib/vault.js` | Recovery phrase, address, encryption |
| `ext/lib/tx.js` | Reads and signs transactions |
| `ext/lib/worth.js` | Total worth and the 24 hour change |
| `ext/background.js` | Holds the key and answers the website |
| `ext/manifest.json` | Permissions |

There is no build step: the files here are the files that run. The only outside code is in `ext/vendor`: `@scure/bip39` 2.5.0, `@scure/bip32` 2.5.0, `@scure/base` 2.5.1, `@noble/curves` 2.5.0 and `@noble/hashes` 2.5.0, all MIT. Only their import paths were changed.

`ext/lib/kron-code.js` lists fingerprints of the KRON program versions in use when this version was made. A newer one is not trusted until it is added.

Tests, with Node 22 or newer and nothing to install:

```
node --test test/*.test.mjs
```

They compare keys, addresses, fees and signatures with the official Kaspa toolkit, and try to trick the wallet with altered trades. The sample trades were built for public addresses and were never signed or sent. `test/e2e.mjs` drives the real extension and needs a local copy of the Kasdeck site. It tests a copy of the wallet that also accepts `localhost:4321`; the published one does not.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/kasdeck-wallet/flhoiommgoplhgdpgmnbblnmieeaakdm). It updates itself.

### Install from this code instead

This copy does not update itself, and it is a separate wallet from the store version: move your wallet with its recovery phrase.

1. Download this repository (Code, Download ZIP) and unpack it.
2. Open `chrome://extensions` and switch on Developer mode.
3. Choose Load unpacked and pick the `ext` folder.

Kasdeck will never ask for your recovery phrase.

## Changes

- **0.4.5** Kasdeck's site fee moved to a new address, and the wallet now knows it. With 0.4.4, a trading session still asked for a click on every trade with a site fee. The wallet itself has no fee.
- **0.4.4** Security fix. A hacked Kasdeck page could write the guaranteed amount of a sell as a number below zero, which the wallet read as a very large one. In a session with selling switched on, such a sell was signed without asking. Numbers below zero are now refused everywhere. The price check before a sell also counts what the sell costs, and the approval window shows the coin.

## Report a problem

Found a security problem? Write to kaspadeck@gmail.com before making it public.

MIT licence.
