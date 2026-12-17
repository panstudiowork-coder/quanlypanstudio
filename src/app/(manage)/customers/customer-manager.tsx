"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { saveCustomer, deleteCustomer, type CustomerFormState } from "./actions";
import { formatMoney, formatDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type CustomerRow = {
  id: number;
  code: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  birthday: string | null;
  channel_id: number | null;
  source_id: number | null;
  referrer_id: number | null;
  note: string | null;
  created_at: string;
  orderCount: number;
  totalSpent: number;
  sourceName: string | null;
};

type Option = { id: number; name: string };

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

function SaveButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm khách"}
    </button>
  );
}

function Select({
  name,
  label,
  options,
  defaultValue,
  placeholder = "— Chưa chọn —",
}: {
  name: string;
  label: string;
  options: Option[];
  defaultValue: number | null | undefined;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className={LABEL}>
        {label}
      </label>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} className={INPUT}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function DeleteCustomerButton({ id, name }: { id: number; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction] = useActionState(deleteCustomer, {
    error: null as string | null,
    ok: false,
  });

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Xoá ${name}`}
        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="size-4" />
      </button>
    );
  }

  return (
    <form action={formAction} className="flex items-center gap-1">
      <input type="hidden" name="customer_id" value={id} />
      {state.error && (
        <span className="text-xs text-danger">{state.error}</span>
      )}
      <button
        type="submit"
        className="rounded-lg bg-danger px-2 py-1 text-xs font-medium text-white"
      >
        Xoá
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-lg border border-border px-2 py-1 text-xs text-ink-soft"
      >
        Huỷ
      </button>
    </form>
  );
}

export function CustomerManager({
  customers,
  channels,
  sources,
  referrers,
  canCreate,
  canEdit,
  canDelete,
  emptyTitle,
  emptyDescription,
}: {
  customers: CustomerRow[];
  channels: Option[];
  sources: Option[];
  referrers: Option[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [state, formAction] = useActionState<CustomerFormState, FormData>(
    saveCustomer,
    { error: null, ok: false },
  );

  const [panel, setPanel] = useState<
    { mode: "new" } | { mode: "edit"; id: number } | null
  >(null);

  const editing =
    panel?.mode === "edit"
      ? (customers.find((c) => c.id === panel.id) ?? null)
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">{customers.length} khách</p>
        {canCreate && panel === null && (
          <button
            type="button"
            onClick={() => setPanel({ mode: "new" })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus className="size-4" />
            Thêm khách
          </button>
        )}
      </div>

      {panel !== null && (
        // Mount lại khi đổi khách đang sửa, và sau mỗi lần lưu thành công,
        // để các ô defaultValue nhận giá trị mới. Không dùng form.reset():
        // nó xoá DOM mà không đụng state của React.
        <form
          key={`${editing?.id ?? "new"}-${state.ok}`}
          action={formAction}
          className="rounded-card border border-border bg-surface p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {editing ? `Sửa ${editing.code}` : "Khách mới"}
            </h2>
            <button
              type="button"
              onClick={() => setPanel(null)}
              aria-label="Đóng biểu mẫu"
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>

          {state.error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {state.error}
            </div>
          )}
          {state.ok && !state.error && (
            <p
              role="status"
              className="mb-4 rounded-lg border border-ok/30 bg-ok-soft px-3 py-2 text-sm text-ok"
            >
              Đã lưu.
            </p>
          )}

          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="full_name" className={LABEL}>
                Họ tên <span className="text-danger">*</span>
              </label>
              <input
                id="full_name"
                name="full_name"
                required
                defaultValue={editing?.full_name ?? ""}
                placeholder="Trần Thu Hà"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="phone" className={LABEL}>
                Điện thoại
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                defaultValue={editing?.phone ?? ""}
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="email" className={LABEL}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                defaultValue={editing?.email ?? ""}
                className={INPUT}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="address" className={LABEL}>
                Địa chỉ
              </label>
              <input
                id="address"
                name="address"
                defaultValue={editing?.address ?? ""}
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="birthday" className={LABEL}>
                Ngày sinh
              </label>
              <input
                id="birthday"
                name="birthday"
                type="date"
                defaultValue={editing?.birthday ?? ""}
                className={INPUT}
              />
            </div>

            <Select
              name="channel_id"
              label="Kênh kết nối"
              options={channels}
              defaultValue={editing?.channel_id}
            />
            <Select
              name="source_id"
              label="Nguồn khách"
              options={sources}
              defaultValue={editing?.source_id}
            />
            <Select
              name="referrer_id"
              label="Người giới thiệu"
              options={referrers.filter((r) => r.id !== editing?.id)}
              defaultValue={editing?.referrer_id}
              placeholder="— Không có —"
            />

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="note" className={LABEL}>
                Ghi chú
              </label>
              <textarea
                id="note"
                name="note"
                rows={2}
                defaultValue={editing?.note ?? ""}
                placeholder="Sở thích, yêu cầu riêng, điều cần nhớ khi tư vấn"
                className={INPUT}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <SaveButton editing={Boolean(editing)} />
          </div>
        </form>
      )}

      {customers.length === 0 ? (
        <Card>
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </Card>
      ) : (
      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-ink-soft">
                <th className="px-5 py-2.5 font-medium">Mã</th>
                <th className="px-3 py-2.5 font-medium">Khách</th>
                <th className="px-3 py-2.5 font-medium">Nguồn</th>
                <th className="px-3 py-2.5 text-right font-medium">Số đơn</th>
                <th className="px-3 py-2.5 text-right font-medium">Đã chi</th>
                <th className="px-3 py-2.5 font-medium">Ngày tạo</th>
                <th className="px-5 py-2.5 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0">
                  <td className="tabular px-5 py-3 text-ink-soft">{c.code}</td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/customers/${c.id}`}
                      className="font-medium text-ink hover:text-brand hover:underline"
                    >
                      {c.full_name}
                    </Link>
                    {c.phone && (
                      <p className="tabular text-xs text-ink-muted">{c.phone}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">{c.sourceName ?? "—"}</td>
                  <td className="tabular px-3 py-3 text-right text-ink-soft">
                    {c.orderCount}
                  </td>
                  <td className="tabular px-3 py-3 text-right text-ink-soft">
                    {c.totalSpent ? formatMoney(c.totalSpent) : "—"}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">
                    {formatDate(c.created_at)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setPanel({ mode: "edit", id: c.id })}
                          aria-label={`Sửa ${c.full_name}`}
                          className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                        >
                          <Pencil className="size-4" />
                        </button>
                      )}
                      {canDelete && c.orderCount === 0 && (
                        <DeleteCustomerButton id={c.id} name={c.full_name} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
