"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Check, X } from "lucide-react";
import {
  approveTransaction,
  rejectTransaction,
  type WalletFormState,
} from "./actions";
import { ALL_KIND_LABEL } from "./kinds";
import { formatMoney, formatDate } from "@/lib/format";

export type Tx = {
  id: number;
  kind: string;
  amount: number;
  status: string;
  method: string;
  occurred_on: string;
  note: string | null;
  rejectReason: string | null;
  fromLabel: string;
  toLabel: string;
  createdByName: string | null;
  createdById: number | null;
  fromStaffId: number | null;
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warn-soft text-warn",
  approved: "bg-ok-soft text-ok",
  rejected: "bg-danger-soft text-danger",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
};

function ApproveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1 rounded-lg border border-ok/40 px-2.5 py-1.5 text-xs font-medium text-ok transition hover:bg-ok-soft disabled:opacity-60"
    >
      <Check className="size-3.5" />
      Duyệt
    </button>
  );
}

export function TransactionRow({
  tx,
  canApprove,
}: {
  tx: Tx;
  canApprove: boolean;
}) {
  const [rejectState, rejectAction] = useActionState<WalletFormState, FormData>(
    rejectTransaction,
    { error: null, ok: false },
  );
  const [rejecting, setRejecting] = useState(false);

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink">
              {ALL_KIND_LABEL[tx.kind] ?? tx.kind}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                STATUS_STYLE[tx.status] ?? "bg-bg text-ink-muted"
              }`}
            >
              {STATUS_LABEL[tx.status] ?? tx.status}
            </span>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
            {tx.fromLabel}
            <ArrowRight className="size-3" aria-hidden="true" />
            {tx.toLabel}
            <span className="text-ink-muted">
              · {tx.method === "cash" ? "Tiền mặt" : "Chuyển khoản"} ·{" "}
              {formatDate(tx.occurred_on)}
              {tx.createdByName ? ` · ${tx.createdByName} tạo` : ""}
            </span>
          </p>

          {tx.note && <p className="mt-1 text-xs text-ink-soft">{tx.note}</p>}
          {tx.rejectReason && (
            <p className="mt-1 text-xs text-danger">
              Lý do từ chối: {tx.rejectReason}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="tabular text-sm font-semibold text-ink">
            {formatMoney(tx.amount)}
          </span>
          {canApprove && tx.status === "pending" && !rejecting && (
            <div className="flex items-center gap-1.5">
              <form action={approveTransaction}>
                <input type="hidden" name="id" value={tx.id} />
                <ApproveButton />
              </form>
              <button
                type="button"
                onClick={() => setRejecting(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink-soft transition hover:border-danger/40 hover:text-danger"
              >
                <X className="size-3.5" />
                Từ chối
              </button>
            </div>
          )}
        </div>
      </div>

      {rejecting && (
        <form action={rejectAction} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={tx.id} />
          <input
            name="reject_reason"
            required
            autoFocus
            placeholder="Lý do từ chối"
            aria-label={`Lý do từ chối giao dịch ${formatMoney(tx.amount)}`}
            className="min-w-48 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
          />
          <button
            type="submit"
            className="rounded-lg bg-danger px-3 py-1.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            Xác nhận từ chối
          </button>
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className="rounded-lg border border-border px-3 py-1.5 text-sm text-ink-soft transition hover:bg-bg"
          >
            Huỷ
          </button>
          {rejectState.error && (
            <p role="alert" className="w-full text-xs text-danger">
              {rejectState.error}
            </p>
          )}
        </form>
      )}
    </li>
  );
}
