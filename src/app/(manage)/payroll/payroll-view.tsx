"use client";

import { useActionState, useState } from "react";
import { RefreshCw, Lock, Unlock, Plus } from "lucide-react";
import {
  createPeriod,
  rebuildPeriod,
  saveLine,
  setPeriodStatus,
} from "./actions";
import type { PayrollState } from "./actions";
import { formatMoney } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type Line = {
  id: number;
  staffId: number;
  staffName: string;
  staffCode: string;
  baseSalary: number;
  standardDays: number;
  workDays: number;
  salaryAmount: number;
  commission: number;
  allowance: number;
  deduction: number;
  netAmount: number;
  note: string | null;
};

export type Period = {
  id: number;
  month: string;
  status: "draft" | "approved" | "paid";
};

const EMPTY: PayrollState = { error: null, ok: false };

const PERIOD_LABEL = {
  draft: "Đang soạn",
  approved: "Đã chốt",
  paid: "Đã trả",
} as const;

const PERIOD_STYLE = {
  draft: "bg-bg text-ink-soft",
  approved: "bg-warn-soft text-warn",
  paid: "bg-ok-soft text-ok",
} as const;

function RebuildButton({ periodId }: { periodId: number }) {
  const [state, action, pending] = useActionState(rebuildPeriod, EMPTY);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="period_id" value={periodId} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand transition hover:brightness-95 disabled:opacity-50"
      >
        <RefreshCw className="size-3.5" />
        {pending ? "Đang tính…" : "Tính lại bảng lương"}
      </button>
      {state.info && <span className="text-xs text-ok">{state.info}</span>}
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

function StatusButton({
  periodId,
  next,
  label,
  icon,
}: {
  periodId: number;
  next: Period["status"];
  label: string;
  icon: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(setPeriodStatus, EMPTY);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="period_id" value={periodId} />
      <input type="hidden" name="status" value={next} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink-soft transition hover:text-ink disabled:opacity-50"
      >
        {icon}
        {label}
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

function LineEditor({ line }: { line: Line }) {
  const [state, action, pending] = useActionState(saveLine, EMPTY);
  return (
    <form action={action} className="mt-2 grid gap-2 sm:grid-cols-4">
      <input type="hidden" name="line_id" value={line.id} />
      <label className="text-xs text-ink-soft">
        Phụ cấp
        <input
          name="allowance"
          type="number"
          min={0}
          step={1}
          defaultValue={line.allowance}
          className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
        />
      </label>
      <label className="text-xs text-ink-soft">
        Khấu trừ
        <input
          name="deduction"
          type="number"
          min={0}
          step={1}
          defaultValue={line.deduction}
          className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
        />
      </label>
      <label className="text-xs text-ink-soft sm:col-span-2">
        Ghi chú
        <input
          name="note"
          defaultValue={line.note ?? ""}
          className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
        />
      </label>
      <div className="sm:col-span-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
        >
          {pending ? "Đang lưu…" : "Lưu dòng này"}
        </button>
        {state.error && <span className="ml-2 text-xs text-danger">{state.error}</span>}
        {state.ok && <span className="ml-2 text-xs text-ok">Đã lưu.</span>}
      </div>
    </form>
  );
}

export function PayrollView({
  periods,
  current,
  lines,
  canEdit,
  canApprove,
  canSeeAll,
}: {
  periods: Period[];
  current: Period | null;
  lines: Line[];
  canEdit: boolean;
  canApprove: boolean;
  canSeeAll: boolean;
}) {
  const [newState, newAction, newPending] = useActionState(createPeriod, EMPTY);
  const [openNew, setOpenNew] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  const draft = current?.status === "draft";
  const totals = lines.reduce(
    (a, l) => ({
      salary: a.salary + l.salaryAmount,
      commission: a.commission + l.commission,
      net: a.net + l.netAmount,
    }),
    { salary: 0, commission: 0, net: 0 },
  );

  return (
    <div className="space-y-5">
      {canEdit && (
        <Card title="Kỳ lương">
          <div className="space-y-3 px-5 py-4">
            {periods.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {periods.map((p) => (
                  <a
                    key={p.id}
                    href={`/payroll?m=${p.month.slice(0, 7)}`}
                    className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                      current?.id === p.id
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-border bg-surface text-ink-soft hover:text-ink"
                    }`}
                  >
                    {p.month.slice(0, 7)}
                  </a>
                ))}
              </div>
            )}

            {!openNew ? (
              <button
                type="button"
                onClick={() => setOpenNew(true)}
                className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
              >
                <Plus className="size-4" />
                Mở kỳ lương tháng mới
              </button>
            ) : (
              <form
                key={`period-${newState.ok}`}
                action={newAction}
                className="flex flex-wrap items-end gap-2"
              >
                <label className="text-xs text-ink-soft">
                  Tháng
                  <input
                    name="month"
                    type="month"
                    required
                    className="mt-1 block rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                  />
                </label>
                <button
                  type="submit"
                  disabled={newPending}
                  className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
                >
                  {newPending ? "Đang mở…" : "Mở kỳ"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenNew(false)}
                  className="rounded-lg px-2 py-2 text-sm text-ink-muted transition hover:text-ink"
                >
                  Thôi
                </button>
                {newState.error && (
                  <span className="text-xs text-danger">{newState.error}</span>
                )}
              </form>
            )}
          </div>
        </Card>
      )}

      {!current ? (
        <Card title="Bảng lương">
          <EmptyState
            title="Chưa có kỳ lương nào"
            description={
              canEdit
                ? "Mở một kỳ theo tháng rồi bấm tính lại để hệ thống dựng bảng lương."
                : "Khi studio chốt lương, phần của bạn sẽ hiện ở đây."
            }
          />
        </Card>
      ) : (
        <Card
          title={`Bảng lương tháng ${current.month.slice(5, 7)}/${current.month.slice(0, 4)}`}
        >
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${PERIOD_STYLE[current.status]}`}
            >
              {PERIOD_LABEL[current.status]}
            </span>
            {canEdit && draft && <RebuildButton periodId={current.id} />}
            {canApprove && draft && (
              <StatusButton
                periodId={current.id}
                next="approved"
                label="Chốt kỳ"
                icon={<Lock className="size-3.5" />}
              />
            )}
            {canApprove && current.status === "approved" && (
              <>
                <StatusButton
                  periodId={current.id}
                  next="paid"
                  label="Đánh dấu đã trả"
                  icon={<Lock className="size-3.5" />}
                />
                <StatusButton
                  periodId={current.id}
                  next="draft"
                  label="Mở lại"
                  icon={<Unlock className="size-3.5" />}
                />
              </>
            )}
          </div>

          {lines.length === 0 ? (
            <EmptyState
              title="Kỳ này chưa có dòng lương nào"
              description={
                canEdit
                  ? "Bấm Tính lại bảng lương để dựng từ công và hoa hồng."
                  : "Chưa có số liệu."
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {lines.map((l) => (
                <li key={l.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{l.staffName}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        <span className="tabular">{l.staffCode}</span>
                        {` · ${l.workDays}/${l.standardDays} công · lương cứng ${formatMoney(l.baseSalary)}`}
                      </p>
                      <p className="tabular mt-1 text-xs text-ink-soft">
                        {`Lương theo công ${formatMoney(l.salaryAmount)} + hoa hồng ${formatMoney(l.commission)}`}
                        {l.allowance > 0 && ` + phụ cấp ${formatMoney(l.allowance)}`}
                        {l.deduction > 0 && ` − khấu trừ ${formatMoney(l.deduction)}`}
                      </p>
                      {l.note && <p className="mt-0.5 text-xs text-ink-muted">{l.note}</p>}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular text-sm font-semibold text-ink">
                        {formatMoney(l.netAmount)}
                      </span>
                      {canEdit && draft && (
                        <button
                          type="button"
                          onClick={() => setEditing(editing === l.id ? null : l.id)}
                          className="text-xs text-brand transition hover:text-brand-hover"
                        >
                          {editing === l.id ? "Đóng" : "Phụ cấp / khấu trừ"}
                        </button>
                      )}
                    </div>
                  </div>

                  {canEdit && draft && editing === l.id && <LineEditor line={l} />}
                </li>
              ))}
            </ul>
          )}

          {canSeeAll && lines.length > 0 && (
            <div className="tabular flex flex-wrap justify-between gap-3 border-t border-border px-5 py-3 text-sm">
              <span className="text-ink-soft">
                {`Lương theo công ${formatMoney(totals.salary)} · hoa hồng ${formatMoney(totals.commission)}`}
              </span>
              <span className="font-semibold text-ink">
                Tổng chi lương {formatMoney(totals.net)}
              </span>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
