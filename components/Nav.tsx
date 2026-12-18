"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Chat" },
  { href: "/docs", label: "Docs" },
] as const;

export default function Nav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-surface bg-bg">
      <nav
        aria-label="Main"
        className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-3"
      >
        <Link href="/" className="font-semibold text-text">
          Ask My Docs
        </Link>
        <ul className="flex gap-1">
          {links.map(({ href, label }) => {
            const isActive = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-md px-3 py-1.5 text-sm ${
                    isActive ? "bg-surface font-medium text-accent" : "text-muted hover:text-text"
                  }`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
