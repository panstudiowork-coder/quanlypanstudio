"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AttendanceState = { error: string | null; ok: boolean };

const STATUSES = ["present", "half_day", "leave", "absent"] as const;

export async function setAttendance(
  _prev: AttendanceState,
  formData: FormData,
): Promise<AttendanceState> {
  const me = await requirePermission("attendance.edit");
  const supabase = await createClient();

  const staffId = Number(formData.get("staff_id"));
  const workDate = String(formData.get("work_date") ?? "").trim();
  const status = String(formData.get("status") ?? "");

  if (!Number.isInteger(staffId) || !workDate) {
    return { error: "Thiếu nhân viên hoặc ngày.", ok: false };
  }
  if (!(STATUSES as readonly string[]).includes(status)) {
    return { error: "Trạng thái chấm công không hợp lệ.", ok: false };
  }

  // Một người một ngày chỉ có một dòng (ràng buộc unique), nên bấm lại là
  // sửa dòng cũ chứ không thêm dòng mới.
  const { error } = await supabase
    .from("attendance")
    .upsert(
      { staff_id: staffId, work_date: workDate, status, created_by: me.id },
      { onConflict: "staff_id,work_date" },
    );

  if (error) return { error: `Không chấm công được: ${error.message}`, ok: false };

  revalidatePath("/attendance");
  return { error: null, ok: true };
}

export async function clearAttendance(
  _prev: AttendanceState,
  formData: FormData,
): Promise<AttendanceState> {
  await requirePermission("attendance.edit");
  const supabase = await createClient();

  const staffId = Number(formData.get("staff_id"));
  const workDate = String(formData.get("work_date") ?? "").trim();
  if (!Number.isInteger(staffId) || !workDate) {
    return { error: "Thiếu nhân viên hoặc ngày.", ok: false };
  }

  const { error } = await supabase
    .from("attendance")
    .delete()
    .eq("staff_id", staffId)
    .eq("work_date", workDate);

  if (error) return { error: `Không xoá được: ${error.message}`, ok: false };

  revalidatePath("/attendance");
  return { error: null, ok: true };
}
