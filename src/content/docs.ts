/**
 * All documentation copy lives here. Edit text freely.
 * Inline: wrap terms in `backticks` to render them in mono.
 */

export type Block =
  | { type: "p"; text: string }
  | { type: "h3"; text: string }
  | { type: "list"; items: string[] }
  | { type: "steps"; items: { title: string; text: string }[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "defs"; items: { term: string; text: string }[] }
  | { type: "callout"; kind: "Note" | "Example"; text: string }
  | { type: "contracts"; items: { name: string; address: string; text: string }[] };

export interface DocSection {
  id: string;
  title: string;
  blocks: Block[];
}

export interface DocPage {
  slug: string;
  group: string;
  title: string;
  summary: string;
  sections: DocSection[];
}

export const DOC_PAGES: DocPage[] = [
  {
    slug: "overview",
    group: "Getting started",
    title: "Overview",
    summary: "What Memes Pool is, who it is for, and the idea behind it.",
    sections: [
      {
        id: "what-it-is",
        title: "What Memes Pool is",
        blocks: [
          {
            type: "p",
            text: "Memes Pool lets anyone open a trading-fee pool for migrated Montra tokens on the Elysium chain. The person who opens a pool chooses its fee tier, anywhere from 0.3% to 3%. Liquidity providers deposit into these pools and earn the trading fees, so holders can earn from a token position instead of letting it sit idle.",
          },
        ],
      },
      {
        id: "who-its-for",
        title: "Who it is for",
        blocks: [
          {
            type: "defs",
            items: [
              { term: "Holders", text: "People who hold Montra tokens and want those tokens to earn while they hold them." },
              { term: "Traders", text: "People who swap Montra tokens against HYPE, KNTQ, or MONTRA through a pool." },
              { term: "Pool creators", text: "Anyone who wants to open a pool for a Montra token and set the fee tier it charges." },
            ],
          },
        ],
      },
      {
        id: "core-idea",
        title: "The core idea",
        blocks: [
          {
            type: "steps",
            items: [
              { title: "Open a pool", text: "Pick a migrated Montra token and open a pool for it, paired with HYPE, KNTQ, or MONTRA. The pool opener chooses the pair." },
              { title: "Set the fee", text: "Choose a fee tier between 0.3% and 3%. It is fixed for the life of the pool." },
              { title: "Earn from trades", text: "Every swap pays the fee into the pool, and liquidity providers share it." },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "key-concepts",
    group: "Getting started",
    title: "Key concepts",
    summary: "Short definitions of the terms used across these docs.",
    sections: [
      {
        id: "definitions",
        title: "Definitions",
        blocks: [
          {
            type: "defs",
            items: [
              { term: "Migration", text: "A Montra token migrates when it completes its launch curve and moves to open trading. Only migrated tokens can get a pool." },
              { term: "Pool", text: "A market for one Montra token and one pair asset, with a single fee tier. Traders swap against it and liquidity providers fund it." },
              { term: "Fee tier", text: "The percentage taken from each trade in a pool, between 0.3% and 3%. The pool creator sets it when the pool is opened." },
              { term: "Liquidity provider (LP)", text: "Anyone who deposits tokens into a pool. LPs earn the trading fees." },
              { term: "Position", text: "Your share of a pool, issued when you deposit. It records how much of the pool is yours and the fees you have earned." },
              { term: "Trading fee", text: "The fee paid on each swap. It stays in the pool and is divided among LPs by share." },
              { term: "Pair asset", text: "The token a Montra token is paired with in a pool. On Memes Pool the pair asset is HYPE, KNTQ, or MONTRA, chosen by the pool opener." },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "opening-a-pool",
    group: "Pools",
    title: "Opening a pool",
    summary: "Who can open a pool, what you choose, and how the flow works.",
    sections: [
      {
        id: "eligibility",
        title: "Eligibility",
        blocks: [
          { type: "p", text: "The token must have migrated on Montra. A token migrates when it completes its launch curve and moves to open trading. Tokens still on their launch curve cannot get a pool yet." },
        ],
      },
      {
        id: "who-can-open",
        title: "Who can open a pool",
        blocks: [
          { type: "p", text: "Anyone. There is no approval step and no allowlist. If a token has migrated on Montra, you can open a pool for it." },
        ],
      },
      {
        id: "what-you-choose",
        title: "What you choose",
        blocks: [
          {
            type: "table",
            head: ["Setting", "Value"],
            rows: [
              ["Montra token", "Any Montra token that has migrated"],
              ["Pair asset", "HYPE, KNTQ, or MONTRA"],
              ["Fee tier", "0.3% to 3%"],
              ["Initial liquidity", "An amount of the token and the pair asset that you deposit"],
            ],
          },
        ],
      },
      {
        id: "the-flow",
        title: "The flow",
        blocks: [
          {
            type: "steps",
            items: [
              { title: "Pick a migrated Montra token", text: "Choose the migrated Montra token the pool is for." },
              { title: "Choose the pair", text: "Pick the pair asset: HYPE, KNTQ, or MONTRA." },
              { title: "Choose the fee tier", text: "Pick a tier from 0.3% to 3%. See Fee tiers for how to decide." },
              { title: "Add initial liquidity", text: "Deposit the token and the pair asset. This sets the starting price of the pool and makes you its first liquidity provider." },
              { title: "Confirm", text: "Review the pool and confirm in your wallet. Gas is paid in HYPE." },
            ],
          },
        ],
      },
      {
        id: "several-pools",
        title: "Several pools per token",
        blocks: [
          { type: "p", text: "One token can have several pools at different fee tiers and with different pair assets. Each pool is separate, with its own liquidity, its own price, its own fees and its own providers." },
          { type: "callout", kind: "Note", text: "The fee tier cannot be changed after a pool is opened. To offer a different tier, open a new pool." },
        ],
      },
    ],
  },
  {
    slug: "fee-tiers",
    group: "Pools",
    title: "Fee tiers",
    summary: "The 0.3% to 3% range and how to choose a tier.",
    sections: [
      {
        id: "range",
        title: "The range",
        blocks: [
          { type: "p", text: "A pool's fee tier is any value from 0.3% to 3%, chosen by whoever opens the pool. The fee is taken from every trade and paid to the pool's liquidity providers." },
        ],
      },
      {
        id: "choosing",
        title: "Choosing a tier",
        blocks: [
          { type: "p", text: "The tier is a trade-off between how much volume a pool attracts and how much it earns on each trade." },
          {
            type: "list",
            items: [
              "A lower fee attracts more trading volume. It suits active, liquid tokens where many small trades add up.",
              "A higher fee earns more on each trade. It suits newer or more volatile tokens, where fewer trades are expected and each one carries more price movement.",
            ],
          },
        ],
      },
      {
        id: "reference-points",
        title: "Reference points",
        blocks: [
          {
            type: "table",
            head: ["Fee tier", "Typical use"],
            rows: [
              ["0.3%", "Active, liquid tokens with steady trading"],
              ["0.5%", "Established tokens with regular volume"],
              ["1%", "A balanced default for most tokens"],
              ["2%", "Newer tokens with thinner trading"],
              ["3%", "Highly volatile or very new tokens"],
            ],
          },
          { type: "callout", kind: "Note", text: "These are guides, not rules. Any value in the range is allowed, and no tier guarantees a return. Earnings depend on how much the pool is traded." },
        ],
      },
    ],
  },
  {
    slug: "trading",
    group: "Pools",
    title: "Trading through pools",
    summary: "How swaps work and where the fee goes.",
    sections: [
      {
        id: "swapping",
        title: "Swapping against a pool",
        blocks: [
          { type: "p", text: "Traders swap a Montra token for the pool's pair asset (HYPE, KNTQ, or MONTRA), or the pair asset for the token, directly against a pool. The price comes from the ratio of the two assets held in the pool, and moves as trades change that ratio." },
        ],
      },
      {
        id: "where-the-fee-goes",
        title: "Where the fee goes",
        blocks: [
          { type: "p", text: "The pool's fee tier is taken from each trade. The fee is not sent anywhere else: it stays in the pool and belongs to the liquidity providers, divided by their share." },
          { type: "p", text: "A token with several pools has several prices to choose from, one per pool. Each pool trades independently at its own fee tier." },
        ],
      },
    ],
  },
  {
    slug: "providing-liquidity",
    group: "Earning",
    title: "Providing liquidity",
    summary: "Depositing into a pool and receiving a position.",
    sections: [
      {
        id: "adding",
        title: "Adding liquidity",
        blocks: [
          { type: "p", text: "You can add liquidity to any existing pool, including pools you opened yourself. Deposit the Montra token and the pair asset in the pool's current ratio." },
          {
            type: "steps",
            items: [
              { title: "Choose a pool", text: "Pick the token and the fee tier you want to supply." },
              { title: "Enter an amount", text: "Enter how much of either asset to deposit. The other amount is calculated from the pool's ratio." },
              { title: "Confirm", text: "Approve the deposit in your wallet. You receive a position." },
            ],
          },
        ],
      },
      {
        id: "your-position",
        title: "Your position",
        blocks: [
          { type: "p", text: "A position represents your share of the pool. As the pool grows or shrinks through other deposits and withdrawals, your share is the proportion of the total that you own. Fees accrue to that share from the moment you deposit." },
        ],
      },
    ],
  },
  {
    slug: "earning-fees",
    group: "Earning",
    title: "Earning fees",
    summary: "How trading fees accrue to liquidity providers.",
    sections: [
      {
        id: "pro-rata",
        title: "Pro rata by share",
        blocks: [
          { type: "p", text: "Fees accrue to liquidity providers in proportion to their share of the pool. If you own 20% of a pool, you earn 20% of the fees it collects while you hold that share." },
          { type: "callout", kind: "Note", text: "Tokens deposited into a pool do not earn launchpad holder rewards. While the token side of your position sits in a pool, it earns trading fees from the pool only." },
        ],
      },
      {
        id: "what-drives-earnings",
        title: "What drives earnings",
        blocks: [
          {
            type: "list",
            items: [
              "Volume: more trading means more fees. Earnings grow as the pool is traded more.",
              "Fee tier: a higher tier takes more from each trade, though it may draw less volume.",
              "Your share: the larger your portion of the pool, the larger your portion of the fees.",
            ],
          },
        ],
      },
      {
        id: "worked-example",
        title: "A worked example",
        blocks: [
          {
            type: "callout",
            kind: "Example",
            text: "Illustration only, not a forecast. A pool has a 1% fee tier and sees 1,000 HYPE of trading volume. It generates 1,000 x 1% = 10 HYPE in fees. If you own 20% of the pool, you earn 20% x 10 HYPE = 2 HYPE.",
          },
        ],
      },
    ],
  },
  {
    slug: "withdrawing",
    group: "Earning",
    title: "Withdrawing",
    summary: "Removing part or all of a position.",
    sections: [
      {
        id: "any-time",
        title: "Withdraw at any time",
        blocks: [
          { type: "p", text: "There is no lockup. You can remove part or all of a position whenever you choose." },
          {
            type: "steps",
            items: [
              { title: "Open your position", text: "Select the position you want to reduce." },
              { title: "Choose an amount", text: "Remove part of it or all of it." },
              { title: "Confirm", text: "Approve in your wallet. You receive both tokens plus the fees accrued on the portion you removed." },
            ],
          },
        ],
      },
      {
        id: "what-you-receive",
        title: "What you receive",
        blocks: [
          { type: "p", text: "You receive the Montra token and the pair asset in the pool's current ratio, together with your accrued fees. The ratio may differ from the one you deposited at. See Things to know." },
        ],
      },
    ],
  },
  {
    slug: "things-to-know",
    group: "Earning",
    title: "Things to know",
    summary: "Three facts worth understanding before you deposit.",
    sections: [
      {
        id: "price-moves",
        title: "When prices move",
        blocks: [
          { type: "p", text: "As the price of the token moves, trades change the ratio of the two assets in the pool, and so the mix in your position changes too. When you withdraw, the value can differ from simply holding both tokens. This is called impermanent loss. Trading fees accrue to your position and offset it over time." },
        ],
      },
      {
        id: "gas",
        title: "Gas is paid in HYPE",
        blocks: [
          { type: "p", text: "Every transaction on Elysium, such as opening a pool, depositing or withdrawing, costs gas paid in HYPE. Keep a small amount of HYPE in your wallet for this." },
        ],
      },
      {
        id: "non-custodial",
        title: "Non-custodial",
        blocks: [
          { type: "p", text: "Memes Pool never holds your assets. Positions stay in the pool contracts, and only your wallet can withdraw them." },
        ],
      },
    ],
  },
  {
    slug: "montra-tokens",
    group: "Reference",
    title: "Montra tokens",
    summary: "The tokens Memes Pool supports.",
    sections: [
      {
        id: "supported",
        title: "Supported tokens",
        blocks: [
          { type: "p", text: "Memes Pool works with tokens launched on Montra, the token launchpad on Elysium. Only tokens that have migrated can get a pool." },
          { type: "p", text: "A token migrates when it completes its launch curve and moves to open trading. Migrated tokens have open, continuous trading, which is what fee pools earn from. Tokens launched elsewhere are not supported. A migrated Montra token can be paired with HYPE, KNTQ, or MONTRA on Memes Pool at any fee tier." },
        ],
      },
    ],
  },
  {
    slug: "elysium",
    group: "Reference",
    title: "Elysium",
    summary: "The chain Memes Pool runs on.",
    sections: [
      {
        id: "the-chain",
        title: "The chain",
        blocks: [
          { type: "p", text: "Pools live on Elysium (chain ID 99901), an L2 for the Hyperliquid ecosystem. Montra tokens, pools and positions all exist on this chain." },
        ],
      },
      {
        id: "getting-set-up",
        title: "Getting set up",
        blocks: [
          {
            type: "steps",
            items: [
              { title: "Add the network", text: "Add Elysium to your wallet from the wallet's network settings." },
              { title: "Get HYPE", text: "HYPE pays for gas, so you need it to transact. You also need the pair asset of any pool you provide liquidity to: HYPE, KNTQ, or MONTRA." },
              { title: "Switch to Elysium", text: "Select the network in your wallet before you interact with a pool." },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "contracts",
    group: "Reference",
    title: "Contracts",
    summary: "The contracts behind Memes Pool.",
    sections: [
      {
        id: "addresses",
        title: "Addresses",
        blocks: [
          { type: "p", text: "Pools are standard Uniswap v4 pools on Elysium (chain ID 99901). Memes Pool adds one hook that checks a pool when it is created and keeps a registry of opened pools. After that, swaps, deposits, fee collection and withdrawals go straight through Uniswap v4." },
          {
            type: "contracts",
            items: [
              { name: "FeeTierHook", address: "0x24DB6c3058E518Df626d07A79d7707Cbd804e000", text: "Checks every new pool: an eligible token, a pair of HYPE, KNTQ or MONTRA, and a fee from 0.3% to 3% in 0.1% steps. Holds no funds." },
              { name: "LaunchStageVerifier", address: "0xaB249c3bf80027139f5318350E9bC6d33f12D7f3", text: "Reads the launchpad on chain to confirm that a token has graduated." },
              { name: "PositionManager", address: "0x1d1C51b9d07fD27d36412A2b66CC23D19Eb3E518", text: "The Uniswap v4 contract that holds positions as NFTs in your wallet." },
            ],
          },
        ],
      },
      {
        id: "pricing",
        title: "Starting price",
        blocks: [
          { type: "p", text: "A new pool starts at the token's market price, read on chain from its launch pool. Prices in KNTQ come from on-chain HYPE/KNTQ pools. If a pool for the same token, pair and fee already exists at a price far from the market, the app does not let you add to it." },
        ],
      },
      {
        id: "risk",
        title: "Risk",
        blocks: [
          { type: "callout", kind: "Note", text: "Contracts have an internal security review, published on GitHub. No third-party audit yet. Use at your own risk." },
          { type: "p", text: "Review and report: https://github.com/MemesPool/audits" },
        ],
      },
    ],
  },
  {
    slug: "faq",
    group: "Reference",
    title: "FAQ",
    summary: "Short answers to common questions.",
    sections: [
      {
        id: "questions",
        title: "Questions",
        blocks: [
          {
            type: "defs",
            items: [
              { term: "Can anyone open a pool?", text: "Yes. Any wallet can open a pool for any Montra token that has migrated." },
              { term: "Can I change the fee after opening?", text: "No. The fee tier is fixed when the pool opens. To use a different tier, open a new pool." },
              { term: "Can I withdraw at any time?", text: "Yes. You can remove part or all of your position whenever you like." },
              { term: "Where do fees come from?", text: "From trades. Each swap pays the pool's fee tier, and the fee stays in the pool for liquidity providers." },
              { term: "Do I need both tokens?", text: "You deposit the Montra token and the pool's pair asset together. If you hold only one, you need to acquire the other first." },
              { term: "Is there a lockup?", text: "No. Positions are not locked." },
              { term: "What chain does it run on?", text: "Elysium, an L2 for the Hyperliquid ecosystem. Gas is paid in HYPE." },
              { term: "Which assets can a token be paired with?", text: "HYPE, KNTQ, or MONTRA. The person who opens the pool picks the pair, and the same token can have pools with different pairs and fee tiers." },
              { term: "Which tokens are supported?", text: "Tokens launched on Montra that have migrated." },
              { term: "Which tokens can get a pool?", text: "Any Montra token that has migrated. Tokens still on their launch curve become eligible as soon as they migrate." },
            ],
          },
        ],
      },
    ],
  },
];

export const DOC_GROUPS: string[] = Array.from(new Set(DOC_PAGES.map((p) => p.group)));

export function getPage(slug: string): DocPage | undefined {
  return DOC_PAGES.find((p) => p.slug === slug);
}
