"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type StaffFormState = { error: string | null; ok: boolean };

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function refresh() {
  revalidatePath("/staff");
  // Form tạo đơn và ví đều đọc danh sách nhân viên.
  revalidatePath("/orders/new");
  revalidatePath("/wallet");
}

export async function saveStaff(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const id = toNumber(formData.get("id"));
  const staff = await requirePermission(id ? "staff.edit" : "staff.create");
  const supabase = await createClient();

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName) return { error: "Họ tên không được để trống.", ok: false };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!id && !email) {
    return {
      error: "Cần email để nhân viên đăng ký tài khoản và được nhận diện.",
      ok: false,
    };
  }
  if (email && !email.includes("@")) {
    return { error: "Email không hợp lệ.", ok: false };
  }

  const baseSalary = toNumber(formData.get("base_salary")) ?? 0;
  if (baseSalary < 0) return { error: "Lương cứng không được âm.", ok: false };

  const payload = {
    full_name: fullName,
    email: email || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    branch_id: toNumber(formData.get("branch_id")) ?? staff.branchId,
    department_id: toNumber(formData.get("department_id")),
    role_id: toNumber(formData.get("role_id")),
    level_id: toNumber(formData.get("level_id")),
    base_salary: baseSalary,
    hired_on: String(formData.get("hired_on") ?? "").trim() || null,
  };

  if (id) {
    const { error } = await supabase.from("staff").update(payload).eq("id", id);
    if (error) return { error: `Không lưu được: ${error.message}`, ok: false };
  } else {
    // Mã nhân viên do trigger staff_assign_code sinh. user_id để trống, nó
    // được gắn khi người này tự đăng ký bằng đúng email trên.
    const { error } = await supabase.from("staff").insert(payload);
    if (error) {
      const message = error.message.includes("staff_email")
        ? `Email ${email} đã có hồ sơ nhân viên.`
        : `Không thêm được: ${error.message}`;
      return { error: message, ok: false };
    }
  }

  refresh();
  return { error: null, ok: true };
}

export async function toggleStaffActive(formData: FormData): Promise<void> {
  const me = await requirePermission("staff.edit");
  const supabase = await createClient();

  const id = toNumber(formData.get("id"));
  const active = String(formData.get("active")) === "true";
  if (!id || id === me.id) return; // không tự khoá chính mình

  // Nghỉ việc thì ẩn đi chứ không xoá: đơn hàng, phân công và giao dịch ví cũ
  // đều trỏ tới hồ sơ này.
  await supabase.from("staff").update({ is_active: active }).eq("id", id);
  refresh();
}
