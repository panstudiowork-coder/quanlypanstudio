"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Trash2, Banknote, ArrowRightLeft } from "lucide-react";
import {
  recordPayment,
  deletePayment,
  type PaymentFormState,
} from "../actions";
import { formatMoney, formatDateTime } from "@/lib/format";

export type PaymentRow = {
  id: number;
  amount: number;
  method: string;
  paid_at: string;
  note: string | null;
  collectorName: string | null;
  destination: string;
};

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Đang ghi nhận…" : "Ghi nhận thanh toán"}
    </button>
  );
}

function DeleteButton({
  paymentId,
  orderId,
  amount,
}: {
  paymentId: number;
  orderId: number;
  amount: number;
}) {
  return (
    <form
      action={deletePayment}
      onSubmit={(e) => {
        if (
          !window.confirm(
            `Xoá khoản thu ${formatMoney(amount)}? Lệnh thu tương ứng trong ví cũng bị xoá theo.`,
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="payment_id" value={paymentId} />
      <input type="hidden" name="order_id" value={orderId} />
      <button
        type="submit"
        aria-label={`Xoá khoản thu ${formatMoney(amount)}`}
        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="size-4" />
      </button>
    </form>
  );
}

export function PaymentPanel({
  orderId,
  remaining,
  payments,
  walletAccounts,
  canCreate,
  canDelete,
  isLocked,
}: {
  orderId: number;
  remaining: number;
  payments: PaymentRow[];
  walletAccounts: { id: number; name: string }[];
  canCreate: boolean;
  canDelete: boolean;
  isLocked: boolean;
}) {
  const [state, formAction] = useActionState<PaymentFormState, FormData>(
    recordPayment,
    { error: null, ok: false },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // Ô số tiền để không kiểm soát: form.reset() tự dọn nó, khỏi phải gọi
  // setState trong effect vốn gây render dây chuyền.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="rounded-card border border-border bg-surface">
      <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold text-ink">
        Thanh toán
      </h2>

      {payments.length > 0 ? (
        <ul className="divide-y divide-border">
          {payments.map((p) => (
            <li key={p.id} className="flex items-start gap-3 px-5 py-3">
              <span
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok"
                aria-hidden="true"
              >
                {p.method === "cash" ? (
                  <Banknote className="size-3.5" />
                ) : (
                  <ArrowRightLeft className="size-3.5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="tabular text-sm font-semibold text-ink">
                  {formatMoney(p.amount)}
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {p.method === "cash" ? "Tiền mặt" : "Chuyển khoản"} →{" "}
                  {p.destination}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {formatDateTime(p.paid_at)}
                  {p.collectorName ? ` · ${p.collectorName}` : ""}
                </p>
                {p.note && (
                  <p className="mt-1 text-xs text-ink-soft">{p.note}</p>
                )}
              </div>
              {canDelete && !isLocked && (
                <DeleteButton
                  paymentId={p.id}
                  orderId={orderId}
                  amount={p.amount}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-5 text-center text-sm text-ink-soft">
          Chưa thu khoản nào.
        </p>
      )}

      {remaining > 0 && canCreate && !isLocked && (
        <form
          ref={formRef}
          action={formAction}
          className="space-y-3 border-t border-border bg-bg px-5 py-4"
        >
          <input type="hidden" name="order_id" value={orderId} />

          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              {state.error}
            </div>
          )}

          <div>
            <label htmlFor="amount" className={LABEL}>
              Số tiền thu <span className="text-danger">*</span>
            </label>
            <input
              id="amount"
              name="amount"
              type="number"
              min={1}
              step={1}
              required
              ref={amountRef}
              defaultValue=""
              className={`${INPUT} tabular`}
              placeholder="0"
            />
            <button
              type="button"
              onClick={() => {
                if (amountRef.current) amountRef.current.value = String(remaining);
              }}
              className="mt-1.5 text-xs font-medium text-brand hover:underline"
            >
              Thu nốt {formatMoney(remaining)}
            </button>
          </div>

          <fieldset>
            <legend className={LABEL}>Hình thức</legend>
            <div className="flex gap-2">
              {[
                { value: "transfer", label: "Chuyển khoản" },
                { value: "cash", label: "Tiền mặt" },
              ].map((m, i) => (
                <label
                  key={m.value}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink-soft transition has-checked:border-brand has-checked:bg-brand-soft has-checked:text-ink"
                >
                  <input
                    type="radio"
                    name="method"
                    value={m.value}
                    defaultChecked={i === 0}
                    className="accent-brand"
                  />
                  {m.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="wallet_target" className={LABEL}>
              Tiền vào đâu
            </label>
            <select
              id="wallet_target"
              name="wallet_target"
              className={INPUT}
              defaultValue="personal"
            >
              <option value="personal">Ví cá nhân của tôi</option>
              {walletAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="paid_at" className={LABEL}>
              Thời điểm thu
            </label>
            <input
              id="paid_at"
              name="paid_at"
              type="datetime-local"
              className={INPUT}
            />
            <p className="mt-1 text-xs text-ink-muted">
              Để trống thì lấy thời điểm hiện tại.
            </p>
          </div>

          <div>
            <label htmlFor="payment_note" className={LABEL}>
              Ghi chú
            </label>
            <input
              id="payment_note"
              name="note"
              className={INPUT}
              placeholder="Cọc đợt 1"
            />
          </div>

          <SubmitButton disabled={false} />
        </form>
      )}

      {remaining <= 0 && payments.length > 0 && (
        <p className="border-t border-border bg-ok-soft px-5 py-3 text-center text-sm font-medium text-ok">
          Đã thu đủ
        </p>
      )}

      {isLocked && remaining > 0 && (
        <p className="border-t border-border px-5 py-3 text-center text-xs text-ink-soft">
          Đơn đã khoá nên không ghi nhận thêm thanh toán được.
        </p>
      )}
    </div>
  );
}
