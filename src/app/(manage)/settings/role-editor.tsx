"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { saveRole } from "./actions";
import type { SettingsState } from "./actions";
import { PERMISSION_GROUPS } from "./config";
import { Card } from "@/components/ui";

export type RoleRow = {
  id: number;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  /** null khi người xem không thấy đủ bảng nhân viên để đếm cho đúng. */
  staffCount: number | null;
};

const EMPTY: SettingsState = { error: null, ok: false };

export function RoleEditor({
  roles,
  isOwner,
}: {
  roles: RoleRow[];
  isOwner: boolean;
}) {
  const [state, action, pending] = useActionState(saveRole, EMPTY);
  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [creating, setCreating] = useState(false);

  const open = editing !== null || creating;
  const current = editing;

  return (
    <Card title="Vai trò và quyền">
      <p className="px-5 pt-1 text-xs text-ink-muted">
        {isOwner
          ? "Vai trò quyết định mỗi người làm được gì. Chủ studio luôn có toàn quyền, không phụ thuộc vai trò."
          : "Chỉ chủ studio mới sửa được vai trò."}
      </p>

      <ul className="mt-2 divide-y divide-border border-t border-border">
        {roles.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">{r.name}</span>
                {r.isSystem && (
                  <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                    mặc định
                  </span>
                )}
                <span className="text-xs text-ink-muted">
                  {r.staffCount !== null &&
                    `${r.staffCount > 0 ? `${r.staffCount} người` : "chưa ai dùng"} · `}
                  {r.permissions.length} quyền
                </span>
              </p>
              {r.description && (
                <p className="mt-0.5 text-xs text-ink-muted">{r.description}</p>
              )}
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setEditing(r);
                  setCreating(false);
                }}
                aria-label={`Sửa vai trò ${r.name}`}
                className="shrink-0 rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
              >
                <Pencil className="size-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOwner && (
        <div className="border-t border-border px-5 py-3">
          {!open ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
            >
              <Plus className="size-4" />
              Thêm vai trò
            </button>
          ) : (
            <form
              key={`role-${current?.id ?? "new"}-${state.ok}`}
              action={action}
              className="space-y-4"
            >
              {current && <input type="hidden" name="id" value={current.id} />}

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  {current ? `Sửa vai trò: ${current.name}` : "Vai trò mới"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setCreating(false);
                  }}
                  aria-label="Đóng biểu mẫu"
                  className="rounded-lg p-1 text-ink-muted transition hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  name="name"
                  required
                  defaultValue={current?.name ?? ""}
                  placeholder="Tên vai trò"
                  aria-label="Tên vai trò"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
                />
                <input
                  name="description"
                  defaultValue={current?.description ?? ""}
                  placeholder="Mô tả ngắn"
                  aria-label="Mô tả vai trò"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {PERMISSION_GROUPS.map((g) => (
                  <fieldset key={g.title} className="rounded-lg border border-border p-3">
                    <legend className="px-1 text-xs font-medium text-ink-soft">
                      {g.title}
                    </legend>
                    <div className="space-y-1.5">
                      {g.items.map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-start gap-2 text-sm text-ink"
                        >
                          <input
                            type="checkbox"
                            name={`perm:${key}`}
                            defaultChecked={current?.permissions.includes(key) ?? false}
                            className="mt-0.5"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>

              {current && current.staffCount !== null && current.staffCount > 0 && (
                <p className="text-xs text-warn">
                  {current.staffCount} người đang dùng vai trò này. Bỏ một quyền là
                  họ mất quyền đó ngay khi tải lại trang.
                </p>
              )}

              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
              >
                {pending ? "Đang lưu…" : current ? "Lưu thay đổi" : "Thêm vai trò"}
              </button>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
