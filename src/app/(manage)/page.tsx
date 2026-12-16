import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, formatDateTime } from "@/lib/format";
import { PageHeader, Card, StatTile, EmptyState, StatusPill } from "@/components/ui";

export default async function DashboardPage() {
  const staff = await requireStaff();
  const supabase = await createClient();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();

  // RLS đã giới hạn theo chi nhánh rồi, ở đây không cần lọc lại branch_id.
  const [monthOrders, upcoming, unpaid] = await Promise.all([
    supabase
      .from("orders")
      .select("total_amount, discount_amount, paid_amount")
      .gte("shoot_at", monthStart)
      .lt("shoot_at", monthEnd),
    supabase
      .from("orders")
      .select(
        "id, code, shoot_at, customers!orders_customer_id_fkey ( full_name ), order_statuses(name, color)",
      )
      .gte("shoot_at", now.toISOString())
      .order("shoot_at", { ascending: true })
      .limit(6),
    supabase
      .from("orders")
      .select("remaining_amount")
      .gt("remaining_amount", 0),
  ]);

  const rows = monthOrders.data ?? [];
  const revenue = rows.reduce(
    (sum, o) => sum + (o.total_amount - o.discount_amount),
    0,
  );
  const collected = rows.reduce((sum, o) => sum + o.paid_amount, 0);
  const debt = (unpaid.data ?? []).reduce(
    (sum, o) => sum + (o.remaining_amount ?? 0),
    0,
  );

  const firstError =
    monthOrders.error ?? upcoming.error ?? unpaid.error ?? null;

  return (
    <>
      <PageHeader
        title={`Chào ${staff.fullName.split(" ").slice(-1)[0]}`}
        description={`Tổng quan tháng ${now.getMonth() + 1}/${now.getFullYear()}`}
      />

      {firstError && (
        <Card className="mb-5 border-danger/30 bg-danger-soft p-4">
          <p className="text-sm text-danger">
            Không tải được số liệu: {firstError.message}
          </p>
        </Card>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Doanh số tháng"
          value={formatMoney(revenue)}
          hint="Theo ngày chụp"
        />
        <StatTile
          label="Đã thu"
          value={formatMoney(collected)}
          hint={revenue > 0 ? `${Math.round((collected / revenue) * 100)}% doanh số` : undefined}
        />
        <StatTile
          label="Đơn tháng này"
          value={String(rows.length)}
          hint="Theo ngày chụp"
        />
        <StatTile
          label="Công nợ"
          value={formatMoney(debt)}
          hint={`${unpaid.data?.length ?? 0} đơn còn nợ`}
        />
      </div>

      <Card>
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-ink">
          Lịch chụp sắp tới
        </h2>
        {(upcoming.data?.length ?? 0) === 0 ? (
          <EmptyState
            title="Chưa có lịch chụp nào sắp tới"
            description="Tạo đơn hàng và đặt ngày chụp để lịch hiện ở đây."
          />
        ) : (
          <ul className="divide-y divide-border">
            {upcoming.data?.map((o) => {
              const customer = Array.isArray(o.customers) ? o.customers[0] : o.customers;
              const status = Array.isArray(o.order_statuses) ? o.order_statuses[0] : o.order_statuses;
              return (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {customer?.full_name ?? "—"}
                    </p>
                    <p className="tabular text-xs text-ink-muted">
                      {o.code} · {formatDateTime(o.shoot_at)}
                    </p>
                  </div>
                  {status && (
                    <StatusPill name={status.name} color={status.color} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
