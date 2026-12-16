"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type TaskState = { error: string | null; ok: boolean };

export async function saveTask(
  _prev: TaskState,
  formData: FormData,
): Promise<TaskState> {
  const rawId = String(formData.get("id") ?? "");
  const staff = await requirePermission(rawId ? "tasks.edit" : "tasks.create");
  const supabase = await createClient();

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Chưa nhập tên việc.", ok: false };

  const payload = {
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    order_id: Number(formData.get("order_id")) || null,
    assignee_id: Number(formData.get("assignee_id")) || null,
    priority: String(formData.get("priority") ?? "normal"),
    due_on: String(formData.get("due_on") ?? "").trim() || null,
  };

  const { error } = rawId
    ? await supabase.from("tasks").update(payload).eq("id", Number(rawId))
    : await supabase
        .from("tasks")
        .insert({ ...payload, branch_id: staff.branchId, created_by: staff.id });

  if (error) return { error: `Không lưu được việc: ${error.message}`, ok: false };

  revalidatePath("/tasks");
  return { error: null, ok: true };
}

export async function setTaskStatus(
  _prev: TaskState,
  formData: FormData,
): Promise<TaskState> {
  const staff = await getCurrentStaff();
  if (!staff) return { error: "Phiên đăng nhập đã hết hạn.", ok: false };

  const supabase = await createClient();
  const id = Number(formData.get("task_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu mã việc.", ok: false };

  const status = String(formData.get("status") ?? "");
  if (!["todo", "doing", "done", "cancelled"].includes(status)) {
    return { error: "Trạng thái không hợp lệ.", ok: false };
  }

  // Ràng buộc tasks_done_consistent buộc done_at và status đi cùng nhau,
  // đặt một cái mà quên cái kia là cả lệnh bị từ chối.
  const { error } = await supabase
    .from("tasks")
    .update({
      status,
      done_at: status === "done" ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (error) {
    return {
      error:
        error.code === "42501"
          ? error.message
          : `Không đổi được trạng thái: ${error.message}`,
      ok: false,
    };
  }

  revalidatePath("/tasks");
  return { error: null, ok: true };
}

export async function removeTask(
  _prev: TaskState,
  formData: FormData,
): Promise<TaskState> {
  const staff = await getCurrentStaff();
  if (!staff) return { error: "Phiên đăng nhập đã hết hạn.", ok: false };

  const supabase = await createClient();
  const id = Number(formData.get("task_id"));
  if (!Number.isInteger(id)) return { error: "Thiếu mã việc.", ok: false };

  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return { error: `Không xoá được: ${error.message}`, ok: false };

  revalidatePath("/tasks");
  return { error: null, ok: true };
}
