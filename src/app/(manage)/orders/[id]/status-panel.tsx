"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Lock, LockOpen } from "lucide-react";
import {
  changeOrderStatus,
  toggleOrderLock,
  type StatusFormState,
} from "../actions";

type Status = { id: number; name: string; color: string };

function StatusButton({
  status,
  isCurrent,
  disabled,
}: {
  status: Status;
  isCurrent: boolean;
  disabled: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="status_id"
      value={status.id}
      disabled={isCurrent || disabled || pending}
      aria-current={isCurrent ? "step" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
        isCurrent
          ? "cursor-default border-brand bg-brand-soft text-brand"
          : "border-border text-ink-soft hover:border-brand/40 hover:bg-bg hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:bg-transparent"
      }`}
    >
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: status.color }}
        aria-hidden="true"
      />
      {status.name}
    </button>
  );
}

function LockButton({ isLocked }: { isLocked: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink disabled:opacity-60"
    >
      {isLocked ? (
        <>
          <LockOpen className="size-3.5" />
          Mở khoá đơn
        </>
      ) : (
        <>
          <Lock className="size-3.5" />
          Khoá đơn
        </>
      )}
    </button>
  );
}

export function StatusPanel({
  orderId,
  currentStatusId,
  statuses,
  isLocked,
  canChangeStatus,
  canLock,
}: {
  orderId: number;
  currentStatusId: number;
  statuses: Status[];
  isLocked: boolean;
  canChangeStatus: boolean;
  canLock: boolean;
}) {
  const [statusState, statusAction] = useActionState<StatusFormState, FormData>(
    changeOrderStatus,
    { error: null },
  );
  const [lockState, lockAction] = useActionState<StatusFormState, FormData>(
    toggleOrderLock,
    { error: null },
  );

  const error = statusState.error ?? lockState.error;

  return (
    <div className="rounded-card border border-border bg-surface p-4">
      {error && (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <form action={statusAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="order_id" value={orderId} />
          <span className="mr-1 text-xs font-medium tracking-wide text-ink-muted uppercase">
            Trạng thái
          </span>
          {statuses.map((s) => (
            <StatusButton
              key={s.id}
              status={s}
              isCurrent={s.id === currentStatusId}
              // Đơn đã khoá thì không đổi trạng thái được nữa; nút mở khoá
              // vẫn còn đó cho chủ studio.
              disabled={!canChangeStatus || isLocked}
            />
          ))}
        </form>

        {canLock && (
          <form action={lockAction} className="ms-auto">
            <input type="hidden" name="order_id" value={orderId} />
            <input type="hidden" name="lock" value={String(!isLocked)} />
            <LockButton isLocked={isLocked} />
          </form>
        )}
      </div>

      {isLocked && (
        <p className="mt-3 text-xs text-ink-soft">
          Đơn đã chốt sổ. Mọi thay đổi về sản phẩm, thanh toán và trạng thái đều
          bị chặn cho đến khi chủ studio mở khoá.
        </p>
      )}
    </div>
  );
}
