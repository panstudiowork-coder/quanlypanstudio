"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signUp, type SignUpState } from "./actions";

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang tạo…" : "Tạo tài khoản"}
    </button>
  );
}

export function SignUpForm() {
  const [state, formAction] = useActionState<SignUpState, FormData>(signUp, {
    error: null,
    done: false,
    needsConfirm: false,
  });

  if (state.done && state.needsConfirm) {
    return (
      <div className="rounded-card border border-border bg-surface p-6 text-center">
        <p className="text-sm font-medium text-ink">Kiểm tra hộp thư</p>
        <p className="mt-2 text-sm text-ink-soft">
          Chúng tôi vừa gửi một liên kết xác nhận. Bấm vào đó rồi quay lại đăng
          nhập.
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-card border border-border bg-surface p-6 shadow-sm"
    >
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {state.error}
        </div>
      )}

      <div>
        <label htmlFor="email" className={LABEL}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="ban@studio.vn"
          className={INPUT}
        />
      </div>

      <div>
        <label htmlFor="password" className={LABEL}>
          Mật khẩu
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Ít nhất 8 ký tự"
          className={INPUT}
        />
      </div>

      <div>
        <label htmlFor="confirm" className={LABEL}>
          Nhập lại mật khẩu
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={INPUT}
        />
      </div>

      <SubmitButton />

      <p className="text-xs text-ink-muted">
        Tài khoản chỉ vào được hệ thống nếu studio đã tạo hồ sơ nhân viên cho
        email này.
      </p>
    </form>
  );
}
