"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Plus, X, Pencil, Trash2 } from "lucide-react";
import { saveTask, setTaskStatus, removeTask } from "./actions";
import type { TaskState } from "./actions";
import { formatDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type TaskRow = {
  id: number;
  code: string;
  title: string;
  description: string | null;
  orderId: number | null;
  orderCode: string | null;
  assigneeId: number | null;
  assigneeName: string | null;
  status: "todo" | "doing" | "done" | "cancelled";
  priority: "low" | "normal" | "high";
  dueOn: string | null;
  createdById: number | null;
};

export type Option = { id: number; name: string };

const EMPTY: TaskState = { error: null, ok: false };

const STATUS_LABEL = {
  todo: "Chưa làm",
  doing: "Đang làm",
  done: "Xong",
  cancelled: "Bỏ",
} as const;

const STATUS_STYLE = {
  todo: "bg-bg text-ink-soft",
  doing: "bg-brand-soft text-brand",
  done: "bg-ok-soft text-ok",
  cancelled: "bg-bg text-ink-muted line-through",
} as const;

const PRIORITY_LABEL = { low: "Thấp", normal: "Thường", high: "Gấp" } as const;

const NEXT_STATUS: Record<TaskRow["status"], TaskRow["status"][]> = {
  todo: ["doing", "done", "cancelled"],
  doing: ["done", "todo", "cancelled"],
  done: ["doing"],
  cancelled: ["todo"],
};

function StatusButtons({ task }: { task: TaskRow }) {
  const [state, action, pending] = useActionState(setTaskStatus, EMPTY);
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {NEXT_STATUS[task.status].map((s) => (
          <form key={s} action={action}>
            <input type="hidden" name="task_id" value={task.id} />
            <input type="hidden" name="status" value={s} />
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-bg px-2 py-1 text-xs text-ink-soft transition hover:text-ink disabled:opacity-50"
            >
              {STATUS_LABEL[s]}
            </button>
          </form>
        ))}
      </div>
      {state.error && (
        <p className="max-w-xs text-end text-xs text-danger">{state.error}</p>
      )}
    </div>
  );
}

function DeleteTask({ id }: { id: number }) {
  const [state, action, pending] = useActionState(removeTask, EMPTY);
  return (
    <form action={action}>
      <input type="hidden" name="task_id" value={id} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Xoá việc"
        title={state.error ?? "Xoá"}
        className={`rounded-lg p-1.5 transition disabled:opacity-50 ${
          state.error ? "text-danger" : "text-ink-muted hover:bg-danger-soft hover:text-danger"
        }`}
      >
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}

export function TaskBoard({
  tasks,
  staffList,
  orders,
  canCreate,
  canEdit,
  myStaffId,
  today,
}: {
  tasks: TaskRow[];
  staffList: Option[];
  orders: Option[];
  canCreate: boolean;
  canEdit: boolean;
  myStaffId: number;
  today: string;
}) {
  const [state, action, pending] = useActionState(saveTask, EMPTY);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const [open, setOpen] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  const shown = onlyMine ? tasks.filter((t) => t.assigneeId === myStaffId) : tasks;
  const active = shown.filter((t) => t.status === "todo" || t.status === "doing");
  const closed = shown.filter((t) => t.status === "done" || t.status === "cancelled");

  const showForm = canCreate && (open || editing !== null);

  const renderTask = (t: TaskRow) => {
    const overdue =
      t.dueOn !== null && t.dueOn < today && (t.status === "todo" || t.status === "doing");
    return (
      <li key={t.id} className="px-5 py-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-ink">{t.title}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[t.status]}`}>
                {STATUS_LABEL[t.status]}
              </span>
              {t.priority === "high" && (
                <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">
                  Gấp
                </span>
              )}
            </p>
            {t.description && (
              <p className="mt-0.5 text-xs text-ink-soft">{t.description}</p>
            )}
            <p className="mt-0.5 text-xs text-ink-muted">
              <span className="tabular">{t.code}</span>
              {t.assigneeName ? ` · ${t.assigneeName}` : " · chưa giao ai"}
              {t.dueOn && (
                <span className={overdue ? "text-danger" : undefined}>
                  {` · hạn ${formatDate(t.dueOn)}`}
                  {overdue && " (trễ)"}
                </span>
              )}
              {t.orderId && t.orderCode && (
                <>
                  {" · "}
                  <Link href={`/orders/${t.orderId}`} className="text-brand hover:underline">
                    {t.orderCode}
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-start gap-1.5">
            <StatusButtons task={t} />
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(t);
                    setOpen(true);
                  }}
                  aria-label={`Sửa ${t.title}`}
                  className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                >
                  <Pencil className="size-3.5" />
                </button>
                <DeleteTask id={t.id} />
              </>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {canCreate && (
        <div className="lg:col-span-1">
          <Card title={editing ? "Sửa việc" : "Giao việc"}>
            {!showForm ? (
              <div className="px-5 py-4">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
                >
                  <Plus className="size-4" />
                  Thêm việc
                </button>
              </div>
            ) : (
              <form
                key={`task-${editing?.id ?? "new"}-${state.ok}`}
                action={action}
                className="space-y-3 px-5 py-4"
              >
                {editing && <input type="hidden" name="id" value={editing.id} />}

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">
                    {editing ? editing.code : "Việc mới"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setOpen(false);
                    }}
                    aria-label="Đóng biểu mẫu"
                    className="rounded-lg p-1 text-ink-muted transition hover:text-ink"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <input
                  name="title"
                  required
                  defaultValue={editing?.title ?? ""}
                  placeholder="Chỉnh 50 ảnh đơn DH00001"
                  aria-label="Tên việc"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <textarea
                  name="description"
                  rows={2}
                  defaultValue={editing?.description ?? ""}
                  placeholder="Mô tả thêm"
                  aria-label="Mô tả"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <select
                  name="assignee_id"
                  defaultValue={editing?.assigneeId ?? ""}
                  aria-label="Giao cho"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                >
                  <option value="">— Chưa giao ai —</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                <select
                  name="order_id"
                  defaultValue={editing?.orderId ?? ""}
                  aria-label="Thuộc đơn nào"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                >
                  <option value="">— Không gắn đơn nào —</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-ink-soft">
                    Mức ưu tiên
                    <select
                      name="priority"
                      defaultValue={editing?.priority ?? "normal"}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    >
                      {(["low", "normal", "high"] as const).map((p) => (
                        <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-ink-soft">
                    Hạn chót
                    <input
                      name="due_on"
                      type="date"
                      defaultValue={editing?.dueOn ?? ""}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    />
                  </label>
                </div>

                {state.error && <p className="text-sm text-danger">{state.error}</p>}
                {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

                <button
                  type="submit"
                  disabled={pending}
                  className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
                >
                  {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Giao việc"}
                </button>
              </form>
            )}
          </Card>
        </div>
      )}

      <div className={canCreate ? "lg:col-span-2" : "lg:col-span-3"}>
        <div className="mb-3 flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
            />
            Chỉ việc của tôi
          </label>
        </div>

        <div className="space-y-5">
          <Card title={`Đang mở (${active.length})`}>
            {active.length === 0 ? (
              <EmptyState
                title="Không còn việc nào đang mở"
                description="Việc mới giao sẽ hiện ở đây."
              />
            ) : (
              <ul className="divide-y divide-border">{active.map(renderTask)}</ul>
            )}
          </Card>

          {closed.length > 0 && (
            <Card title={`Đã đóng (${closed.length})`}>
              <ul className="divide-y divide-border">{closed.map(renderTask)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
