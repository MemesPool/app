export interface NavItem {
  label: string;
  num: string;
  href: string;
}

export const NAV: NavItem[] = [
  { label: "Pools", num: "01", href: "/#app" },
  { label: "Create", num: "02", href: "/#create" },
  { label: "Docs", num: "03", href: "/docs" },
];
