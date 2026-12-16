"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type WardrobeState = { error: string | null; ok: boolean };

function money(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export async function saveItem(
  _prev: WardrobeState,
  formData: FormData,
): Promise<WardrobeState> {
  const staff = await requirePermission("wardrobe.edit");
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Chưa nhập tên bộ đồ.", ok: false };

  const payload = {
    name,
    category_id: Number(formData.get("category_id")) || null,
    size: String(formData.get("size") ?? "").trim() || null,
    color: String(formData.get("color") ?? "").trim() || null,
    buy_price: money(formData.get("buy_price")),
    rental_price: money(formData.get("rental_price")),
    is_active: formData.get("is_active") === "on",
    note: String(formData.get("note") ?? "").trim() || null,
  };

  const rawId = String(formData.get("id") ?? "");
  const { error } = rawId
    ? await supabase.from("wardrobe_items").update(payload).eq("id", Number(rawId))
    : await supabase
        .from("wardrobe_items")
        .insert({ ...payload, branch_id: staff.branchId, created_by: staff.id });

  if (error) return { error: `Không lưu được: ${error.message}`, ok: false };

  revalidatePath("/wardrobe");
  return { error: null, ok: true };
}

export async function createRental(
  _prev: WardrobeState,
  formData: FormData,
): Promise<WardrobeState> {
  const staff = await requirePermission("wardrobe.rent");
  const supabase = await createClient();

  const itemId = Number(formData.get("item_id"));
  if (!Number.isInteger(itemId)) return { error: "Thiếu bộ đồ.", ok: false };

  const takenOn = String(formData.get("taken_on") ?? "").trim();
  const dueOn = String(formData.get("due_on") ?? "").trim();
  if (!takenOn || !dueOn) return { error: "Chưa chọn ngày lấy và ngày trả.", ok: false };
  if (dueOn < takenOn) return { error: "Ngày trả phải sau ngày lấy.", ok: false };

  const { error } = await supabase.from("wardrobe_rentals").insert({
    item_id: itemId,
    customer_id: Number(formData.get("customer_id")) || null,
    order_id: Number(formData.get("order_id")) || null,
    taken_on: takenOn,
    due_on: dueOn,
    fee: money(formData.get("fee")),
    deposit: money(formData.get("deposit")),
    note: String(formData.get("note") ?? "").trim() || null,
    created_by: staff.id,
  });

  if (error) {
    // 23P01 là vi phạm ràng buộc loại trừ: bộ đồ đã có người đặt chồng ngày.
    return {
      error:
        error.code === "23P01"
          ? "Bộ đồ này đã có người đặt trong khoảng ngày đó. Chọn ngày khác hoặc bộ khác."
          : `Không ghi được lượt thuê: ${error.message}`,
      ok: false,
    };
  }

  revalidatePath("/wardrobe");
  return { error: null, ok: true };
}

export async function returnRental(
  _prev: WardrobeState,
  formData: FormData,
): Promise<WardrobeState> {
  await requirePermission("wardrobe.rent");
  const supabase = await createClient();

  const id = Number(formData.get("rental_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu lượt thuê.", ok: false };

  const when = String(formData.get("returned_on") ?? "").trim();
  const { error } = await supabase
    .from("wardrobe_rentals")
    .update({ returned_on: when || new Date().toISOString().slice(0, 10) })
    .eq("id", id);

  if (error) return { error: `Không ghi được ngày trả: ${error.message}`, ok: false };

  revalidatePath("/wardrobe");
  return { error: null, ok: true };
}
