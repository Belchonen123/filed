"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CreditCard,
  FileText,
  FolderOpen,
  HelpCircle,
  Menu,
  MoreHorizontal,
  PlusCircle,
  ShieldCheck,
  Settings,
  X,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const PRIMARY_ITEMS = [
  { href: "/app", label: "Cases", icon: FolderOpen },
  { href: "/app/documents", label: "Documents", icon: FileText },
  { href: "/app/billing", label: "Billing", icon: CreditCard },
];

const SECONDARY_ITEMS = [
  { href: "/app/help", label: "Help", icon: HelpCircle },
  { href: "/app/settings", label: "Settings", icon: Settings },
  { href: "/app/account", label: "Security", icon: ShieldCheck },
];

const MOBILE_ITEMS = [
  { href: "/app/cases/new", label: "New case", icon: PlusCircle },
  ...PRIMARY_ITEMS,
  ...SECONDARY_ITEMS,
];

export function AppNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      <nav className="hidden items-center gap-1 text-sm lg:flex">
        {PRIMARY_ITEMS.map((item) => (
          <NavItem key={item.href} item={item} pathname={pathname} />
        ))}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((value) => !value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground transition hover:bg-accent/60 hover:text-foreground",
              SECONDARY_ITEMS.some((item) => isActivePath(item.href, pathname)) &&
                "bg-accent font-medium text-accent-foreground",
            )}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
          >
            <MoreHorizontal className="h-4 w-4" />
            More
          </button>
          {moreOpen && (
            <div
              role="menu"
              className="absolute left-0 top-full z-20 mt-2 w-48 rounded-lg border bg-background p-1 text-sm shadow-lg"
            >
              {SECONDARY_ITEMS.map((item) => (
                <NavItem
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  menu
                  onClick={() => setMoreOpen(false)}
                />
              ))}
            </div>
          )}
        </div>
      </nav>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-card lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-4 w-4" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-foreground/25"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[86vw] border-l bg-background p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Navigation</div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-accent"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-4 grid gap-1">
              <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Workspace
              </div>
              {MOBILE_ITEMS.slice(0, 4).map((item) => (
                <NavItem
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  mobile
                  onClick={() => setOpen(false)}
                />
              ))}
              <div className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Support and account
              </div>
              {MOBILE_ITEMS.slice(4).map((item) => (
                <NavItem
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  mobile
                  onClick={() => setOpen(false)}
                />
              ))}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}

function NavItem({
  item,
  pathname,
  mobile,
  menu,
  onClick,
}: {
  item: (typeof MOBILE_ITEMS)[number];
  pathname: string;
  mobile?: boolean;
  menu?: boolean;
  onClick?: () => void;
}) {
  const active = isActivePath(item.href, pathname);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-md transition",
        mobile ? "px-3 py-3 text-sm" : menu ? "w-full px-3 py-2" : "px-2.5 py-1.5",
        active
          ? "bg-accent text-accent-foreground font-medium"
          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      {item.label}
    </Link>
  );
}

function isActivePath(href: string, pathname: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}
