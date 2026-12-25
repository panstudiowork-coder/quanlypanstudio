"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LOOKUPS, LOOKUP_USAGE, isLookupTable, ALL_PERMISSIONS } from "./config";

export type SettingsState = { error: string | null; ok: boolean };

/** 23503: vi phạm khoá ngoại — bản ghi đang được nơi khác dùng. */
function friendly(message: string, code?: string): string {
  if (code === "23503") {
    return "Mục này đang được dùng ở nơi khác nên không xoá được. Hãy tắt nó đi thay vì xoá.";
  }
  if (code === "23505") return "Tên này đã có rồi.";
  return message;
}

export async function saveLookup(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  await requirePermission("settings.edit");

  // Tên bảng đi từ trình duyệt lên nên phải tra danh sách trắng trước khi
  // đụng tới CSDL; không có bước này thì người dùng trỏ sang bảng nào cũng được.
  const table = String(formData.get("table") ?? "");
  if (!isLookupTable(table)) return { error: "Danh mục không hợp lệ.", ok: false };

  const spec = LOOKUPS[table];
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Chưa nhập tên.", ok: false };

  const payload: Record<string, unknown> = { name };

  if (spec.sort) payload.sort_order = Number(formData.get("sort_order")) || 0;
  if (spec.active) payload.is_active = formData.get("is_active") === "on";

  if ("extra" in spec && spec.extra === "multiplier") {
    const m = Number(String(formData.get("multiplier") ?? "").replace(",", "."));
    if (!Number.isFinite(m) || m < 0) {
      return { error: "Hệ số phải là số không âm.", ok: false };
    }
    payload.commission_multiplier = m;
  }
  if ("extra" in spec && spec.extra === "group") {
    payload.group_id = Number(formData.get("group_id")) || null;
  }
  if ("extra" in spec && spec.extra === "description") {
    payload.description = String(formData.get("description") ?? "").trim() || null;
  }

  // order_statuses cần code (NOT NULL UNIQUE) khi tạo mới
  if (table === "order_statuses" && !formData.get("id")) {
    payload.code = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      || `status_${Date.now()}`;
  }

  const supabase = await createClient();
  const rawId = String(formData.get("id") ?? "");
  const { error } = rawId
    ? await supabase.from(table).update(payload).eq("id", Number(rawId))
    : await supabase.from(table).insert(payload);

  if (error) return { error: friendly(error.message, error.code), ok: false };

  revalidatePath("/settings");
  revalidatePath("/orders");
  return { error: null, ok: true };
}

/**
 * Xoá theo hai nhịp.
 *
 * Mọi khoá ngoại trỏ tới bảng danh mục đều là ON DELETE SET NULL, nên không
 * thao tác xoá nào bị CSDL chặn: bấm một cái là mục biến mất khỏi mọi khách,
 * mọi đơn, không báo gì. Nhịp đầu chỉ đếm và kể ra, nhịp sau mới xoá thật.
 */
export async function removeLookup(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  await requirePermission("settings.edit");

  const table = String(formData.get("table") ?? "");
  if (!isLookupTable(table)) return { error: "Danh mục không hợp lệ.", ok: false };

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Thiếu mã mục.", ok: false };

  const supabase = await createClient();

  if (formData.get("confirm") !== "yes") {
    const parts: string[] = [];
    for (const use of LOOKUP_USAGE[table]) {
      const { count } = await supabase
        .from(use.table)
        .select("id", { count: "exact", head: true })
        .eq(use.column, id);
      if (count && count > 0) parts.push(`${count} ${use.label}`);
    }
    return {
      error:
        parts.length > 0
          ? `Đang dùng ở ${parts.join(", ")}. Xoá thì các mục đó bị bỏ trống ô này, dữ liệu khác giữ nguyên. Bấm lần nữa để xoá.`
          : "Bấm lần nữa để xoá hẳn.",
      ok: false,
    };
  }

  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return { error: friendly(error.message, error.code), ok: false };

  revalidatePath("/settings");
  return { error: null, ok: true };
}

export async function saveRole(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  // Vai trò quyết định ai làm được gì, nên chỉ chủ studio sửa, đúng như
  // policy roles_update đã quy định.
  const staff = await getCurrentStaff();
  if (!staff) return { error: "Phiên đăng nhập đã hết hạn.", ok: false };
  if (!staff.isOwner) {
    return { error: "Chỉ chủ studio mới sửa được vai trò.", ok: false };
  }

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Chưa nhập tên vai trò.", ok: false };

  const checked = ALL_PERMISSIONS.filter((p) => formData.get(`perm:${p}`) === "on");

  const supabase = await createClient();
  const rawId = String(formData.get("id") ?? "");

  let permissions = checked;
  if (rawId) {
    // Giữ lại quyền mà giao diện chưa biết tới. Nếu sau này thêm quyền mới
    // bằng SQL mà quên cập nhật danh sách ở config, một lần bấm Lưu không
    // liên quan cũng sẽ xoá sạch quyền đó khỏi vai trò.
    const { data: current } = await supabase
      .from("roles")
      .select("permissions")
      .eq("id", Number(rawId))
      .maybeSingle();
    const unknown = ((current?.permissions as string[] | null) ?? []).filter(
      (p) => !ALL_PERMISSIONS.includes(p),
    );
    permissions = [...checked, ...unknown];
  }

  const payload = {
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    permissions,
  };

  const { error } = rawId
    ? await supabase.from("roles").update(payload).eq("id", Number(rawId))
    : await supabase.from("roles").insert(payload);

  if (error) return { error: friendly(error.message, error.code), ok: false };

  revalidatePath("/settings");
  return { error: null, ok: true };
}
