import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { PageHeader, Card, StatTile, EmptyState, StatusPill } from "@/components/ui";

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value || "—"}</dd>
    </div>
  );
}

export default async function CustomerDetailPage({
  params,
}: PageProps<"/customers/[id]">) {
  await requireStaff();
  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId)) notFound();

  const supabase = await createClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select(
      // Người giới thiệu cũng là một khách, tức khoá ngoại tự trỏ về chính
      // bảng này. PostgREST không giải được quan hệ đó qua tên ràng buộc
      // (PGRST200), nên lấy riêng ở câu dưới thay vì lồng vào đây.
      `id, code, full_name, phone, email, address, birthday, note, created_at,
       referrer_id,
       customer_sources ( name ),
       channels ( name )`,
    )
    .eq("id", customerId)
    .maybeSingle();

  // Không tìm thấy có thể vì khách không tồn tại, cũng có thể vì RLS chặn
  // theo chi nhánh. Cả hai đều trả 404: nói rõ "có nhưng bạn không được xem"
  // là đã tiết lộ khách đó tồn tại.
  // Query hỏng và khách không tồn tại đều cho data rỗng. Không ghi log thì
  // một lỗi truy vấn sẽ đội lốt 404 và không ai biết.
  if (customerError) console.error("Không đọc được khách hàng:", customerError);
  if (!customer) notFound();

  const { data: referrer } = customer.referrer_id
    ? await supabase
        .from("customers")
        .select("id, code, full_name")
        .eq("id", customer.referrer_id)
        .maybeSingle()
    : { data: null };

  const { data: orders } = await supabase
    .from("orders")
    .select(
      `id, code, shoot_at, created_at, total_amount, discount_amount,
       paid_amount, remaining_amount,
       order_statuses ( name, color )`,
    )
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  const list = orders ?? [];
  const totalPaid = list.reduce((s, o) => s + Number(o.paid_amount ?? 0), 0);
  const totalOwed = list.reduce((s, o) => s + Number(o.remaining_amount ?? 0), 0);

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            {customer.full_name}
            <span className="tabular rounded-full bg-bg px-2.5 py-0.5 text-xs font-medium text-ink-soft">
              {customer.code}
            </span>
          </span>
        }
        description={`Khách từ ${formatDate(customer.created_at)}`}
      />

      <Link
        href="/customers"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-soft transition hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Danh sách khách
      </Link>

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Số đơn" value={String(list.length)} />
        <StatTile label="Đã thanh toán" value={formatMoney(totalPaid)} />
        <StatTile label="Còn nợ" value={formatMoney(totalOwed)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card title="Lịch sử đơn hàng">
            {list.length === 0 ? (
              <EmptyState
                title="Khách này chưa có đơn nào"
                description="Mở đơn mới và chọn đúng khách này để lịch sử bắt đầu được ghi."
              />
            ) : (
              <ul className="divide-y divide-border">
                {list.map((o) => {
                  const status = one(o.order_statuses);
                  return (
                    <li key={o.id} className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link
                            href={`/orders/${o.id}`}
                            className="tabular font-medium text-ink hover:text-brand hover:underline"
                          >
                            {o.code}
                          </Link>
                          {status && (
                            <span className="ms-2 inline-block align-middle">
                              <StatusPill name={status.name} color={status.color} />
                            </span>
                          )}
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {o.shoot_at
                              ? `Chụp ${formatDateTime(o.shoot_at)}`
                              : `Tạo ${formatDate(o.created_at)}`}
                          </p>
                        </div>
                        <div className="text-end">
                          <p className="tabular text-sm font-medium text-ink">
                            {formatMoney(
                              Number(o.total_amount) - Number(o.discount_amount),
                            )}
                          </p>
                          {Number(o.remaining_amount) > 0 && (
                            <p className="tabular text-xs text-warn">
                              còn {formatMoney(Number(o.remaining_amount))}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Thông tin">
            <dl className="grid gap-3.5 px-5 py-4">
              <Field label="Điện thoại" value={customer.phone} />
              <Field label="Email" value={customer.email} />
              <Field label="Địa chỉ" value={customer.address} />
              <Field
                label="Ngày sinh"
                value={customer.birthday ? formatDate(customer.birthday) : null}
              />
              <Field label="Kênh kết nối" value={one(customer.channels)?.name ?? null} />
              <Field
                label="Nguồn khách"
                value={one(customer.customer_sources)?.name ?? null}
              />
              <div>
                <dt className="text-xs text-ink-muted">Người giới thiệu</dt>
                <dd className="mt-0.5 text-sm text-ink">
                  {referrer ? (
                    <Link
                      href={`/customers/${referrer.id}`}
                      className="text-brand hover:underline"
                    >
                      {referrer.full_name} ({referrer.code})
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          {customer.note && (
            <Card title="Ghi chú">
              <p className="px-5 py-4 text-sm whitespace-pre-wrap text-ink-soft">
                {customer.note}
              </p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
