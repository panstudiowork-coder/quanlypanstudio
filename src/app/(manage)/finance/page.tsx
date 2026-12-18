import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { FinanceManager } from "./finance-manager";

export default async function FinancePage() {
  const staff = await requireStaff();
  if (!staff.isOwner && !can(staff, "finance.view")) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        Bạn không có quyền xem báo cáo tài chính.
      </div>
    );
  }

  const canEdit = staff.isOwner || can(staff, "finance.edit");
  const supabase = await createClient();

  const { data: periods } = await supabase
    .from("fin_periods")
    .select("*")
    .order("year", { ascending: false })
    .order("month", { ascending: false });

  const { data: serviceTypes } = await supabase
    .from("fin_service_types")
    .select("*")
    .order("seq");

  return (
    <>
      <PageHeader
        title="Báo cáo tài chính"
        description="Tổng hợp doanh thu, chi phí, quỹ tiền, công nợ theo tháng"
      />
      <FinanceManager
        periods={periods ?? []}
        serviceTypes={serviceTypes ?? []}
        canEdit={canEdit}
        isOwner={staff.isOwner}
      />
    </>
  );
}
