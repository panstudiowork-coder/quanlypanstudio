"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type NoticeState = { error: string | null; ok: boolean };

export async function saveNotice(
  _prev: NoticeState,
  formData: FormData,
): Promise<NoticeState> {
  const me = await requirePermission("announcements.edit");
  const supabase = await createClient();

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Chưa nhập tiêu đề thông báo.", ok: false };

  const payload = {
    title,
    body: String(formData.get("body") ?? "").trim() || null,
    is_pinned: formData.get("is_pinned") === "on",
  };

  const rawId = String(formData.get("id") ?? "");
  const { error } = rawId
    ? await supabase.from("announcements").update(payload).eq("id", Number(rawId))
    : await supabase.from("announcements").insert({ ...payload, created_by: me.id });

  if (error) return { error: `Không đăng được: ${error.message}`, ok: false };

  revalidatePath("/notices");
  revalidatePath("/");
  return { error: null, ok: true };
}

export async function removeNotice(
  _prev: NoticeState,
  formData: FormData,
): Promise<NoticeState> {
  await requirePermission("announcements.edit");
  const supabase = await createClient();

  const id = Number(formData.get("notice_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu thông báo.", ok: false };

  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return { error: `Không xoá được: ${error.message}`, ok: false };

  revalidatePath("/notices");
  revalidatePath("/");
  return { error: null, ok: true };
}

export async function markNoticeRead(
  _prev: NoticeState,
  formData: FormData,
): Promise<NoticeState> {
  const me = await requireStaff();
  const supabase = await createClient();

  const id = Number(formData.get("notice_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu thông báo.", ok: false };

  // Bấm lại thì vẫn là một dòng, nhờ khoá chính (announcement_id, staff_id).
  const { error } = await supabase
    .from("announcement_reads")
    .upsert(
      { announcement_id: id, staff_id: me.id },
      { onConflict: "announcement_id,staff_id" },
    );

  if (error) return { error: `Không đánh dấu được: ${error.message}`, ok: false };

  revalidatePath("/notices");
  revalidatePath("/");
  return { error: null, ok: true };
}
