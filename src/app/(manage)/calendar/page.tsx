import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey, formatTime, formatMoney, formatDateTime } from "@/lib/format";
import { PageHeader, Card, EmptyState, StatusPill } from "@/components/ui";

/** Bốn mốc thời gian mà view calendar_events trả về. */
const KIND_STYLE: Record<string, { dot: string; chip: string; label: string }> = {
  shoot: { dot: "bg-brand", chip: "bg-brand-soft text-brand", label: "Chụp ảnh" },
  select: { dot: "bg-ok", chip: "bg-ok-soft text-ok", label: "Khách chọn ảnh" },
  edit: { dot: "bg-warn", chip: "bg-warn-soft text-warn", label: "Hạn chỉnh sửa" },
  deliver: { dot: "bg-danger", chip: "bg-danger-soft text-danger", label: "Giao ảnh" },
};

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

type CalendarEvent = {
  order_id: number;
  code: string;
  customer_name: string;
  kind: string;
  kind_label: string;
  starts_at: string;
};

function monthLabel(year: number, month: number): string {
  return `Tháng ${month}/${year}`;
}

function shiftMonth(year: number, month: number, delta: number): string {
  const m = month + delta;
  const y = year + Math.floor((m - 1) / 12);
  const mm = ((((m - 1) % 12) + 12) % 12) + 1;
  return `${y}-${String(mm).padStart(2, "0")}`;
}

export default async function CalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  await requireStaff();
  const params = await searchParams;

  const todayKey = dateKey(new Date());
  const kindParam =
    typeof params?.kind === "string" && params.kind in KIND_STYLE
      ? params.kind
      : null;

  const monthParam =
    typeof params?.m === "string" && /^\d{4}-\d{2}$/.test(params.m)
      ? params.m
      : todayKey.slice(0, 7);

  const [year, month] = monthParam.split("-").map(Number);

  // Việt Nam không đổi giờ theo mùa nên viết thẳng +07:00 là đủ và chính xác;
  // không cần thư viện múi giờ chỉ để lấy hai mốc này.
  const rangeStart = `${monthParam}-01T00:00:00+07:00`;
  const rangeEnd = `${shiftMonth(year, month, 1)}-01T00:00:00+07:00`;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .select("order_id, code, customer_name, kind, kind_label, starts_at")
    .gte("starts_at", rangeStart)
    .lt("starts_at", rangeEnd)
    .order("starts_at");

  if (error) console.error("Không đọc được lịch:", error);
  const allEvents = (data ?? []) as CalendarEvent[];
  const events = kindParam
    ? allEvents.filter((e) => e.kind === kindParam)
    : allEvents;

  const byDay = new Map<string, CalendarEvent[]>();
  events.forEach((e) => {
    const key = dateKey(e.starts_at);
    const list = byDay.get(key);
    if (list) list.push(e);
    else byDay.set(key, [e]);
  });

  // Dùng số học UTC để dựng lưới, tránh việc máy chạy ở múi giờ khác làm lệch
  // ngày đầu tháng.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingBlanks = (firstWeekday + 6) % 7; // lưới bắt đầu từ thứ Hai

  const selectedDay =
    typeof params?.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.d)
      ? params.d
      : todayKey.startsWith(monthParam)
        ? todayKey
        : null;

  const selectedEvents = selectedDay ? (byDay.get(selectedDay) ?? []) : [];

  // Lấy chi tiết đơn hàng cho các sự kiện ngày được chọn
  const selectedOrderIds = [...new Set(selectedEvents.map((e) => e.order_id))];
  type OrderDetail = {
    id: number;
    code: string;
    total_amount: number;
    discount_amount: number;
    paid_amount: number;
    remaining_amount: number;
    shoot_at: string | null;
    select_at: string | null;
    edit_due_at: string | null;
    deliver_at: string | null;
    makeup_at: string | null;
    ceremony_at: string | null;
    wedding_outfit: string | null;
    wedding_note: string | null;
    note: string | null;
    customers: { full_name: string; phone: string | null } | { full_name: string; phone: string | null }[] | null;
    order_statuses: { name: string; color: string } | { name: string; color: string }[] | null;
    order_categories: { name: string } | { name: string }[] | null;
    order_items: { product_name_snapshot: string; qty: number; unit_price: number; discount: number; line_total: number; sort_order: number }[];
    order_assignments: { role_type: string; staff: { full_name: string; code: string } | { full_name: string; code: string }[] | null }[];
  };

  let orderDetails: OrderDetail[] = [];
  if (selectedOrderIds.length > 0) {
    const { data: details } = await supabase
      .from("orders")
      .select(
        `id, code, total_amount, discount_amount, paid_amount, remaining_amount,
         shoot_at, select_at, edit_due_at, deliver_at,
         makeup_at, ceremony_at, wedding_outfit, wedding_note, note,
         customers!orders_customer_id_fkey ( full_name, phone ),
         order_statuses ( name, color ),
         order_categories ( name ),
         order_items ( product_name_snapshot, qty, unit_price, discount, line_total, sort_order ),
         order_assignments ( role_type, staff ( full_name, code ) )`,
      )
      .in("id", selectedOrderIds);
    orderDetails = (details ?? []) as unknown as OrderDetail[];
  }

  const orderMap = new Map(orderDetails.map((o) => [o.id, o]));

  function one<T>(value: T | T[] | null): T | null {
    if (!value) return null;
    return Array.isArray(value) ? (value[0] ?? null) : value;
  }

  const ROLE_LABEL: Record<string, string> = {
    consult: "Tư vấn", shoot: "Thợ chụp", camera: "Thợ quay phim",
    edit: "Chỉnh sửa", support: "Hỗ trợ", makeup: "Trang điểm",
  };

  const cells: (string | null)[] = [
    ...Array<null>(leadingBlanks).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => `${monthParam}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];

  return (
    <>
      <PageHeader
        title="Lịch làm việc"
        description="Ngày chụp, ngày chọn ảnh, hạn chỉnh sửa và ngày giao"
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link
            href={`/calendar?m=${shiftMonth(year, month, -1)}`}
            aria-label="Tháng trước"
            className="rounded-lg border border-border bg-surface p-2 text-ink-soft transition hover:bg-bg hover:text-ink"
          >
            <ChevronLeft className="size-4" />
          </Link>
          <Link
            href={`/calendar?m=${shiftMonth(year, month, 1)}`}
            aria-label="Tháng sau"
            className="rounded-lg border border-border bg-surface p-2 text-ink-soft transition hover:bg-bg hover:text-ink"
          >
            <ChevronRight className="size-4" />
          </Link>
          <h2 className="ms-2 text-sm font-semibold text-ink">
            {monthLabel(year, month)}
          </h2>
          <span className="ms-2 text-sm text-ink-muted">
            {events.length} mốc
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/calendar?m=${monthParam}${selectedDay ? `&d=${selectedDay}` : ""}`}
            aria-current={!kindParam ? "page" : undefined}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
              !kindParam
                ? "bg-brand text-white"
                : "border border-border text-ink-soft hover:text-ink"
            }`}
          >
            Tất cả
          </Link>
          {Object.entries(KIND_STYLE).map(([kind, style]) => {
            const isActive = kindParam === kind;
            return (
              <Link
                key={kind}
                href={`/calendar?m=${monthParam}&kind=${kind}${selectedDay ? `&d=${selectedDay}` : ""}`}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? style.chip
                    : "border border-border text-ink-soft hover:text-ink"
                }`}
              >
                <span className={`size-2 rounded-full ${style.dot}`} />
                {style.label}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="grid grid-cols-7 border-b border-border">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="px-2 py-2 text-center text-xs font-medium text-ink-soft"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            if (day === null) {
              return <div key={`blank-${i}`} className="min-h-24 border-b border-e border-border bg-bg/40" />;
            }

            const dayEvents = byDay.get(day) ?? [];
            const isToday = day === todayKey;
            const isSelected = day === selectedDay;

            return (
              <Link
                key={day}
                href={`/calendar?m=${monthParam}&d=${day}`}
                aria-current={isSelected ? "date" : undefined}
                className={`min-h-24 border-b border-e border-border p-1.5 transition hover:bg-bg ${
                  isSelected ? "bg-brand-soft/50" : ""
                }`}
              >
                <span
                  className={`tabular inline-flex size-6 items-center justify-center rounded-full text-xs ${
                    isToday
                      ? "bg-brand font-semibold text-white"
                      : "text-ink-soft"
                  }`}
                >
                  {Number(day.slice(-2))}
                </span>

                <span className="mt-1 flex flex-col gap-0.5">
                  {dayEvents.slice(0, 2).map((e) => {
                    const style = KIND_STYLE[e.kind];
                    return (
                      <span
                        key={`${e.order_id}-${e.kind}`}
                        className={`truncate rounded px-1 py-0.5 text-[11px] ${style?.chip ?? "bg-bg text-ink-soft"}`}
                      >
                        {formatTime(e.starts_at)} {e.customer_name}
                      </span>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <span className="px-1 text-[11px] text-ink-muted">
                      +{dayEvents.length - 2} mốc nữa
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <Card
          title={
            selectedDay
              ? `Việc ngày ${selectedDay.split("-").reverse().join("/")}`
              : "Chọn một ngày"
          }
        >
          {selectedEvents.length === 0 ? (
            <EmptyState
              title={selectedDay ? "Ngày này không có mốc nào" : "Chưa chọn ngày"}
              description={
                selectedDay
                  ? "Bấm sang ngày khác trên lịch để xem việc của ngày đó."
                  : "Bấm vào một ô trên lịch để xem chi tiết."
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {selectedOrderIds.map((orderId) => {
                const order = orderMap.get(orderId);
                const eventsForOrder = selectedEvents.filter((e) => e.order_id === orderId);
                if (!order) return null;

                const customer = one(order.customers);
                const status = one(order.order_statuses);
                const category = one(order.order_categories);
                const items = [...(order.order_items ?? [])].sort(
                  (a, b) => a.sort_order - b.sort_order,
                );

                return (
                  <div key={orderId} className="px-5 py-4 space-y-3">
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Link
                          href={`/orders/${orderId}`}
                          className="text-sm font-semibold text-brand hover:underline"
                        >
                          {order.code}
                        </Link>
                        {status && <StatusPill name={status.name} color={status.color} />}
                        {category && (
                          <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                            {category.name}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {eventsForOrder.map((e) => {
                          const style = KIND_STYLE[e.kind];
                          return (
                            <span
                              key={e.kind}
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${style?.chip ?? "bg-bg text-ink-soft"}`}
                            >
                              {formatTime(e.starts_at)} {e.kind_label}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Khách hàng */}
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                      <span className="text-ink">
                        <span className="text-ink-soft">Khách:</span>{" "}
                        {customer?.full_name ?? "—"}
                      </span>
                      {customer?.phone && (
                        <span className="text-ink">
                          <span className="text-ink-soft">SĐT:</span> {customer.phone}
                        </span>
                      )}
                    </div>

                    {/* Lịch hẹn */}
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
                      {order.shoot_at && <span>Chụp: {formatDateTime(order.shoot_at)}</span>}
                      {order.makeup_at && <span>Makeup: {formatDateTime(order.makeup_at)}</span>}
                      {order.ceremony_at && <span>Ăn hỏi: {formatDateTime(order.ceremony_at)}</span>}
                      {order.select_at && <span>Chọn ảnh: {formatDateTime(order.select_at)}</span>}
                      {order.edit_due_at && <span>Hạn sửa: {formatDateTime(order.edit_due_at)}</span>}
                      {order.deliver_at && <span>Giao: {formatDateTime(order.deliver_at)}</span>}
                    </div>

                    {/* Phân công */}
                    {order.order_assignments && order.order_assignments.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {order.order_assignments.map((a, i) => {
                          const person = one(a.staff);
                          return (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5"
                            >
                              <span className="text-ink-muted">{ROLE_LABEL[a.role_type] ?? a.role_type}:</span>
                              <span className="text-ink">{person?.full_name ?? "—"}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Sản phẩm & dịch vụ */}
                    {items.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border bg-bg/50 text-left text-ink-soft">
                              <th className="px-3 py-1.5 font-medium">Nội dung</th>
                              <th className="px-2 py-1.5 text-right font-medium">SL</th>
                              <th className="px-2 py-1.5 text-right font-medium">Đơn giá</th>
                              <th className="px-2 py-1.5 text-right font-medium">CK</th>
                              <th className="px-3 py-1.5 text-right font-medium">Thành tiền</th>
                            </tr>
                          </thead>
                          <tbody>
                            {items.map((it, i) => (
                              <tr key={i} className="border-b border-border last:border-0">
                                <td className="px-3 py-1.5 text-ink">{it.product_name_snapshot}</td>
                                <td className="tabular px-2 py-1.5 text-right text-ink-soft">{it.qty}</td>
                                <td className="tabular px-2 py-1.5 text-right text-ink-soft">{formatMoney(it.unit_price)}</td>
                                <td className="tabular px-2 py-1.5 text-right text-ink-soft">{it.discount ? formatMoney(it.discount) : "—"}</td>
                                <td className="tabular px-3 py-1.5 text-right font-medium text-ink">{formatMoney(it.line_total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Tổng tiền */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                      <span>
                        <span className="text-ink-soft">Tổng:</span>{" "}
                        <span className="font-medium text-ink">{formatMoney(order.total_amount)}</span>
                      </span>
                      {order.discount_amount > 0 && (
                        <span>
                          <span className="text-ink-soft">Giảm:</span>{" "}
                          <span className="text-ink">{formatMoney(order.discount_amount)}</span>
                        </span>
                      )}
                      <span>
                        <span className="text-ink-soft">Đã thu:</span>{" "}
                        <span className="text-ok">{formatMoney(order.paid_amount)}</span>
                      </span>
                      <span>
                        <span className="text-ink-soft">Còn lại:</span>{" "}
                        <span className={`font-semibold ${order.remaining_amount > 0 ? "text-danger" : "text-ok"}`}>
                          {formatMoney(order.remaining_amount)}
                        </span>
                      </span>
                    </div>

                    {/* Dịch vụ ngày cưới */}
                    {(order.wedding_outfit || order.wedding_note) && (
                      <div className="text-xs text-ink-soft space-y-0.5">
                        {order.wedding_outfit && <p>Trang phục: {order.wedding_outfit}</p>}
                        {order.wedding_note && <p>Ghi chú cưới: {order.wedding_note}</p>}
                      </div>
                    )}

                    {order.note && (
                      <p className="text-xs text-ink-muted">Ghi chú: {order.note}</p>
                    )}

                    <Link
                      href={`/orders/${orderId}`}
                      className="inline-block text-xs font-medium text-brand hover:underline"
                    >
                      Xem chi tiết & chỉnh sửa →
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <p className="mt-4 text-xs text-ink-muted">
        Giờ hiển thị theo giờ Việt Nam (GMT+7).
      </p>
    </>
  );
}
