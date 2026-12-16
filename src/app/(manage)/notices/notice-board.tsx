"use client";

import { useActionState, useState } from "react";
import { Plus, X, Pencil, Trash2, Pin, Check } from "lucide-react";
import { saveNotice, removeNotice, markNoticeRead } from "./actions";
import type { NoticeState } from "./actions";
import { formatDateTime } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type Notice = {
  id: number;
  title: string;
  body: string | null;
  isPinned: boolean;
  createdAt: string;
  authorName: string | null;
  readByMe: boolean;
};

const EMPTY: NoticeState = { error: null, ok: false };

function ReadButton({ id }: { id: number }) {
  const [state, action, pending] = useActionState(markNoticeRead, EMPTY);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="notice_id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-ok-soft px-2.5 py-1.5 text-xs font-medium text-ok transition hover:brightness-95 disabled:opacity-50"
      >
        <Check className="size-3.5" />
        Đã đọc
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

function DeleteNotice({ id }: { id: number }) {
  const [state, action, pending] = useActionState(removeNotice, EMPTY);
  return (
    <form action={action}>
      <input type="hidden" name="notice_id" value={id} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Xoá thông báo"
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

export function NoticeBoard({
  notices,
  canEdit,
}: {
  notices: Notice[];
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState(saveNotice, EMPTY);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [open, setOpen] = useState(false);
  const showForm = canEdit && (open || editing !== null);

  return (
    <div className="space-y-5">
      {canEdit && (
        <Card title={editing ? "Sửa thông báo" : "Đăng thông báo"}>
          {!showForm ? (
            <div className="px-5 py-4">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
              >
                <Plus className="size-4" />
                Đăng thông báo mới
              </button>
            </div>
          ) : (
            <form
              key={`notice-${editing?.id ?? "new"}-${state.ok}`}
              action={action}
              className="space-y-3 px-5 py-4"
            >
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  {editing ? "Đang sửa" : "Thông báo mới"}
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
                placeholder="Lịch nghỉ Tết của studio"
                aria-label="Tiêu đề thông báo"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
              />

              <textarea
                name="body"
                rows={3}
                defaultValue={editing?.body ?? ""}
                placeholder="Nội dung chi tiết"
                aria-label="Nội dung thông báo"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
              />

              <label className="flex items-center gap-2 text-sm text-ink-soft">
                <input
                  name="is_pinned"
                  type="checkbox"
                  defaultChecked={editing?.isPinned ?? false}
                />
                Ghim lên đầu
              </label>

              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && <p className="text-sm text-ok">Đã đăng.</p>}

              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
              >
                {pending ? "Đang đăng…" : editing ? "Lưu thay đổi" : "Đăng thông báo"}
              </button>
            </form>
          )}
        </Card>
      )}

      <Card title="Bảng tin nội bộ">
        {notices.length === 0 ? (
          <EmptyState
            title="Chưa có thông báo nào"
            description="Thông báo đăng ở đây hiện cho toàn bộ nhân viên."
          />
        ) : (
          <ul className="divide-y divide-border">
            {notices.map((n) => (
              <li
                key={n.id}
                className={`px-5 py-3.5 ${n.readByMe ? "" : "bg-brand-soft/30"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      {n.isPinned && <Pin aria-label="Đã ghim" className="size-3.5 text-brand" />}
                      <span className="text-sm font-medium text-ink">{n.title}</span>
                      {!n.readByMe && (
                        <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-white">
                          Mới
                        </span>
                      )}
                    </p>
                    {n.body && (
                      <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{n.body}</p>
                    )}
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatDateTime(n.createdAt)}
                      {n.authorName ? ` · ${n.authorName}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!n.readByMe && <ReadButton id={n.id} />}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(n);
                            setOpen(true);
                          }}
                          aria-label={`Sửa ${n.title}`}
                          className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <DeleteNotice id={n.id} />
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
