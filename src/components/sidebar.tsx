"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { NAV } from "@/lib/nav";

/**
 * `allowed` là danh sách href mà người đang đăng nhập được thấy.
 * Chỉ truyền chuỗi từ server sang: object icon của lucide là component,
 * không serialize được qua ranh giới Server → Client.
 */
function NavList({
  allowed,
  pathname,
  onNavigate,
}: {
  allowed: string[];
  pathname: string;
  onNavigate?: () => void;
}) {
  const allowedSet = new Set(allowed);

  return (
    <>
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
                      onClick={onNavigate}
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
    </>
  );
}

/** Menu cố định bên trái, chỉ hiện từ màn hình lg trở lên. */
export function Sidebar({ allowed }: { allowed: string[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Điều hướng chính"
      className="hidden w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r border-border bg-surface px-3 py-5 lg:flex"
    >
      <NavList allowed={allowed} pathname={pathname} />
    </nav>
  );
}

/**
 * Trên điện thoại menu phải thu lại thành nút, nếu không nó chiếm mất chỗ của
 * nội dung chính. Nút và ngăn kéo nằm chung một component vì chúng dùng chung
 * một state đóng/mở.
 */
export function MobileNav({ allowed }: { allowed: string[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);



  // Mở ngăn kéo thì khoá cuộn nền, tránh cảnh cuộn xuyên qua lớp phủ.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Mở menu"
        aria-expanded={open}
        className="-ms-1 shrink-0 rounded-lg border border-border p-2 text-ink-soft transition hover:bg-bg hover:text-ink lg:hidden"
      >
        <Menu className="size-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/40"
          />
          <nav
            aria-label="Điều hướng chính"
            className="absolute inset-y-0 start-0 flex w-64 max-w-[82vw] flex-col gap-6 overflow-y-auto border-e border-border bg-surface px-3 py-4 shadow-xl"
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng menu"
                className="rounded-lg border border-border p-2 text-ink-soft transition hover:bg-bg hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            <NavList
              allowed={allowed}
              pathname={pathname}
              onNavigate={() => setOpen(false)}
            />
          </nav>
        </div>
      )}
    </>
  );
}
