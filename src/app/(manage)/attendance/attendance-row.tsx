"use client";

import { useActionState } from "react";
import { setAttendance, clearAttendance } from "./actions";
import type { AttendanceState } from "./actions";

export type Status = "present" | "half_day" | "leave" | "absent";

export const STATUS_LABEL: Record<Status, string> = {
  present: "Có mặt",
  half_day: "Nửa ngày",
  leave: "Nghỉ phép",
  absent: "Vắng",
};

const STATUS_STYLE: Record<Status, string> = {
  present: "bg-ok-soft text-ok",
  half_day: "bg-warn-soft text-warn",
  leave: "bg-brand-soft text-brand",
  absent: "bg-danger-soft text-danger",
};

const EMPTY: AttendanceState = { error: null, ok: false };

export function AttendanceRow({
  staffId,
  name,
  code,
  workDate,
  current,
  monthDays,
  canEdit,
}: {
  staffId: number;
  name: string;
  code: string;
  workDate: string;
  current: Status | null;
  monthDays: number;
  canEdit: boolean;
}) {
  const [setState, setAction, setPending] = useActionState(setAttendance, EMPTY);
  const [clearState, clearActionFn, clearPending] = useActionState(clearAttendance, EMPTY);
  const problem = setState.error ?? clearState.error;

  return (
    <li className="px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{name}</p>
          <p className="mt-0.5 text-xs text-ink-muted">
            <span className="tabular">{code}</span>
            {` · ${monthDays} công trong tháng`}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1">
          {!canEdit ? (
            current ? (
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[current]}`}>
                {STATUS_LABEL[current]}
              </span>
            ) : (
              <span className="text-xs text-ink-muted">chưa chấm</span>
            )
          ) : (
            <>
              {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                <form key={s} action={setAction}>
                  <input type="hidden" name="staff_id" value={staffId} />
                  <input type="hidden" name="work_date" value={workDate} />
                  <input type="hidden" name="status" value={s} />
                  <button
                    type="submit"
                    disabled={setPending || clearPending}
                    aria-pressed={current === s}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                      current === s
                        ? STATUS_STYLE[s]
                        : "bg-bg text-ink-muted hover:text-ink"
                    }`}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                </form>
              ))}
              {current && (
                <form action={clearActionFn}>
                  <input type="hidden" name="staff_id" value={staffId} />
                  <input type="hidden" name="work_date" value={workDate} />
                  <button
                    type="submit"
                    disabled={setPending || clearPending}
                    className="rounded-lg px-2 py-1 text-xs text-ink-muted transition hover:text-danger disabled:opacity-50"
                  >
                    Bỏ chấm
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
      {problem && <p className="mt-1 text-xs text-danger">{problem}</p>}
    </li>
  );
}
