import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card, StatusPill } from "@/components/ui";
import { formatMoney, formatDateTime } from "@/lib/format";
import { PaymentPanel, type PaymentRow } from "./payment-panel";
import { StatusPanel } from "./status-panel";
import { AlbumPanel, type AlbumRow } from "./album-panel";
import { ReviewPanel, type ReviewRow } from "./review-panel";
import { EditOrderButton, EditOrderItemsButton, DeleteOrderButton } from "./edit-panel";

/** Supabase trả quan hệ 1-1 khi là object, khi là mảng một phần tử. */
function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const ROLE_LABEL: Record<string, string> = {
  consult: "Tư vấn",
  shoot: "Thợ chụp",
  camera: "Thợ quay phim",
  edit: "Chỉnh sửa",
  support: "Hỗ trợ",
  makeup: "Trang điểm",
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value || "—"}</dd>
    </div>
  );
}

export default async function OrderDetailPage({
  params,
}: PageProps<"/orders/[id]">) {
  const staff = await requireStaff();
  const { id } = await params;

  const orderId = Number(id);
  if (!Number.isInteger(orderId)) notFound();

  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select(
      `id, code, total_amount, discount_amount, paid_amount, remaining_amount,
       note, created_at, is_locked, status_id,
       shoot_at, select_at, edit_due_at, deliver_at,
       makeup_at, ceremony_at, wedding_outfit, wedding_note,
       customer_id, referrer_id, category_id, campaign_id, channel_id, source_id,
       customers!orders_customer_id_fkey ( code, full_name, phone, address ),
       referrer:customers!orders_referrer_id_fkey ( full_name ),
       order_statuses ( name, color ),
       order_categories ( name ),
       channels ( name ),
       customer_sources ( name ),
       campaigns ( name ),
       branches ( name ),
       order_items ( id, product_name_snapshot, qty, unit_price, discount, line_total, sort_order ),
       order_assignments ( id, role_type, staff_id, staff ( id, full_name, code ) )`,
    )
    .eq("id", orderId)
    .maybeSingle();

  // RLS trả về rỗng thay vì báo lỗi khi không được phép xem, nên cả hai
  // trường hợp "không tồn tại" và "không có quyền" đều rơi vào đây.
  if (!order) notFound();

  const [{ data: payments }, { data: accounts }, { data: statuses }] = await Promise.all([
    supabase
      .from("order_payments")
      .select("id, amount, method, paid_at, note, staff ( full_name ), wallet_accounts ( name )")
      .eq("order_id", orderId)
      .order("paid_at", { ascending: false }),
    supabase
      .from("wallet_accounts")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("order_statuses")
      .select("id, name, color")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  const paymentRows: PaymentRow[] = (payments ?? []).map((p) => ({
    id: p.id,
    amount: p.amount,
    method: p.method,
    paid_at: p.paid_at,
    note: p.note,
    collectorName: one(p.staff)?.full_name ?? null,
    destination: one(p.wallet_accounts)?.name ?? "Ví cá nhân người thu",
  }));

  const { data: history } = await supabase
    .from("order_history")
    .select("id, action, description, created_at, staff ( full_name )")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(20);

  const [{ data: albumRows }, { data: reviewRow }] = await Promise.all([
    supabase
      .from("albums")
      .select(
        `id, code, name, kind, link, access_code, photo_count, delivered_at,
         expires_on, note`,
      )
      .eq("order_id", orderId)
      .order("id"),
    supabase
      .from("order_reviews")
      .select("rating, comment, reviewed_on")
      .eq("order_id", orderId)
      .maybeSingle(),
  ]);

  const albums: AlbumRow[] = (
    (albumRows ?? []) as {
      id: number;
      code: string;
      name: string;
      kind: AlbumRow["kind"];
      link: string | null;
      access_code: string | null;
      photo_count: number | null;
      delivered_at: string | null;
      expires_on: string | null;
      note: string | null;
    }[]
  ).map((a) => ({
    id: a.id,
    code: a.code,
    name: a.name,
    kind: a.kind,
    link: a.link,
    accessCode: a.access_code,
    photoCount: a.photo_count,
    deliveredAt: a.delivered_at,
    expiresOn: a.expires_on,
    note: a.note,
  }));

  const raw = reviewRow as
    | { rating: number; comment: string | null; reviewed_on: string }
    | null;
  const review: ReviewRow | null = raw
    ? { rating: raw.rating, comment: raw.comment, reviewedOn: raw.reviewed_on }
    : null;

  // Dữ liệu cho form chỉnh sửa
  const [editCategories, editChannels, editSources, editCampaigns, editCustomers, editStaffList, editProducts] =
    await Promise.all([
      supabase.from("order_categories").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("channels").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("customer_sources").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("campaigns").select("id, name").eq("is_active", true).order("name"),
      supabase.from("customers").select("id, full_name").order("full_name").limit(300),
      supabase.from("staff_directory").select("id, full_name, code").eq("is_active", true).order("full_name"),
      supabase.from("products").select("id, code, name, price").eq("is_active", true).order("name"),
    ]);

  // Đơn đã khoá thì chỉ chủ studio sửa được, giống các phần khác của đơn.
  const canWriteOrder = order.is_locked ? staff.isOwner : can(staff, "orders.edit");

  const customer = one(order.customers);
  const status = one(order.order_statuses);
  const items = [...(order.order_items ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order,
  );

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            {order.code}
            {status && <StatusPill name={status.name} color={status.color} />}
            {order.is_locked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-medium text-warn">
                <Lock className="size-3" />
                Đã khoá
              </span>
            )}
          </span>
        }
        description={`Khách hàng: ${customer?.full_name ?? "—"}`}
        action={
          <Link
            href="/orders"
            className="rounded-lg border border-border px-3.5 py-2 text-sm text-ink-soft transition hover:bg-surface hover:text-ink"
          >
            ← Danh sách đơn
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <StatusPanel
            orderId={order.id}
            currentStatusId={order.status_id}
            statuses={statuses ?? []}
            isLocked={order.is_locked}
            canChangeStatus={can(staff, "orders.status")}
            // Khoá thì ai sửa được đơn cũng làm được, mở khoá chỉ chủ studio.
            canLock={canWriteOrder}
          />

          <EditOrderButton
            orderId={order.id}
            canEdit={canWriteOrder}
            currentValues={{
              customer_id: order.customer_id ?? null,
              shoot_at: order.shoot_at ?? null,
              select_at: order.select_at ?? null,
              edit_due_at: order.edit_due_at ?? null,
              deliver_at: order.deliver_at ?? null,
              makeup_at: order.makeup_at ?? null,
              ceremony_at: order.ceremony_at ?? null,
              category_id: order.category_id ?? null,
              campaign_id: order.campaign_id ?? null,
              channel_id: order.channel_id ?? null,
              source_id: order.source_id ?? null,
              referrer_id: order.referrer_id ?? null,
              wedding_outfit: order.wedding_outfit ?? null,
              wedding_note: order.wedding_note ?? null,
              note: order.note ?? null,
            }}
            currentAssignments={
              (order.order_assignments ?? []).map((a) => ({
                role_type: a.role_type,
                staff_id: (Array.isArray(a.staff) ? a.staff[0] : a.staff)?.id ?? 0,
              })).filter((a) => a.staff_id > 0)
            }
            categories={editCategories.data ?? []}
            channels={editChannels.data ?? []}
            sources={editSources.data ?? []}
            campaigns={editCampaigns.data ?? []}
            customers={editCustomers.data ?? []}
            staffList={editStaffList.data ?? []}
          />

          <DeleteOrderButton
            orderId={order.id}
            canDelete={can(staff, "orders.delete") || staff.isOwner}
          />

          <EditOrderItemsButton
            orderId={order.id}
            canEdit={canWriteOrder}
            currentItems={
              (order.order_items ?? []).map((it) => ({
                id: it.id,
                product_id: null,
                product_name_snapshot: it.product_name_snapshot,
                qty: it.qty,
                unit_price: it.unit_price,
                discount: it.discount,
                sort_order: it.sort_order,
              }))
            }
            currentDiscountAmount={order.discount_amount}
            products={(editProducts.data ?? []) as { id: number; code: string; name: string; price: number }[]}
          />

          <Card title="Sản phẩm & dịch vụ">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-ink-soft">
                    <th className="px-5 py-2.5 font-medium">Nội dung</th>
                    <th className="px-3 py-2.5 text-right font-medium">SL</th>
                    <th className="px-3 py-2.5 text-right font-medium">Đơn giá</th>
                    <th className="px-3 py-2.5 text-right font-medium">Chiết khấu</th>
                    <th className="px-5 py-2.5 text-right font-medium">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id} className="border-b border-border last:border-0">
                      <td className="px-5 py-3 text-ink">{it.product_name_snapshot}</td>
                      <td className="tabular px-3 py-3 text-right text-ink-soft">{it.qty}</td>
                      <td className="tabular px-3 py-3 text-right text-ink-soft">
                        {formatMoney(it.unit_price)}
                      </td>
                      <td className="tabular px-3 py-3 text-right text-ink-soft">
                        {it.discount ? formatMoney(it.discount) : "—"}
                      </td>
                      <td className="tabular px-5 py-3 text-right font-medium text-ink">
                        {formatMoney(it.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="space-y-2 border-t border-border px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Tổng tiền</dt>
                <dd className="tabular font-medium text-ink">
                  {formatMoney(order.total_amount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Giảm giá đơn</dt>
                <dd className="tabular text-ink">
                  {formatMoney(order.discount_amount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Đã thanh toán</dt>
                <dd className="tabular text-ok">{formatMoney(order.paid_amount)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <dt className="font-medium text-ink">Còn lại</dt>
                <dd
                  className={`tabular text-base font-semibold ${
                    order.remaining_amount > 0 ? "text-danger" : "text-ok"
                  }`}
                >
                  {formatMoney(order.remaining_amount)}
                </dd>
              </div>
            </dl>
          </Card>

          <PaymentPanel
            orderId={order.id}
            remaining={order.remaining_amount}
            payments={paymentRows}
            walletAccounts={accounts ?? []}
            canCreate={can(staff, "orders.payment.create")}
            canDelete={can(staff, "orders.payment.delete")}
            isLocked={order.is_locked}
          />

          <AlbumPanel orderId={order.id} albums={albums} canWrite={canWriteOrder} />

          <ReviewPanel orderId={order.id} review={review} canWrite={canWriteOrder} />

          <Card title="Lịch sử thao tác">
            {history && history.length > 0 ? (
              <ul className="divide-y divide-border">
                {history.map((h) => {
                  const actor = one(h.staff);
                  return (
                    <li key={h.id} className="px-5 py-3">
                      <p className="text-sm text-ink">{h.description}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {formatDateTime(h.created_at)}
                        {actor ? ` · ${actor.full_name}` : ""}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-6 text-center text-sm text-ink-soft">
                Chưa có thao tác nào.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Khách hàng">
            <dl className="space-y-3 px-5 py-4">
              <Field label="Họ tên" value={customer?.full_name} />
              <Field label="Mã khách" value={customer?.code} />
              <Field label="Điện thoại" value={customer?.phone} />
              <Field label="Địa chỉ" value={customer?.address} />
              <Field
                label="Người giới thiệu"
                value={one(order.referrer)?.full_name}
              />
            </dl>
          </Card>

          <Card title="Lịch hẹn">
            <dl className="space-y-3 px-5 py-4">
              <Field label="Ngày chụp" value={formatDateTime(order.shoot_at)} />
              <Field label="Ngày chọn ảnh" value={formatDateTime(order.select_at)} />
              <Field label="Hạn chỉnh sửa" value={formatDateTime(order.edit_due_at)} />
              <Field label="Ngày giao ảnh" value={formatDateTime(order.deliver_at)} />
              <Field label="Giờ makeup" value={formatDateTime(order.makeup_at)} />
              <Field label="Giờ ăn hỏi" value={formatDateTime(order.ceremony_at)} />
            </dl>
          </Card>

          <Card title="Dịch vụ ngày cưới">
            <dl className="space-y-3 px-5 py-4">
              <Field label="Váy, áo dài, vest, đồ bê tráp" value={order.wedding_outfit} />
              <Field label="Ghi chú ngày cưới" value={order.wedding_note} />
            </dl>
          </Card>

          <Card title="Phân công">
            {order.order_assignments && order.order_assignments.length > 0 ? (
              <dl className="space-y-3 px-5 py-4">
                {order.order_assignments.map((a) => {
                  const person = one(a.staff);
                  return (
                    <Field
                      key={a.id}
                      label={ROLE_LABEL[a.role_type] ?? a.role_type}
                      value={person ? `${person.full_name} (${person.code})` : null}
                    />
                  );
                })}
              </dl>
            ) : (
              <p className="px-5 py-6 text-center text-sm text-ink-soft">
                Chưa phân công nhân viên.
              </p>
            )}
          </Card>

          <Card title="Phân loại">
            <dl className="space-y-3 px-5 py-4">
              <Field label="Chi nhánh" value={one(order.branches)?.name} />
              <Field label="Hạng mục" value={one(order.order_categories)?.name} />
              <Field label="Chiến dịch" value={one(order.campaigns)?.name} />
              <Field label="Kênh kết nối" value={one(order.channels)?.name} />
              <Field label="Nguồn khách" value={one(order.customer_sources)?.name} />
              <Field label="Ngày tạo" value={formatDateTime(order.created_at)} />
              <Field label="Ghi chú" value={order.note} />
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
