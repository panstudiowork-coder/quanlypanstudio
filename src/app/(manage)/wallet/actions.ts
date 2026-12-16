"use server";

import { revalidatePath } from "next/cache";
import { requireStaff, can, type CurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TX_KINDS, KIND_LABEL, KIND_PERMISSION, type TxKind } from "./kinds";

export type WalletFormState = { error: string | null; ok: boolean };

/**
 * Giao dịch giữa hai người thì bên nhận xác nhận, nên để chờ duyệt. Còn giao
 * dịch của quỹ do chính người có thẩm quyền tạo ra thì không có bên thứ hai
 * nào để xác nhận, bắt duyệt lại chỉ thêm một cú bấm vô nghĩa.
 */
function autoApproves(kind: TxKind, staff: CurrentStaff): boolean {
  if (kind === "staff_to_staff" || kind === "staff_to_account") return false;
  return staff.isOwner || can(staff, "wallet.company.approve");
}

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function refresh() {
  revalidatePath("/wallet");
  revalidatePath("/");
}

export async function createWalletTransaction(
  _prev: WalletFormState,
  formData: FormData,
): Promise<WalletFormState> {
  const staff = await requireStaff();
  const supabase = await createClient();

  const kind = String(formData.get("kind") ?? "") as TxKind;
  if (!TX_KINDS.includes(kind)) {
    return { error: "Loại giao dịch không hợp lệ.", ok: false };
  }
  if (!can(staff, KIND_PERMISSION[kind])) {
    return { error: `Bạn không có quyền ${KIND_LABEL[kind].toLowerCase()}.`, ok: false };
  }

  const amount = toNumber(formData.get("amount"));
  if (!amount || amount <= 0) {
    return { error: "Số tiền phải lớn hơn 0.", ok: false };
  }

  const method = String(formData.get("method") ?? "cash");
  if (method !== "cash" && method !== "transfer") {
    return { error: "Hình thức không hợp lệ.", ok: false };
  }

  const accountId = toNumber(formData.get("account_id"));
  const staffId = toNumber(formData.get("staff_id"));

  // Mỗi loại có đúng hai đầu, ràng buộc wallet_tx_endpoints_valid dưới
  // database cũng kiểm lại, nhưng chặn ở đây mới báo được câu dễ hiểu.
  const endpoints: Record<string, number | null> = {
    from_staff_id: null,
    to_staff_id: null,
    from_account_id: null,
    to_account_id: null,
  };

  switch (kind) {
    case "staff_to_account":
      if (!accountId) return { error: "Hãy chọn quỹ nhận tiền.", ok: false };
      endpoints.from_staff_id = staff.id;
      endpoints.to_account_id = accountId;
      break;
    case "staff_to_staff":
      if (!staffId) return { error: "Hãy chọn người nhận.", ok: false };
      if (staffId === staff.id) {
        return { error: "Không thể chuyển tiền cho chính mình.", ok: false };
      }
      endpoints.from_staff_id = staff.id;
      endpoints.to_staff_id = staffId;
      break;
    case "account_to_staff":
      if (!accountId) return { error: "Hãy chọn quỹ chi tiền.", ok: false };
      if (!staffId) return { error: "Hãy chọn người nhận.", ok: false };
      endpoints.from_account_id = accountId;
      endpoints.to_staff_id = staffId;
      break;
    case "account_deposit":
      if (!accountId) return { error: "Hãy chọn quỹ nhận tiền.", ok: false };
      endpoints.to_account_id = accountId;
      break;
    case "profit_withdraw":
      if (!accountId) return { error: "Hãy chọn quỹ rút tiền.", ok: false };
      endpoints.from_account_id = accountId;
      break;
  }

  const approved = autoApproves(kind, staff);
  const now = new Date().toISOString();

  const { error } = await supabase.from("wallet_transactions").insert({
    kind,
    amount,
    ...endpoints,
    source_fund: method,
    delivery_method: method,
    status: approved ? "approved" : "pending",
    approved_by: approved ? staff.id : null,
    approved_at: approved ? now : null,
    occurred_on:
      String(formData.get("occurred_on") ?? "").trim() || now.slice(0, 10),
    note: String(formData.get("note") ?? "").trim() || null,
    created_by: staff.id,
  });

  if (error) {
    // 23514 là check_violation, mã mà trigger chặn số dư dùng. Câu nó trả
    // về đã là tiếng Việt đọc được nên hiện nguyên văn; so chuỗi thì hụt
    // ngay khi câu đổi, ví dụ lời nhắn về quỹ bắt đầu bằng tên quỹ.
    const message =
      error.code === "23514"
        ? error.message
        : `Không tạo được giao dịch: ${error.message}`;
    return { error: message, ok: false };
  }

  refresh();
  return { error: null, ok: true };
}

export async function approveTransaction(formData: FormData): Promise<void> {
  const staff = await requireStaff();
  const supabase = await createClient();
  const id = toNumber(formData.get("id"));
  if (!id) return;

  const { data: tx } = await supabase
    .from("wallet_transactions")
    .select("created_by, from_staff_id")
    .eq("id", id)
    .maybeSingle();
  if (!tx) return;

  // Chặn tự duyệt ở đây nữa, không chỉ trông vào policy: nút ẩn thì bỏ qua
  // được, còn update bị RLS chặn thì trả về 0 dòng mà không báo gì.
  if (
    !staff.isOwner &&
    (tx.created_by === staff.id || tx.from_staff_id === staff.id)
  ) {
    return;
  }

  // Ràng buộc wallet_tx_approved_consistent bắt approved_at phải có khi
  // status = 'approved', nên hai cột này luôn đi cùng nhau.
  await supabase
    .from("wallet_transactions")
    .update({
      status: "approved",
      approved_by: staff.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending");

  refresh();
}

export async function rejectTransaction(
  _prev: WalletFormState,
  formData: FormData,
): Promise<WalletFormState> {
  await requireStaff();
  const supabase = await createClient();

  const id = toNumber(formData.get("id"));
  const reason = String(formData.get("reject_reason") ?? "").trim();
  if (!id) return { error: "Thiếu mã giao dịch.", ok: false };
  // Ràng buộc wallet_tx_reject_needs_reason đòi lý do, chặn sớm cho rõ nghĩa.
  if (!reason) return { error: "Phải ghi lý do từ chối.", ok: false };

  const { error } = await supabase
    .from("wallet_transactions")
    .update({ status: "rejected", reject_reason: reason })
    .eq("id", id)
    .eq("status", "pending");

  if (error) return { error: `Không từ chối được: ${error.message}`, ok: false };

  refresh();
  return { error: null, ok: true };
}
