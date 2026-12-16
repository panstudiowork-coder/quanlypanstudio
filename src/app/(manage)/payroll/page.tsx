import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { PayrollView } from "./payroll-view";
import type { Line, Period } from "./payroll-view";

type RawLine = {
  id: number;
  staff_id: number;
  base_salary: number | string;
  standard_days: number | string;
  work_days: number | string;
  salary_amount: number | string;
  commission: number | string;
  allowance: number | string;
  deduction: number | string;
  net_amount: number | string;
  note: string | null;
};

export default async function PayrollPage({ searchParams }: PageProps<"/payroll">) {
  const me = await requireStaff();
  const params = await searchParams;
  const supabase = await createClient();

  const { data: periodRows } = await supabase
    .from("payroll_periods")
    .select("id, period_month, status")
    .order("period_month", { ascending: false })
    .limit(24);

  const periods: Period[] = (
    (periodRows ?? []) as { id: number; period_month: string; status: Period["status"] }[]
  ).map((p) => ({ id: p.id, month: p.period_month, status: p.status }));

  const asked = typeof params.m === "string" ? params.m : undefined;
  const current =
    (asked ? periods.find((p) => p.month.slice(0, 7) === asked) : undefined) ??
    periods[0] ??
    null;

  let lines: Line[] = [];
  if (current) {
    const [{ data: lineRows }, { data: staffRows }] = await Promise.all([
      supabase
        .from("payroll_lines")
        .select(
          `id, staff_id, base_salary, standard_days, work_days, salary_amount,
           commission, allowance, deduction, net_amount, note`,
        )
        .eq("period_id", current.id),
      supabase.from("staff_directory").select("id, code, full_name"),
    ]);

    const who = new Map<number, { code: string; name: string }>();
    (staffRows as { id: number; code: string; full_name: string }[] | null)?.forEach((s) =>
      who.set(s.id, { code: s.code, name: s.full_name }),
    );

    lines = ((lineRows ?? []) as RawLine[])
      .map((l) => ({
        id: l.id,
        staffId: l.staff_id,
        staffName: who.get(l.staff_id)?.name ?? `Nhân viên #${l.staff_id}`,
        staffCode: who.get(l.staff_id)?.code ?? "",
        baseSalary: Number(l.base_salary),
        standardDays: Number(l.standard_days),
        workDays: Number(l.work_days),
        salaryAmount: Number(l.salary_amount),
        commission: Number(l.commission),
        allowance: Number(l.allowance),
        deduction: Number(l.deduction),
        netAmount: Number(l.net_amount),
        note: l.note,
      }))
      .sort((a, b) => a.staffCode.localeCompare(b.staffCode));
  }

  const canSeeAll = can(me, "payroll.view");

  return (
    <>
      <PageHeader
        title="Bảng lương"
        description={canSeeAll ? "Lương cứng, công và hoa hồng theo tháng" : "Phần lương của bạn"}
      />

      <PayrollView
        periods={periods}
        current={current}
        lines={lines}
        canEdit={can(me, "payroll.edit")}
        canApprove={can(me, "payroll.approve")}
        canSeeAll={canSeeAll}
      />

      <p className="mt-4 max-w-3xl text-xs text-ink-muted">
        Hoa hồng tính từ các đơn có ngày giao ảnh rơi vào tháng đó và đã ở trạng
        thái Đã giao ảnh hoặc Hoàn tất. Tỷ lệ hoa hồng và hệ số cấp bậc lấy theo
        bản đã đóng băng lúc tạo đơn và lúc phân công, nên sau này có sửa bảng
        giá hay cấp bậc thì lương tháng cũ vẫn không đổi. Kỳ đã chốt thì số liệu
        khoá lại, muốn sửa phải mở lại kỳ.
      </p>
    </>
  );
}
