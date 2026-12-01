import type { ComponentProps } from "react";
import { Link, useLocation } from "react-router-dom";
import { goToApp, goToHow, type AppMode } from "@/lib/appBus";

type NavAnchorProps = Omit<ComponentProps<"a">, "href"> & { href: string };

const APP_LINKS: Record<string, AppMode> = { "/#app": "pools", "/#create": "create" };

/** Internal paths use the router. Links to the app section slide there when already on the landing. */
export function NavAnchor({ href, children, onClick, ...rest }: NavAnchorProps) {
  const { pathname } = useLocation();
  const mode = APP_LINKS[href];
  if (href === "/#how" && pathname === "/") {
    return (
      <a
        href={href}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          e.preventDefault();
          goToHow();
        }}
        {...rest}
      >
        {children}
      </a>
    );
  }
  if (mode && pathname === "/") {
    return (
      <a
        href={href}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          e.preventDefault();
          goToApp(mode);
        }}
        {...rest}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={href} onClick={onClick} {...rest}>
      {children}
    </Link>
  );
}
