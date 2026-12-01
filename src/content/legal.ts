import type { DocSection } from "./docs";

export interface LegalPage {
  slug: "terms" | "privacy";
  title: string;
  summary: string;
  updated: string;
  sections: DocSection[];
}

const UPDATED = "December 1, 2026";

export const LEGAL_PAGES: LegalPage[] = [
  {
    slug: "terms",
    title: "Terms of Use",
    summary: "The rules for using the Memes Pool interface. Please read them before you connect a wallet.",
    updated: UPDATED,
    sections: [
      {
        id: "interface-only",
        title: "An interface, nothing more",
        blocks: [
          { type: "p", text: "Memes Pool is a web interface for opening and browsing trading-fee pools for migrated Montra tokens. By using it you agree to these terms. If you do not agree, do not use it." },
          { type: "p", text: "Pools are run by smart contracts. We do not operate them, we do not hold your funds, and we cannot move, freeze, or recover your assets." },
        ],
      },
      {
        id: "no-custody",
        title: "No custody",
        blocks: [
          { type: "p", text: "Memes Pool is non-custodial. Your tokens stay in your wallet until you sign a transaction. Anything you sign is between you and the smart contract. We cannot reverse a transaction once it is confirmed." },
        ],
      },
      {
        id: "risks",
        title: "Risks",
        blocks: [
          { type: "p", text: "Using pools carries real risk, including the loss of everything you deposit. Please understand these before you act." },
          {
            type: "list",
            items: [
              "Smart contract risk. Contracts can contain bugs or be exploited, even when they have been reviewed.",
              "Impermanent loss. When the relative price of the two assets in a pool changes, your position can be worth less than holding the assets outright.",
              "Fee earnings are not guaranteed. Liquidity providers earn a share of trading fees only when trades happen. A pool may earn little or nothing.",
              "Token risk. Meme tokens can be extremely volatile, illiquid, or fall to zero.",
              "Network risk. Transactions can fail, be delayed, or cost more than expected.",
            ],
          },
        ],
      },
      {
        id: "your-responsibility",
        title: "Your responsibility",
        blocks: [
          { type: "p", text: "You are responsible for your own wallet, keys, and devices. Never share your seed phrase. Check every transaction before you sign it." },
          { type: "p", text: "You are also responsible for following the laws that apply to you, including any rules on trading, taxes, and use of digital assets where you live. Do not use Memes Pool where it is not permitted." },
        ],
      },
      {
        id: "no-advice",
        title: "No advice, no endorsement",
        blocks: [
          { type: "p", text: "Nothing on Memes Pool is investment, financial, legal, or tax advice. Figures shown are informational and may be delayed or incomplete. Do your own research." },
          { type: "p", text: "Tokens listed in the interface are created by third parties. Showing a token does not mean we endorse it, vouch for it, or have checked it." },
        ],
      },
      {
        id: "as-is",
        title: "As is, and subject to change",
        blocks: [
          { type: "p", text: "Memes Pool is provided as is and as available, without warranties of any kind. To the extent the law allows, we are not liable for any loss or damage that comes from using it or from being unable to use it." },
          { type: "p", text: "We may change, pause, or remove features, and we may update these terms at any time. The date at the top of this page shows the latest version. Continued use means you accept the current terms." },
        ],
      },
      {
        id: "contact",
        title: "Contact",
        blocks: [{ type: "p", text: "Questions about these terms can be sent to us on X at @memespoolHQ." }],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What Memes Pool collects, what it does not, and what is public by nature.",
    updated: UPDATED,
    sections: [
      {
        id: "short-version",
        title: "The short version",
        blocks: [
          { type: "p", text: "Memes Pool has no accounts and does not ask for your name, email, or any personal details. We do not sell your data." },
        ],
      },
      {
        id: "what-we-collect",
        title: "What we collect",
        blocks: [
          { type: "p", text: "We do not collect personal data through the interface. Connecting a wallet shares your public address with the page so it can show your positions. That address is not stored by us on a server." },
          { type: "p", text: "Settings that make the interface work, such as a remembered choice on your device, stay in your own browser." },
        ],
      },
      {
        id: "public-on-chain",
        title: "Public on-chain data",
        blocks: [
          { type: "p", text: "Wallet addresses and transactions are public on the blockchain. Anyone can see them, with or without Memes Pool. We cannot remove or hide on-chain data." },
        ],
      },
      {
        id: "hosting-logs",
        title: "Hosting and logs",
        blocks: [
          { type: "p", text: "Our hosting provider may log standard request data when you load the site, such as IP address, browser type, and the time of the request. This is used to keep the site running and secure." },
        ],
      },
      {
        id: "third-parties",
        title: "Third parties",
        blocks: [
          { type: "p", text: "Your wallet and the blockchain network have their own privacy practices. Links to other sites, including X, are covered by those sites and not by this policy." },
          { type: "p", text: "We do not sell or rent your data, and we do not share it for advertising." },
        ],
      },
      {
        id: "changes-contact",
        title: "Changes and contact",
        blocks: [
          { type: "p", text: "We may update this policy. The date at the top of this page shows the latest version. For questions, reach us on X at @memespoolHQ." },
        ],
      },
    ],
  },
];

export function getLegal(slug: string): LegalPage | undefined {
  return LEGAL_PAGES.find((p) => p.slug === slug);
}
