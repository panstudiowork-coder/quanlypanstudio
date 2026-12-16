"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AlbumState = { error: string | null; ok: boolean };

function refresh(orderId: number) {
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/delivery");
}

function friendly(code: string | undefined, fallback: string): string {
  if (code === "23514") {
    return "Album online thì phải có link trước khi đánh dấu đã giao.";
  }
  if (code === "42501") {
    return "Bạn không có quyền sửa album của đơn này.";
  }
  return fallback;
}

export async function saveAlbum(
  _prev: AlbumState,
  formData: FormData,
): Promise<AlbumState> {
  const me = await requireStaff();
  const supabase = await createClient();

  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(orderId)) return { error: "Thiếu đơn hàng.", ok: false };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Chưa nhập tên album.", ok: false };

  const kind = String(formData.get("kind") ?? "online");
  if (!["online", "print"].includes(kind)) {
    return { error: "Loại album không hợp lệ.", ok: false };
  }

  const rawCount = String(formData.get("photo_count") ?? "").trim();
  const payload = {
    name,
    kind,
    link: String(formData.get("link") ?? "").trim() || null,
    access_code: String(formData.get("access_code") ?? "").trim() || null,
    photo_count: rawCount === "" ? null : Number(rawCount),
    expires_on: String(formData.get("expires_on") ?? "").trim() || null,
    note: String(formData.get("note") ?? "").trim() || null,
  };

  const rawId = String(formData.get("id") ?? "");
  const { error } = rawId
    ? await supabase.from("albums").update(payload).eq("id", Number(rawId))
    : await supabase
        .from("albums")
        .insert({ ...payload, order_id: orderId, created_by: me.id });

  if (error) {
    return { error: friendly(error.code, `Không lưu được album: ${error.message}`), ok: false };
  }

  refresh(orderId);
  return { error: null, ok: true };
}

export async function setAlbumDelivered(
  _prev: AlbumState,
  formData: FormData,
): Promise<AlbumState> {
  await requireStaff();
  const supabase = await createClient();

  const id = Number(formData.get("album_id"));
  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu album.", ok: false };

  const delivered = String(formData.get("delivered") ?? "") === "yes";

  const { error } = await supabase
    .from("albums")
    .update({ delivered_at: delivered ? new Date().toISOString() : null })
    .eq("id", id);

  if (error) {
    return { error: friendly(error.code, `Không ghi được: ${error.message}`), ok: false };
  }

  refresh(orderId);
  return { error: null, ok: true };
}

export async function removeAlbum(
  _prev: AlbumState,
  formData: FormData,
): Promise<AlbumState> {
  await requireStaff();
  const supabase = await createClient();

  const id = Number(formData.get("album_id"));
  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu album.", ok: false };

  const { error } = await supabase.from("albums").delete().eq("id", id);
  if (error) {
    return { error: friendly(error.code, `Không xoá được: ${error.message}`), ok: false };
  }

  refresh(orderId);
  return { error: null, ok: true };
}

export async function saveReview(
  _prev: AlbumState,
  formData: FormData,
): Promise<AlbumState> {
  const me = await requireStaff();
  const supabase = await createClient();

  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(orderId)) return { error: "Thiếu đơn hàng.", ok: false };

  const rating = Number(formData.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Chọn số sao từ 1 đến 5.", ok: false };
  }

  // Mỗi đơn chỉ có một đánh giá (ràng buộc unique), nên gửi lại là sửa.
  const { error } = await supabase.from("order_reviews").upsert(
    {
      order_id: orderId,
      rating,
      comment: String(formData.get("comment") ?? "").trim() || null,
      created_by: me.id,
    },
    { onConflict: "order_id" },
  );

  if (error) {
    return { error: friendly(error.code, `Không lưu được đánh giá: ${error.message}`), ok: false };
  }

  refresh(orderId);
  return { error: null, ok: true };
}
