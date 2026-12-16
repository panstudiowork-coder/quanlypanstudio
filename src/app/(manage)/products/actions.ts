"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ProductFormState = { error: string | null; ok: boolean };

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function refresh() {
  revalidatePath("/products");
  // Form tạo đơn đọc danh mục này nên phải làm mới theo.
  revalidatePath("/orders/new");
}

export async function saveProduct(
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const id = toNumber(formData.get("id"));
  // Sửa và thêm là hai quyền khác nhau.
  const staff = await requirePermission(id ? "products.edit" : "products.create");
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Tên sản phẩm không được để trống.", ok: false };

  const price = toNumber(formData.get("price")) ?? 0;
  const commission = toNumber(formData.get("commission_rate")) ?? 0;
  const vat = toNumber(formData.get("vat_rate")) ?? 0;
  const pit = toNumber(formData.get("pit_rate")) ?? 0;

  if (price < 0) return { error: "Giá bán không được âm.", ok: false };
  for (const [label, value] of [
    ["Tỷ lệ hoa hồng", commission],
    ["Thuế VAT", vat],
    ["Thuế TNCN", pit],
  ] as const) {
    if (value < 0 || value > 100) {
      return { error: `${label} phải nằm trong khoảng 0–100%.`, ok: false };
    }
  }

  const payload = {
    name,
    group_id: toNumber(formData.get("group_id")),
    price,
    commission_rate: commission,
    vat_rate: vat,
    pit_rate: pit,
    branch_id: staff.branchId,
  };

  if (id) {
    const { error } = await supabase.from("products").update(payload).eq("id", id);
    if (error) return { error: `Không lưu được: ${error.message}`, ok: false };
  } else {
    // Để trống code thì trigger products_assign_code tự sinh SP0001.
    const code = String(formData.get("code") ?? "").trim();
    const { error } = await supabase
      .from("products")
      .insert({ ...payload, ...(code ? { code } : {}) });
    if (error) {
      const message = error.message.includes("products_code_key")
        ? `Mã "${code}" đã có sản phẩm khác dùng rồi.`
        : `Không thêm được: ${error.message}`;
      return { error: message, ok: false };
    }
  }

  refresh();
  return { error: null, ok: true };
}

export async function toggleProductActive(formData: FormData): Promise<void> {
  await requirePermission("products.edit");
  const supabase = await createClient();

  const id = toNumber(formData.get("id"));
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  // Ẩn thay vì xoá: đơn hàng cũ vẫn trỏ tới sản phẩm này, xoá đi là mất
  // liên kết lịch sử.
  await supabase.from("products").update({ is_active: active }).eq("id", id);
  refresh();
}

export async function createProductGroup(
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requirePermission("settings.edit");
  const supabase = await createClient();

  const name = String(formData.get("group_name") ?? "").trim();
  if (!name) return { error: "Tên nhóm không được để trống.", ok: false };

  const { error } = await supabase.from("product_groups").insert({ name });
  if (error) {
    const message = error.message.includes("product_groups_name_key")
      ? `Đã có nhóm tên "${name}".`
      : `Không tạo được nhóm: ${error.message}`;
    return { error: message, ok: false };
  }

  refresh();
  return { error: null, ok: true };
}
