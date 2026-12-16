"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createWalletTransaction, type WalletFormState } from "./actions";
import { KIND_LABEL, type TxKind } from "./kinds";
import { formatMoney } from "@/lib/format";

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

/** Loại nào cần ô nào. Khớp với ràng buộc wallet_tx_endpoints_valid. */
const NEEDS: Record<TxKind, { account: string | null; staff: string | null }> = {
  staff_to_account: { account: "Quỹ nhận tiền", staff: null },
  staff_to_staff: { account: null, staff: "Người nhận" },
  account_to_staff: { account: "Quỹ chi tiền", staff: "Người nhận" },
  account_deposit: { account: "Quỹ nhận tiền", staff: null },
  profit_withdraw: { account: "Quỹ rút tiền", staff: null },
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang tạo…" : "Tạo giao dịch"}
    </button>
  );
}

export function TransactionForm({
  kinds,
  accounts,
  staffList,
  available,
  accountAvailable,
}: {
  kinds: TxKind[];
  accounts: { id: number; name: string }[];
  staffList: { id: number; full_name: string; code: string }[];
  available: { cash: number; transfer: number };
  accountAvailable: Record<number, { cash: number; transfer: number }>;
}) {
  const [state, formAction] = useActionState<WalletFormState, FormData>(
    createWalletTransaction,
    { error: null, ok: false },
  );
  const [kind, setKind] = useState<TxKind>(kinds[0]);
  const [method, setMethod] = useState<"cash" | "transfer">("cash");

  const [accountId, setAccountId] = useState("");

  // Chỉ hai loại này trừ vào ví của chính người tạo.
  const spendsOwnWallet = kind === "staff_to_account" || kind === "staff_to_staff";
  // Còn hai loại này rút từ quỹ.
  const spendsAccount = kind === "account_to_staff" || kind === "profit_withdraw";

  const accountLeft = spendsAccount
    ? (accountAvailable[Number(accountId)]?.[method] ?? null)
    : null;

  if (kinds.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface px-5 py-6 text-center text-sm text-ink-soft">
        Bạn không có quyền tạo giao dịch ví nào.
      </div>
    );
  }

  const needs = NEEDS[kind];

  return (
    <form
      action={formAction}
      className="rounded-card border border-border bg-surface p-5"
    >
      <h2 className="mb-4 text-sm font-semibold text-ink">Tạo giao dịch</h2>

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
          Đã tạo giao dịch.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className={needs.account && needs.staff ? "" : "sm:col-span-2"}>
          <label htmlFor="kind" className={LABEL}>
            Loại giao dịch
          </label>
          <select
            id="kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as TxKind)}
            className={INPUT}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>

        {needs.account && (
          <div>
            <label htmlFor="account_id" className={LABEL}>
              {needs.account} <span className="text-danger">*</span>
            </label>
            <select
              id="account_id"
              name="account_id"
              className={INPUT}
              required
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              <option value="">— Chọn quỹ —</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {accountLeft !== null && (
              <p
                className={`mt-1.5 text-xs ${
                  accountLeft > 0 ? "text-ink-muted" : "text-warn"
                }`}
              >
                Quỹ còn: {formatMoney(accountLeft)}
                {accountLeft <= 0 && " — không chi ra được"}
              </p>
            )}
          </div>
        )}

        {needs.staff && (
          <div>
            <label htmlFor="staff_id" className={LABEL}>
              {needs.staff} <span className="text-danger">*</span>
            </label>
            <select id="staff_id" name="staff_id" className={INPUT} required>
              <option value="">— Chọn nhân viên —</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="amount" className={LABEL}>
            Số tiền <span className="text-danger">*</span>
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min={1}
            step={1}
            required
            className={`${INPUT} tabular`}
            placeholder="0"
          />
          {spendsOwnWallet && (
            <p
              className={`mt-1.5 text-xs ${
                available[method] > 0 ? "text-ink-muted" : "text-warn"
              }`}
            >
              Khả dụng: {formatMoney(available[method])}
              {available[method] <= 0 && " — chưa có gì để chuyển đi"}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="method" className={LABEL}>
            Hình thức
          </label>
          <select
            id="method"
            name="method"
            className={INPUT}
            value={method}
            onChange={(e) => setMethod(e.target.value as "cash" | "transfer")}
          >
            <option value="cash">Tiền mặt</option>
            <option value="transfer">Chuyển khoản</option>
          </select>
        </div>

        <div>
          <label htmlFor="occurred_on" className={LABEL}>
            Ngày
          </label>
          <input id="occurred_on" name="occurred_on" type="date" className={INPUT} />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="note" className={LABEL}>
            Ghi chú
          </label>
          <input
            id="note"
            name="note"
            className={INPUT}
            placeholder="Nộp tiền mặt cuối ca"
          />
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}
