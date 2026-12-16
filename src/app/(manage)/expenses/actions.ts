"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ExpenseFormState = { error: string | null; ok: boolean };

function readMoney(value: FormDataEntryValue | null): number {
  const n = Number(String(value ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export async function createExpense(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const staff = await requirePermission("expenses.create");
  const supabase = await createClient();

  const description = String(formData.get("description") ?? "").trim();
  if (!description) return { error: "Chưa nhập nội dung chi.", ok: false };

  const amount = readMoney(formData.get("amount"));
  if (amount <= 0) return { error: "Số tiền phải lớn hơn 0.", ok: false };

  // Một khoản chi ra từ đúng một nơi: quỹ cửa hàng hoặc ví cá nhân người chi.
  // Ràng buộc expenses_has_one_source bắt buộc như vậy.
  const source = String(formData.get("source") ?? "");
  const fromPersonal = source === "personal";
  const accountId = fromPersonal ? null : Number(source);
  if (!fromPersonal && !Number.isInteger(accountId)) {
    return { error: "Chưa chọn nơi chi tiền.", ok: false };
  }

  const groupId = Number(formData.get("group_id")) || null;
  const categoryId = Number(formData.get("category_id")) || null;
  const spentOn = String(formData.get("spent_on") ?? "").trim();

  const { error } = await supabase.from("expenses").insert({
    branch_id: staff.branchId,
    group_id: groupId,
    category_id: categoryId,
    description,
    amount,
    source_fund: String(formData.get("source_fund") ?? "cash"),
    wallet_account_id: accountId,
    staff_id: fromPersonal ? staff.id : null,
    spent_on: spentOn || new Date().toISOString().slice(0, 10),
    created_by: staff.id,
  });

  if (error) {
    return { error: `Không ghi được khoản chi: ${error.message}`, ok: false };
  }

  revalidatePath("/expenses");
  return { error: null, ok: true };
}

export async function decideExpense(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const staff = await requirePermission("expenses.approve");
  const supabase = await createClient();

  const id = Number(formData.get("expense_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu mã khoản chi.", ok: false };

  const approve = String(formData.get("decision")) === "approve";

  // Chặn tự duyệt ngay tại đây chứ không chỉ trông vào policy: báo lỗi rõ
  // ràng hơn nhiều so với một dòng cập nhật trả về 0 bản ghi.
  if (approve && !staff.isOwner) {
    const { data: row } = await supabase
      .from("expenses")
      .select("created_by, staff_id")
      .eq("id", id)
      .maybeSingle();
    if (row && (row.created_by === staff.id || row.staff_id === staff.id)) {
      return {
        error: "Khoản chi của chính bạn phải để người khác duyệt.",
        ok: false,
      };
    }
  }

  const { error } = await supabase
    .from("expenses")
    .update(
      approve
        ? { status: "approved", approved_by: staff.id, approved_at: new Date().toISOString() }
        : { status: "rejected", approved_by: null, approved_at: null },
    )
    .eq("id", id);

  if (error) {
    // 23514 là vi phạm CHECK: guard số dư quỹ trả về lỗi dạng này, và câu
    // chữ trong đó đã đủ rõ cho người dùng nên giữ nguyên.
    return {
      error:
        error.code === "23514"
          ? error.message
          : `Không cập nhật được khoản chi: ${error.message}`,
      ok: false,
    };
  }

  revalidatePath("/expenses");
  revalidatePath("/wallet");
  return { error: null, ok: true };
}

export async function removeExpense(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const staff = await getCurrentStaff();
  if (!staff) return { error: "Phiên đăng nhập đã hết hạn.", ok: false };

  const supabase = await createClient();
  const id = Number(formData.get("expense_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu mã khoản chi.", ok: false };

  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: `Không xoá được: ${error.message}`, ok: false };

  revalidatePath("/expenses");
  revalidatePath("/wallet");
  return { error: null, ok: true };
}
