"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/nav";

/**
 * `allowed` là danh sách href mà người đang đăng nhập được thấy.
 * Chỉ truyền chuỗi từ server sang: object icon của lucide là component,
 * không serialize được qua ranh giới Server → Client.
 */
export function Sidebar({ allowed }: { allowed: string[] }) {
  const pathname = usePathname();
  const allowedSet = new Set(allowed);

  return (
    <nav
      aria-label="Điều hướng chính"
      className="flex w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r border-border bg-surface px-3 py-5"
    >
      {NAV.map((group, i) => {
        const items = group.items.filter((it) => allowedSet.has(it.href));
        if (items.length === 0) return null;

        return (
          <div key={group.title ?? `g${i}`}>
            {group.title && (
              <h2 className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.title}
              </h2>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition " +
                        (active
                          ? "bg-brand-soft font-semibold text-brand"
                          : "text-ink-soft hover:bg-bg hover:text-ink")
                      }
                    >
                      <Icon
                        aria-hidden
                        size={17}
                        strokeWidth={active ? 2.2 : 1.8}
                      />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
