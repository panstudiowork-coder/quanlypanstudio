"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type DocState = { error: string | null; ok: boolean };

export async function saveDocument(
  _prev: DocState,
  formData: FormData,
): Promise<DocState> {
  const me = await requirePermission("documents.edit");
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Chưa nhập tên tài liệu.", ok: false };

  const payload = {
    name,
    category_id: Number(formData.get("category_id")) || null,
    link: String(formData.get("link") ?? "").trim() || null,
    signed_on: String(formData.get("signed_on") ?? "").trim() || null,
    note: String(formData.get("note") ?? "").trim() || null,
  };

  const rawId = String(formData.get("id") ?? "");
  const { error } = rawId
    ? await supabase.from("documents").update(payload).eq("id", Number(rawId))
    : await supabase.from("documents").insert({ ...payload, created_by: me.id });

  if (error) return { error: `Không lưu được: ${error.message}`, ok: false };

  revalidatePath("/documents");
  return { error: null, ok: true };
}

export async function removeDocument(
  _prev: DocState,
  formData: FormData,
): Promise<DocState> {
  await requirePermission("documents.edit");
  const supabase = await createClient();

  const id = Number(formData.get("doc_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu tài liệu.", ok: false };

  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) return { error: `Không xoá được: ${error.message}`, ok: false };

  revalidatePath("/documents");
  return { error: null, ok: true };
}
