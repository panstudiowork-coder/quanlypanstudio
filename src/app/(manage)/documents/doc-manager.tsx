"use client";

import { useActionState, useState } from "react";
import { Plus, X, Pencil, Trash2, ExternalLink } from "lucide-react";
import { saveDocument, removeDocument } from "./actions";
import type { DocState } from "./actions";
import { formatDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type Doc = {
  id: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  link: string | null;
  signedOn: string | null;
  note: string | null;
};

const EMPTY: DocState = { error: null, ok: false };

function DeleteDoc({ id }: { id: number }) {
  const [state, action, pending] = useActionState(removeDocument, EMPTY);
  return (
    <form action={action}>
      <input type="hidden" name="doc_id" value={id} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Xoá tài liệu"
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

export function DocManager({
  docs,
  categories,
  canEdit,
}: {
  docs: Doc[];
  categories: { id: number; name: string }[];
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState(saveDocument, EMPTY);
  const [editing, setEditing] = useState<Doc | null>(null);
  const [open, setOpen] = useState(false);
  const showForm = canEdit && (open || editing !== null);

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {canEdit && (
        <div className="lg:col-span-1">
          <Card title={editing ? "Sửa tài liệu" : "Thêm tài liệu"}>
            {!showForm ? (
              <div className="px-5 py-4">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
                >
                  <Plus className="size-4" />
                  Thêm tài liệu
                </button>
              </div>
            ) : (
              <form
                key={`doc-${editing?.id ?? "new"}-${state.ok}`}
                action={action}
                className="space-y-3 px-5 py-4"
              >
                {editing && <input type="hidden" name="id" value={editing.id} />}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">
                    {editing ? editing.name : "Tài liệu mới"}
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
                  placeholder="Mẫu hợp đồng chụp cưới 2027"
                  aria-label="Tên tài liệu"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <select
                  name="category_id"
                  defaultValue={editing?.categoryId ?? ""}
                  aria-label="Nhóm tài liệu"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                >
                  <option value="">— Chưa xếp nhóm —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>

                <input
                  name="link"
                  type="url"
                  defaultValue={editing?.link ?? ""}
                  placeholder="https://drive.google.com/..."
                  aria-label="Link tài liệu"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <label className="text-xs text-ink-soft">
                  Ngày ký (nếu là hợp đồng)
                  <input
                    name="signed_on"
                    type="date"
                    defaultValue={editing?.signedOn ?? ""}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                  />
                </label>

                <input
                  name="note"
                  defaultValue={editing?.note ?? ""}
                  placeholder="Ghi chú"
                  aria-label="Ghi chú"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                {state.error && <p className="text-sm text-danger">{state.error}</p>}
                {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

                <button
                  type="submit"
                  disabled={pending}
                  className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
                >
                  {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm tài liệu"}
                </button>
              </form>
            )}
          </Card>
        </div>
      )}

      <div className={canEdit ? "lg:col-span-2" : "lg:col-span-3"}>
        <Card title="Tài liệu dùng chung">
          {docs.length === 0 ? (
            <EmptyState
              title="Chưa có tài liệu nào"
              description="Mẫu hợp đồng, bảng giá và quy trình để ở đây cho cả studio dùng chung."
            />
          ) : (
            <ul className="divide-y divide-border">
              {docs.map((d) => (
                <li key={d.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-ink">{d.name}</span>
                        {d.categoryName && (
                          <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-soft">
                            {d.categoryName}
                          </span>
                        )}
                      </p>
                      {d.signedOn && (
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Ký ngày {formatDate(d.signedOn)}
                        </p>
                      )}
                      {d.note && <p className="mt-0.5 text-xs text-ink-soft">{d.note}</p>}
                      {d.link && (
                        <a
                          href={d.link}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                        >
                          <ExternalLink className="size-3" />
                          Mở tài liệu
                        </a>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(d);
                            setOpen(true);
                          }}
                          aria-label={`Sửa ${d.name}`}
                          className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <DeleteDoc id={d.id} />
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <p className="mt-4 text-xs text-ink-muted">
          Giấy tờ của riêng từng đơn (hợp đồng đã ký, biên bản bàn giao) nằm
          trong trang chi tiết đơn, không hiện ở đây.
        </p>
      </div>
    </div>
  );
}
