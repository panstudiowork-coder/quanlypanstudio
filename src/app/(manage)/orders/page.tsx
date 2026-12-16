import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, formatDateTime } from "@/lib/format";
import { PageHeader, Card, EmptyState, StatusPill } from "@/components/ui";

export default async function OrdersPage({
  searchParams,
}: PageProps<"/orders">) {
  await requireStaff();
  const params = await searchParams;
  const statusParam = params?.status;
  const activeStatus = typeof statusParam === "string" ? statusParam : null;

  const supabase = await createClient();

  const statusesResult = await supabase
    .from("order_statuses")
    .select("id, code, name, color")
    .eq("is_active", true)
    .order("sort_order");

  const statuses = statusesResult.data ?? [];
  const activeStatusId =
    statuses.find((s) => s.code === activeStatus)?.id ?? null;

  let query = supabase
    .from("orders")
    .select(
      `id, code, shoot_at, created_at, total_amount, discount_amount,
       paid_amount, remaining_amount,
       customers!orders_customer_id_fkey ( full_name, phone ),
       order_statuses ( name, color ),
       order_categories ( name )`,
    )
    .order("shoot_at", { ascending: false, nullsFirst: false })
    .limit(50);

  if (activeStatusId) query = query.eq("status_id", activeStatusId);

  const { data: orders, error } = await query;

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        description="Toàn bộ đơn của chi nhánh bạn phụ trách"
        action={
          <Link
            href="/orders/new"
            className="rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            Tạo đơn hàng
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <StatusTab href="/orders" label="Tất cả" active={!activeStatus} />
        {statuses.map((s) => (
          <StatusTab
            key={s.id}
            href={`/orders?status=${s.code}`}
            label={s.name}
            active={activeStatus === s.code}
          />
        ))}
      </div>

      {error && (
        <Card className="mb-4 border-danger/30 bg-danger-soft p-4">
          <p className="text-sm text-danger">
            Không tải được đơn hàng: {error.message}
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {(orders?.length ?? 0) === 0 ? (
          <EmptyState
            title="Chưa có đơn hàng nào"
            description="Bấm “Tạo đơn hàng” để thêm đơn đầu tiên."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-bg text-left text-xs uppercase tracking-wide text-ink-muted">
                  <th scope="col" className="px-4 py-2.5 font-semibold">Mã đơn</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Khách hàng</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Ngày chụp</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Tổng tiền</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Đã thu</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Còn lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders?.map((o) => {
                  const customer = Array.isArray(o.customers) ? o.customers[0] : o.customers;
                  const status = Array.isArray(o.order_statuses) ? o.order_statuses[0] : o.order_statuses;
                  return (
                    <tr key={o.id} className="hover:bg-bg">
                      <td className="px-4 py-3">
                        <Link
                          href={`/orders/${o.id}`}
                          className="tabular font-medium text-brand hover:underline"
                        >
                          {o.code}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-ink">{customer?.full_name ?? "—"}</span>
                        {customer?.phone && (
                          <span className="tabular block text-xs text-ink-muted">
                            {customer.phone}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {status && <StatusPill name={status.name} color={status.color} />}
                      </td>
                      <td className="tabular px-4 py-3 text-ink-soft">
                        {formatDateTime(o.shoot_at)}
                      </td>
                      <td className="tabular px-4 py-3 text-right text-ink">
                        {formatMoney(o.total_amount - o.discount_amount)}
                      </td>
                      <td className="tabular px-4 py-3 text-right text-ink-soft">
                        {formatMoney(o.paid_amount)}
                      </td>
                      <td
                        className={
                          "tabular px-4 py-3 text-right font-medium " +
                          ((o.remaining_amount ?? 0) > 0 ? "text-warn" : "text-ok")
                        }
                      >
                        {formatMoney(o.remaining_amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function StatusTab({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "rounded-full px-3 py-1.5 text-sm transition " +
        (active
          ? "bg-brand text-white"
          : "border border-border bg-surface text-ink-soft hover:text-ink")
      }
    >
      {label}
    </Link>
  );
}
