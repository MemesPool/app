export interface NavItem {
  label: string;
  num: string;
  href: string;
}

export const NAV: NavItem[] = [
  { label: "Pools", num: "01", href: "/#app" },
  { label: "Create", num: "02", href: "/#create" },
  { label: "Positions", num: "03", href: "/positions" },
  { label: "Docs", num: "04", href: "/docs" },
];
