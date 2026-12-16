"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type PayrollState = { error: string | null; ok: boolean; info?: string };

function money(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export async function createPeriod(
  _prev: PayrollState,
  formData: FormData,
): Promise<PayrollState> {
  const me = await requirePermission("payroll.edit");
  const supabase = await createClient();

  const month = String(formData.get("month") ?? "").trim();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return { error: "Chọn tháng chưa đúng.", ok: false };
  }

  const { error } = await supabase
    .from("payroll_periods")
    .insert({ period_month: `${month}-01`, created_by: me.id });

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Tháng này đã có kỳ lương rồi."
          : `Không mở được kỳ lương: ${error.message}`,
      ok: false,
    };
  }

  revalidatePath("/payroll");
  return { error: null, ok: true };
}

export async function rebuildPeriod(
  _prev: PayrollState,
  formData: FormData,
): Promise<PayrollState> {
  await requirePermission("payroll.edit");
  const supabase = await createClient();

  const id = Number(formData.get("period_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu kỳ lương.", ok: false };

  const { data, error } = await supabase.rpc("build_payroll", { p_period_id: id });
  if (error) return { error: error.message, ok: false };

  revalidatePath("/payroll");
  return { error: null, ok: true, info: `Đã tính lại ${data ?? 0} dòng lương.` };
}

export async function saveLine(
  _prev: PayrollState,
  formData: FormData,
): Promise<PayrollState> {
  await requirePermission("payroll.edit");
  const supabase = await createClient();

  const id = Number(formData.get("line_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu dòng lương.", ok: false };

  const { error } = await supabase
    .from("payroll_lines")
    .update({
      allowance: money(formData.get("allowance")),
      deduction: money(formData.get("deduction")),
      note: String(formData.get("note") ?? "").trim() || null,
    })
    .eq("id", id);

  if (error) return { error: error.message, ok: false };

  revalidatePath("/payroll");
  return { error: null, ok: true };
}

export async function setPeriodStatus(
  _prev: PayrollState,
  formData: FormData,
): Promise<PayrollState> {
  // Chốt và mở lại kỳ là quyền riêng, không gộp vào payroll.edit.
  await requirePermission("payroll.approve");
  const supabase = await createClient();

  const id = Number(formData.get("period_id"));
  const status = String(formData.get("status") ?? "");
  if (!Number.isInteger(id)) return { error: "Thiếu kỳ lương.", ok: false };
  if (!["draft", "approved", "paid"].includes(status)) {
    return { error: "Trạng thái không hợp lệ.", ok: false };
  }

  const { error } = await supabase
    .from("payroll_periods")
    .update({ status })
    .eq("id", id);

  if (error) return { error: error.message, ok: false };

  revalidatePath("/payroll");
  return { error: null, ok: true };
}
