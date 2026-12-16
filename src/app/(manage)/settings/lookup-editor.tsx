"use client";

import { useActionState, useState } from "react";
import { Pencil, Trash2, Plus, X } from "lucide-react";
import { saveLookup, removeLookup } from "./actions";
import type { SettingsState } from "./actions";
import { LOOKUPS } from "./config";
import type { LookupTable } from "./config";
import { Card, EmptyState } from "@/components/ui";

export type LookupItem = {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  multiplier: number | null;
  groupId: number | null;
  description: string | null;
};

const EMPTY: SettingsState = { error: null, ok: false };

function DeleteButton({ table, name, id }: { table: LookupTable; name: string; id: number }) {
  const [state, action, pending] = useActionState(removeLookup, EMPTY);
  // Nhịp đầu server trả về lời cảnh báo kèm số chỗ đang dùng; lúc đó mới gửi
  // confirm để xoá thật.
  const asking = state.error !== null;

  return (
    <form
      action={action}
      // Khi đang hỏi lại, form chiếm trọn một dòng để câu cảnh báo không đè
      // lên tên mục.
      className={
        asking
          ? "flex w-full items-start justify-between gap-2 rounded-lg bg-warn-soft px-2.5 py-2"
          : "flex shrink-0 items-center"
      }
    >
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      {asking && <input type="hidden" name="confirm" value="yes" />}
      {asking && (
        <span className="text-xs text-warn">{state.error}</span>
      )}
      <button
        type="submit"
        disabled={pending}
        aria-label={asking ? `Xoá hẳn ${name}` : `Xoá ${name}`}
        className={`shrink-0 rounded-lg p-1.5 transition disabled:opacity-50 ${
          asking
            ? "bg-danger-soft text-danger"
            : "text-ink-muted hover:bg-danger-soft hover:text-danger"
        }`}
      >
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}

export function LookupEditor({
  table,
  items,
  groups,
  canEdit,
}: {
  table: LookupTable;
  items: LookupItem[];
  groups: { id: number; name: string }[];
  canEdit: boolean;
}) {
  const spec = LOOKUPS[table];
  const extra = "extra" in spec ? spec.extra : undefined;

  const [state, action, pending] = useActionState(saveLookup, EMPTY);
  const [editing, setEditing] = useState<LookupItem | null>(null);
  const [open, setOpen] = useState(false);

  const groupName = (id: number | null) =>
    groups.find((g) => g.id === id)?.name ?? null;

  const showForm = canEdit && (open || editing !== null);

  return (
    <Card title={spec.label}>
      <p className="px-5 pt-1 text-xs text-ink-muted">{spec.hint}</p>

      {items.length === 0 ? (
        <EmptyState title="Chưa có mục nào" description="Thêm mục đầu tiên bên dưới." />
      ) : (
        <ul className="mt-2 divide-y divide-border border-t border-border">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 px-5 py-2.5">
              <div className="min-w-0">
                <span className="text-sm text-ink">{it.name}</span>
                {spec.active && !it.isActive && (
                  <span className="ms-2 rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                    đang tắt
                  </span>
                )}
                {extra === "multiplier" && (
                  <span className="tabular ms-2 text-xs text-ink-soft">
                    hệ số {it.multiplier ?? 1}
                  </span>
                )}
                {extra === "group" && groupName(it.groupId) && (
                  <span className="ms-2 text-xs text-ink-muted">
                    {groupName(it.groupId)}
                  </span>
                )}
                {extra === "description" && it.description && (
                  <p className="mt-0.5 text-xs text-ink-muted">{it.description}</p>
                )}
              </div>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(it);
                      setOpen(true);
                    }}
                    aria-label={`Sửa ${it.name}`}
                    className="shrink-0 rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  {/*
                    Nằm thẳng trong <li> chứ không lồng trong cột nút: nhờ vậy
                    khi hỏi lại, form đặt w-full và tự xuống hàng riêng, câu
                    cảnh báo có đủ chiều ngang của thẻ.
                  */}
                  <DeleteButton table={table} name={it.name} id={it.id} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="border-t border-border px-5 py-3">
          {!showForm ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
            >
              <Plus className="size-4" />
              Thêm mục
            </button>
          ) : (
            /*
              Mount lại khi đổi mục đang sửa và sau mỗi lần lưu thành công, để
              các ô defaultValue nhận giá trị mới. Không dùng form.reset():
              nó xoá DOM mà không đụng state của React.
            */
            <form
              key={`${table}-${editing?.id ?? "new"}-${state.ok}`}
              action={action}
              className="space-y-3"
            >
              <input type="hidden" name="table" value={table} />
              {editing && <input type="hidden" name="id" value={editing.id} />}

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  {editing ? `Sửa: ${editing.name}` : "Mục mới"}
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
                name="name"
                required
                defaultValue={editing?.name ?? ""}
                placeholder="Tên mục"
                aria-label="Tên mục"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
              />

              {extra === "description" && (
                <input
                  name="description"
                  defaultValue={editing?.description ?? ""}
                  placeholder="Mô tả"
                  aria-label="Mô tả"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
                />
              )}

              {extra === "group" && (
                <select
                  name="group_id"
                  defaultValue={editing?.groupId ?? ""}
                  aria-label="Nhóm chi phí"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand"
                >
                  <option value="">— Chưa xếp nhóm —</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              )}

              <div className="flex flex-wrap items-center gap-4">
                {extra === "multiplier" && (
                  <label className="flex items-center gap-2 text-sm text-ink-soft">
                    Hệ số
                    <input
                      name="multiplier"
                      type="number"
                      step="0.1"
                      min="0"
                      defaultValue={editing?.multiplier ?? 1}
                      className="tabular w-24 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    />
                  </label>
                )}
                {spec.sort && (
                  <label className="flex items-center gap-2 text-sm text-ink-soft">
                    Thứ tự
                    <input
                      name="sort_order"
                      type="number"
                      step="1"
                      defaultValue={editing?.sortOrder ?? 0}
                      className="tabular w-20 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    />
                  </label>
                )}
                {spec.active && (
                  <label className="flex items-center gap-2 text-sm text-ink-soft">
                    <input
                      name="is_active"
                      type="checkbox"
                      defaultChecked={editing ? editing.isActive : true}
                    />
                    Đang dùng
                  </label>
                )}
              </div>

              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
              >
                {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm mục"}
              </button>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
