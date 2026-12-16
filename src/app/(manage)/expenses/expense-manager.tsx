"use client";

import { useActionState, useState } from "react";
import { Check, X, Trash2 } from "lucide-react";
import { createExpense, decideExpense, removeExpense } from "./actions";
import type { ExpenseFormState } from "./actions";
import { formatMoney, formatDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type ExpenseRow = {
  id: number;
  code: string;
  description: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  sourceFund: "cash" | "transfer";
  spentOn: string;
  groupName: string | null;
  categoryName: string | null;
  sourceName: string;
  createdById: number | null;
  staffId: number | null;
  createdByName: string | null;
};

export type Category = { id: number; name: string; groupId: number | null };
export type Group = { id: number; name: string };
export type Fund = { id: number; name: string; cash: number; transfer: number };

const EMPTY: ExpenseFormState = { error: null, ok: false };

const STATUS = {
  pending: { label: "Chờ duyệt", cls: "bg-warn-soft text-warn" },
  approved: { label: "Đã duyệt", cls: "bg-ok-soft text-ok" },
  rejected: { label: "Đã từ chối", cls: "bg-danger-soft text-danger" },
} as const;

function DecideButtons({ id, canDelete }: { id: number; canDelete: boolean }) {
  const [state, action, pending] = useActionState(decideExpense, EMPTY);
  const [delState, delAction, delPending] = useActionState(removeExpense, EMPTY);

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <form action={action}>
          <input type="hidden" name="expense_id" value={id} />
          <input type="hidden" name="decision" value="approve" />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-lg bg-ok-soft px-2.5 py-1.5 text-xs font-medium text-ok transition hover:brightness-95 disabled:opacity-50"
          >
            <Check className="size-3.5" />
            Duyệt
          </button>
        </form>
        <form action={action}>
          <input type="hidden" name="expense_id" value={id} />
          <input type="hidden" name="decision" value="reject" />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-lg bg-bg px-2.5 py-1.5 text-xs font-medium text-ink-soft transition hover:text-ink disabled:opacity-50"
          >
            <X className="size-3.5" />
            Từ chối
          </button>
        </form>
        {canDelete && (
          <form action={delAction}>
            <input type="hidden" name="expense_id" value={id} />
            <button
              type="submit"
              disabled={delPending}
              aria-label="Xoá khoản chi"
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <Trash2 className="size-3.5" />
            </button>
          </form>
        )}
      </div>
      {(state.error || delState.error) && (
        <p className="max-w-xs text-end text-xs text-danger">
          {state.error ?? delState.error}
        </p>
      )}
    </div>
  );
}

export function ExpenseManager({
  rows,
  groups,
  categories,
  funds,
  canCreate,
  canApprove,
  canDelete,
  myStaffId,
  isOwner,
}: {
  rows: ExpenseRow[];
  groups: Group[];
  categories: Category[];
  funds: Fund[];
  canCreate: boolean;
  canApprove: boolean;
  canDelete: boolean;
  myStaffId: number;
  isOwner: boolean;
}) {
  const [state, action, pending] = useActionState(createExpense, EMPTY);
  const [groupId, setGroupId] = useState("");
  const [source, setSource] = useState(funds[0] ? String(funds[0].id) : "personal");
  const [fund, setFund] = useState<"cash" | "transfer">("cash");

  const shownCategories = groupId
    ? categories.filter((c) => String(c.groupId) === groupId)
    : categories;

  const picked = funds.find((f) => String(f.id) === source);
  const remaining = picked ? (fund === "cash" ? picked.cash : picked.transfer) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {canCreate && (
        <div className="lg:col-span-1">
          <Card title="Ghi khoản chi">
            {/*
              Mount lại sau mỗi lần ghi thành công để các ô defaultValue nhận
              giá trị mới. Không dùng form.reset(): nó xoá DOM mà không đụng
              state của React, và các ô điều khiển bằng state sẽ lệch nhau.
            */}
            <form key={`ex-${state.ok}-${rows[0]?.id ?? 0}`} action={action} className="space-y-3.5 px-5 py-4">
              <div>
                <label htmlFor="description" className="mb-1 block text-xs text-ink-soft">
                  Nội dung chi *
                </label>
                <input
                  id="description"
                  name="description"
                  required
                  placeholder="Tiền điện tháng 12"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
                />
              </div>

              <div>
                <label htmlFor="amount" className="mb-1 block text-xs text-ink-soft">
                  Số tiền *
                </label>
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min={1}
                  step={1}
                  required
                  placeholder="0"
                  className="tabular w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="group_id" className="mb-1 block text-xs text-ink-soft">
                    Nhóm
                  </label>
                  <select
                    id="group_id"
                    name="group_id"
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand"
                  >
                    <option value="">— Chưa chọn —</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="category_id" className="mb-1 block text-xs text-ink-soft">
                    Danh mục
                  </label>
                  <select
                    id="category_id"
                    name="category_id"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand"
                  >
                    <option value="">— Chưa chọn —</option>
                    {shownCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="source" className="mb-1 block text-xs text-ink-soft">
                  Chi từ đâu *
                </label>
                <select
                  id="source"
                  name="source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand"
                >
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                  <option value="personal">Ví cá nhân của tôi</option>
                </select>
              </div>

              <div>
                <span className="mb-1 block text-xs text-ink-soft">Hình thức</span>
                <div className="flex gap-4">
                  {(["cash", "transfer"] as const).map((m) => (
                    <label key={m} className="flex items-center gap-1.5 text-sm text-ink">
                      <input
                        type="radio"
                        name="source_fund"
                        value={m}
                        checked={fund === m}
                        onChange={() => setFund(m)}
                      />
                      {m === "cash" ? "Tiền mặt" : "Chuyển khoản"}
                    </label>
                  ))}
                </div>
                {remaining !== null && (
                  <p className="tabular mt-1 text-xs text-ink-muted">
                    {picked?.name} còn {formatMoney(remaining)}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="spent_on" className="mb-1 block text-xs text-ink-soft">
                  Ngày chi
                </label>
                <input
                  id="spent_on"
                  name="spent_on"
                  type="date"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand"
                />
                <p className="mt-1 text-xs text-ink-muted">Để trống thì lấy hôm nay.</p>
              </div>

              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && <p className="text-sm text-ok">Đã ghi, chờ duyệt.</p>}

              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
              >
                {pending ? "Đang ghi…" : "Ghi khoản chi"}
              </button>
            </form>
          </Card>
        </div>
      )}

      <div className={canCreate ? "lg:col-span-2" : "lg:col-span-3"}>
        <Card title="Các khoản chi">
          {rows.length === 0 ? (
            <EmptyState
              title="Chưa có khoản chi nào"
              description="Ghi lại mọi khoản tiền ra để số dư quỹ khớp với thực tế."
            />
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => {
                const st = STATUS[r.status];
                // Khoản chi của chính mình thì không được tự duyệt, trừ chủ studio.
                const mine = r.createdById === myStaffId || r.staffId === myStaffId;
                const mayDecide = canApprove && r.status === "pending" && (isOwner || !mine);
                return (
                  <li key={r.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">{r.description}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>
                            {st.label}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          <span className="tabular">{r.code}</span>
                          {r.groupName && ` · ${r.groupName}`}
                          {r.categoryName && ` / ${r.categoryName}`}
                          {` · ${r.sourceName}`}
                          {` · ${r.sourceFund === "cash" ? "tiền mặt" : "chuyển khoản"}`}
                          {` · ${formatDate(r.spentOn)}`}
                          {r.createdByName && ` · ${r.createdByName} ghi`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tabular text-sm font-medium text-ink">
                          {formatMoney(r.amount)}
                        </span>
                        {mayDecide && (
                          <DecideButtons id={r.id} canDelete={canDelete} />
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
