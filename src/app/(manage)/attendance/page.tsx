import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey, formatDate } from "@/lib/format";
import { PageHeader, Card, StatTile, EmptyState } from "@/components/ui";
import { AttendanceRow } from "./attendance-row";
import type { Status } from "./attendance-row";

const DAY_VALUE: Record<Status, number> = {
  present: 1,
  half_day: 0.5,
  leave: 0,
  absent: 0,
};

/** Cộng/trừ ngày trên chuỗi YYYY-MM-DD, tính bằng UTC để không lệch múi giờ. */
function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d) + delta * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export default async function AttendancePage({
  searchParams,
}: PageProps<"/attendance">) {
  const me = await requireStaff();
  const params = await searchParams;
  const canView = can(me, "attendance.view");
  const canEdit = can(me, "attendance.edit");

  const raw = params.d;
  const asked = typeof raw === "string" ? raw : undefined;
  const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : dateKey(new Date());
  const monthStart = `${day.slice(0, 7)}-01`;
  const monthEnd = shiftDay(`${day.slice(0, 7)}-01`, 31).slice(0, 7) + "-01";

  const supabase = await createClient();
  const [{ data: staffRows }, { data: dayRows }, { data: monthRows }] = await Promise.all([
    supabase
      .from("staff_directory")
      .select("id, code, full_name, is_active")
      .eq("is_active", true)
      .order("code"),
    supabase.from("attendance").select("staff_id, status").eq("work_date", day),
    supabase
      .from("attendance")
      .select("staff_id, status")
      .gte("work_date", monthStart)
      .lt("work_date", monthEnd),
  ]);

  const todayStatus = new Map<number, Status>();
  (dayRows as { staff_id: number; status: Status }[] | null)?.forEach((r) =>
    todayStatus.set(r.staff_id, r.status),
  );

  const monthTotal = new Map<number, number>();
  (monthRows as { staff_id: number; status: Status }[] | null)?.forEach((r) =>
    monthTotal.set(r.staff_id, (monthTotal.get(r.staff_id) ?? 0) + DAY_VALUE[r.status]),
  );

  const people = (staffRows ?? []) as { id: number; code: string; full_name: string }[];
  const visible = canView ? people : people.filter((p) => p.id === me.id);

  const present = visible.filter((p) => todayStatus.get(p.id) === "present").length;
  const off = visible.filter((p) => {
    const s = todayStatus.get(p.id);
    return s === "leave" || s === "absent";
  }).length;
  const unmarked = visible.filter((p) => !todayStatus.has(p.id)).length;

  return (
    <>
      <PageHeader title="Chấm công" description={`Ngày ${formatDate(day)}`} />

      <div className="mb-5 flex items-center gap-2">
        <Link
          href={`/attendance?d=${shiftDay(day, -1)}`}
          aria-label="Ngày trước"
          className="rounded-lg border border-border bg-surface p-2 text-ink-soft transition hover:text-ink"
        >
          <ChevronLeft className="size-4" />
        </Link>
        <Link
          href="/attendance"
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink-soft transition hover:text-ink"
        >
          Hôm nay
        </Link>
        <Link
          href={`/attendance?d=${shiftDay(day, 1)}`}
          aria-label="Ngày sau"
          className="rounded-lg border border-border bg-surface p-2 text-ink-soft transition hover:text-ink"
        >
          <ChevronRight className="size-4" />
        </Link>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Có mặt" value={String(present)} />
        <StatTile label="Nghỉ / vắng" value={String(off)} />
        <StatTile label="Chưa chấm" value={String(unmarked)} />
      </div>

      <Card title={canView ? "Toàn bộ nhân viên" : "Công của tôi"}>
        {visible.length === 0 ? (
          <EmptyState title="Chưa có nhân viên nào đang làm việc" />
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((p) => (
              <AttendanceRow
                key={p.id}
                staffId={p.id}
                name={p.full_name}
                code={p.code}
                workDate={day}
                current={todayStatus.get(p.id) ?? null}
                monthDays={monthTotal.get(p.id) ?? 0}
                canEdit={canEdit}
              />
            ))}
          </ul>
        )}
      </Card>

      <p className="mt-4 text-xs text-ink-muted">
        Nửa ngày tính 0,5 công. Nghỉ phép và vắng đều tính 0 công, nhưng tách
        riêng để biết ai nghỉ có phép.
      </p>
    </>
  );
}
