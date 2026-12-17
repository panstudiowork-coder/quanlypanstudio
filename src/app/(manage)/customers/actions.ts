"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type CustomerFormState = { error: string | null; ok: boolean };

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export async function saveCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const id = toNumber(formData.get("id"));
  const staff = await requirePermission(id ? "customers.edit" : "customers.create");
  const supabase = await createClient();

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName) return { error: "Tên khách không được để trống.", ok: false };

  const referrerId = toNumber(formData.get("referrer_id"));
  // Ràng buộc customers_not_own_referrer cũng chặn, nhưng chặn sớm thì câu
  // thông báo dễ hiểu hơn lỗi của Postgres.
  if (id && referrerId === id) {
    return { error: "Khách không thể tự giới thiệu chính mình.", ok: false };
  }

  const payload = {
    full_name: fullName,
    phone: String(formData.get("phone") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim().toLowerCase() || null,
    address: String(formData.get("address") ?? "").trim() || null,
    birthday: String(formData.get("birthday") ?? "").trim() || null,
    channel_id: toNumber(formData.get("channel_id")),
    source_id: toNumber(formData.get("source_id")),
    referrer_id: referrerId,
    note: String(formData.get("note") ?? "").trim() || null,
  };

  if (id) {
    const { error } = await supabase.from("customers").update(payload).eq("id", id);
    if (error) return { error: `Không lưu được: ${error.message}`, ok: false };
    revalidatePath(`/customers/${id}`);
  } else {
    // Mã khách do trigger customers_assign_code sinh.
    const { error } = await supabase
      .from("customers")
      .insert({ ...payload, branch_id: staff.branchId, created_by: staff.id });
    if (error) return { error: `Không thêm được: ${error.message}`, ok: false };
  }

  revalidatePath("/customers");
  return { error: null, ok: true };
}

// =====================================================================
// Xoá khách hàng
// =====================================================================

export async function deleteCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requirePermission("customers.delete");
  const supabase = await createClient();

  const customerId = toNumber(formData.get("customer_id"));
  if (!customerId) return { error: "Thiếu mã khách hàng.", ok: false };

  // Kiểm tra xem khách có đơn hàng nào không — khoá ngoại ON DELETE RESTRICT
  // sẽ chặn, nhưng chặn sớm thì thông báo dễ hiểu hơn.
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", customerId);

  if (count && count > 0) {
    return {
      error: `Khách này đang có ${count} đơn hàng. Phải xoá hết đơn hàng trước mới xoá được khách.`,
      ok: false,
    };
  }

  const { error } = await supabase
    .from("customers")
    .delete()
    .eq("id", customerId);

  if (error) {
    return { error: `Không xoá được: ${error.message}`, ok: false };
  }

  revalidatePath("/customers");
  return { error: null, ok: true };
}
