import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey, formatTime } from "@/lib/format";
import { PageHeader, Card, EmptyState } from "@/components/ui";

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
            <ul className="divide-y divide-border">
              {selectedEvents.map((e) => {
                const style = KIND_STYLE[e.kind];
                return (
                  <li
                    key={`${e.order_id}-${e.kind}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="tabular w-12 text-sm font-medium text-ink">
                        {formatTime(e.starts_at)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${style?.chip ?? "bg-bg text-ink-soft"}`}
                      >
                        {e.kind_label}
                      </span>
                      <span className="text-sm text-ink">{e.customer_name}</span>
                    </div>
                    <Link
                      href={`/orders/${e.order_id}`}
                      className="tabular text-sm text-brand hover:underline"
                    >
                      {e.code}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <p className="mt-4 text-xs text-ink-muted">
        Giờ hiển thị theo giờ Việt Nam (GMT+7).
      </p>
    </>
  );
}
