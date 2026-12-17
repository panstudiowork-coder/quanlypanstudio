import { requireStaff, can } from "@/lib/auth";
import { NAV } from "@/lib/nav";
import { Sidebar, MobileNav } from "@/components/sidebar";
import { signOut } from "@/app/login/actions";

export default async function ManageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();

  // Lọc menu theo quyền ngay trên server: nhân viên không có quyền thì
  // href cũng không gửi xuống trình duyệt.
  const allowed = NAV.flatMap((g) => g.items)
    .filter((item) => item.permission === null || can(staff, item.permission))
    .map((item) => item.href);

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar allowed={allowed} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-5">
          <div className="flex items-center gap-3 min-w-0">
            <MobileNav allowed={allowed} />
            <p className="truncate text-sm font-semibold text-ink">
              {staff.branchName ?? "Studio"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-medium text-ink">{staff.fullName}</p>
              <p className="text-xs text-ink-muted">
                {staff.isOwner ? "Chủ studio" : (staff.roleName ?? "Nhân viên")}
              </p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-border px-3 py-1.5 text-sm text-ink-soft transition hover:bg-bg hover:text-ink"
              >
                Đăng xuất
              </button>
            </form>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto p-5">{children}</main>
      </div>
    </div>
  );
}
