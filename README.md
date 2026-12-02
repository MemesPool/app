<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup.svg">
    <img src=".github/assets/lockup-ink.svg" alt="memes pool" width="360">
  </picture>
</p>

<p align="center"><b>Every meme deserves a pool.</b><br>The Memes Pool web app: open trading-fee pools for migrated meme tokens and earn on every trade.</p>

<p align="center">
  <a href="https://memespool.xyz">Website</a> ·
  <a href="https://memespool.xyz/docs">Docs</a> ·
  <a href="https://x.com/memespoolHQ">X</a> ·
  <a href="https://github.com/MemesPool/contracts">Contracts</a>
</p>

<p align="center"><img src=".github/assets/home.png" alt="Memes Pool home" width="860"></p>

## What it does

Anyone can open a trading-fee pool for a migrated meme token, set the fee from 0.3% to 3%, and pair it with HYPE, KNTQ
or MONTRA. Liquidity providers earn the fee on every trade. Pools are standard Uniswap v4 pools.

## Features

- Browse migrated meme tokens and open a pool in a few clicks
- Fee tier picker from 0.3% to 3%, with a live fee example
- Pair with HYPE, KNTQ or MONTRA
- Positions page to add, remove and claim
- Built-in docs: overview, opening a pool, fee tiers, FAQ
- Responsive, from phone to desktop

<p align="center">
  <img src=".github/assets/positions.png" alt="Positions" width="620">
  <img src=".github/assets/mobile.png" alt="Mobile" width="200">
</p>

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, React Router. Fonts: Bricolage Grotesque and DM Mono.

## Run locally

    npm install
    npm run dev -- --host 127.0.0.1

Build and type-check:

    npm run build

The token list is served by the serverless handlers in `api/`. They read their endpoints from the environment, see
`.env.example`:

    TOKENS_API_BASE=...
    IMAGES_API_BASE=...

## Deploy

`npm run deploy:check` scans the source for secret-like files and content, builds with the Vercel CLI, and scans the build output. `npm run deploy` does the same and then uploads only the prebuilt output to production. Both need `VERCEL_SCOPE` (your Vercel team or account slug) and a linked project. `scripts/secret-allow.txt` lists public on-chain identifiers that look like private keys to the scanner.

## Status

The contracts are deployed on Elysium. They have an [internal security review](https://github.com/MemesPool/audits) and no third-party audit yet. Use at your own risk.

## Wallet and contracts

The app connects wallets with wagmi and viem and talks to the deployed FeeTierHook at `0x24DB6c3058E518Df626d07A79d7707Cbd804e000` on Elysium (chain ID 99901). The contracts have an [internal security review](https://github.com/MemesPool/audits) and no third-party audit yet, so use them at your own risk.

## License

[MIT](LICENSE)
