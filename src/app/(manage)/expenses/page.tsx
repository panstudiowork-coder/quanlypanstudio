import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, dateKey } from "@/lib/format";
import { PageHeader, Card, StatTile, EmptyState } from "@/components/ui";
import { ExpenseManager } from "./expense-manager";
import type { ExpenseRow } from "./expense-manager";

function one<T>(v: T | T[] | null): T | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

type Joined = {
  id: number;
  code: string;
  description: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  source_fund: "cash" | "transfer";
  spent_on: string;
  created_by: number | null;
  staff_id: number | null;
  wallet_account_id: number | null;
  expense_groups: { name: string } | { name: string }[] | null;
  expense_categories: { name: string } | { name: string }[] | null;
  wallet_accounts: { name: string } | { name: string }[] | null;
};

export default async function ExpensesPage() {
  const me = await requireStaff();

  if (!can(me, "expenses.view")) {
    return (
      <>
        <PageHeader title="Chi phí" description="Tiền ra của studio" />
        <Card>
          <EmptyState
            title="Bạn không có quyền xem chi phí"
            description="Nhờ chủ studio cấp quyền nếu bạn cần theo dõi khoản chi."
          />
        </Card>
      </>
    );
  }

  const supabase = await createClient();

  const [{ data: raw }, { data: groups }, { data: categories }, { data: funds }, { data: staffList }] =
    await Promise.all([
      supabase
        .from("expenses")
        .select(
          `id, code, description, amount, status, source_fund, spent_on,
           created_by, staff_id, wallet_account_id,
           expense_groups ( name ),
           expense_categories ( name ),
           wallet_accounts ( name )`,
        )
        .order("spent_on", { ascending: false })
        .order("id", { ascending: false })
        .limit(200),
      supabase.from("expense_groups").select("id, name").order("sort_order"),
      supabase
        .from("expense_categories")
        .select("id, name, group_id")
        // Xếp theo nhóm trước: khi chưa chọn nhóm thì cả danh sách hiện ra,
        // chỉ xếp theo sort_order sẽ trộn lẫn các nhóm với nhau.
        .order("group_id")
        .order("sort_order"),
      supabase
        .from("wallet_account_balances")
        .select("account_id, name, cash_balance, transfer_balance"),
      supabase.from("staff_directory").select("id, full_name"),
    ]);

  const nameOf = new Map<number, string>();
  (staffList as { id: number; full_name: string }[] | null)?.forEach((s) =>
    nameOf.set(s.id, s.full_name),
  );

  const rows: ExpenseRow[] = ((raw ?? []) as Joined[]).map((e) => ({
    id: e.id,
    code: e.code,
    description: e.description,
    amount: Number(e.amount),
    status: e.status,
    sourceFund: e.source_fund,
    spentOn: e.spent_on,
    groupName: one(e.expense_groups)?.name ?? null,
    categoryName: one(e.expense_categories)?.name ?? null,
    sourceName: e.wallet_account_id
      ? (one(e.wallet_accounts)?.name ?? "Quỹ cửa hàng")
      : `Ví cá nhân${e.staff_id ? ` · ${nameOf.get(e.staff_id) ?? ""}`.trimEnd() : ""}`,
    createdById: e.created_by,
    staffId: e.staff_id,
    createdByName: e.created_by ? (nameOf.get(e.created_by) ?? null) : null,
  }));

  // Tổng tháng này tính theo giờ Việt Nam, không theo giờ của máy chạy server.
  const thisMonth = dateKey(new Date()).slice(0, 7);
  const approvedThisMonth = rows
    .filter((r) => r.status === "approved" && r.spentOn.startsWith(thisMonth))
    .reduce((s, r) => s + r.amount, 0);
  const waiting = rows.filter((r) => r.status === "pending");
  const waitingTotal = waiting.reduce((s, r) => s + r.amount, 0);

  return (
    <>
      <PageHeader title="Chi phí" description="Tiền ra của studio" />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Đã chi tháng này" value={formatMoney(approvedThisMonth)} />
        <StatTile label="Chờ duyệt" value={formatMoney(waitingTotal)} />
        <StatTile label="Số khoản chờ" value={String(waiting.length)} />
      </div>

      <ExpenseManager
        rows={rows}
        groups={(groups ?? []) as { id: number; name: string }[]}
        categories={((categories ?? []) as { id: number; name: string; group_id: number | null }[]).map(
          (c) => ({ id: c.id, name: c.name, groupId: c.group_id }),
        )}
        funds={((funds ?? []) as {
          account_id: number;
          name: string;
          cash_balance: string;
          transfer_balance: string;
        }[]).map((f) => ({
          id: f.account_id,
          name: f.name,
          cash: Number(f.cash_balance),
          transfer: Number(f.transfer_balance),
        }))}
        canCreate={can(me, "expenses.create")}
        canApprove={can(me, "expenses.approve")}
        canDelete={can(me, "expenses.delete")}
        myStaffId={me.id}
        isOwner={me.isOwner}
      />
    </>
  );
}
