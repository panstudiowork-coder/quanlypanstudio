"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, Pencil, UserCheck, UserX, X, ShieldCheck } from "lucide-react";
import {
  saveStaff,
  toggleStaffActive,
  createStaffAccount,
  resetStaffPassword,
  type StaffFormState,
} from "./actions";
import { MIN_PASSWORD } from "./constants";
import { formatMoney } from "@/lib/format";

export type StaffRow = {
  id: number;
  code: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  branch_id: number | null;
  department_id: number | null;
  role_id: number | null;
  level_id: number | null;
  base_salary: number;
  hired_on: string | null;
  is_owner: boolean;
  is_active: boolean;
  hasAccount: boolean;
  roleName: string | null;
  branchName: string | null;
  levelName: string | null;
};

type Option = { id: number; name: string };

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

/**
 * Ô đặt mật khẩu cho một hồ sơ, dùng chung cho hai việc: tạo tài khoản mới
 * và đặt lại mật khẩu đã có.
 *
 * Ô mật khẩu để type="text" cố ý: chủ studio phải đọc được mật khẩu mình vừa
 * đặt để còn nhắn cho nhân viên, giấu đi thành chấm tròn chỉ tổ gõ nhầm.
 */
function PasswordAction({
  staffId,
  name,
  serverAction,
  openLabel,
  tone = "brand",
}: {
  staffId: number;
  name: string;
  serverAction: (prev: StaffFormState, data: FormData) => Promise<StaffFormState>;
  openLabel: string;
  tone?: "brand" | "muted";
}) {
  const [state, action, pending] = useActionState(serverAction, {
    error: null,
    ok: false,
  } as StaffFormState);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mt-1 block text-xs transition ${
          tone === "brand"
            ? "text-brand hover:text-brand-hover"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        {openLabel}
      </button>
    );
  }

  return (
    <form action={action} className="mt-1.5 space-y-1.5">
      <input type="hidden" name="staff_id" value={staffId} />
      <input
        name="password"
        type="text"
        required
        minLength={MIN_PASSWORD}
        placeholder="Mật khẩu mới"
        aria-label={`Mật khẩu cho ${name}`}
        autoComplete="off"
        className="w-40 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-brand"
      />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-2.5 py-1 text-xs font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
        >
          {pending ? "Đang lưu…" : "Lưu"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-ink-muted transition hover:text-ink"
        >
          Thôi
        </button>
      </div>
      {state.error && <p className="w-44 text-xs text-danger">{state.error}</p>}
      {state.note && <p className="w-44 text-xs text-warn">{state.note}</p>}
      {state.ok && !state.note && (
        <p className="w-44 text-xs text-ok">Xong.</p>
      )}
    </form>
  );
}

function SaveButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm nhân viên"}
    </button>
  );
}

function Select({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string;
  label: string;
  options: Option[];
  defaultValue: number | null | undefined;
}) {
  return (
    <div>
      <label htmlFor={name} className={LABEL}>
        {label}
      </label>
      <select
        id={name}
        name={name}
        defaultValue={defaultValue ?? ""}
        className={INPUT}
      >
        <option value="">— Chưa chọn —</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function StaffManager({
  staffList,
  roles,
  branches,
  departments,
  levels,
  myId,
  canCreate,
  canEdit,
}: {
  staffList: StaffRow[];
  roles: Option[];
  branches: Option[];
  departments: Option[];
  levels: Option[];
  myId: number;
  canCreate: boolean;
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState<StaffFormState, FormData>(
    saveStaff,
    { error: null, ok: false },
  );

  const [panel, setPanel] = useState<
    { mode: "new" } | { mode: "edit"; id: number } | null
  >(null);

  const editing =
    panel?.mode === "edit"
      ? (staffList.find((s) => s.id === panel.id) ?? null)
      : null;

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && panel?.mode === "new") formRef.current?.reset();
  }, [state, panel]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {staffList.length} nhân viên ·{" "}
          {staffList.filter((s) => s.hasAccount).length} đã có tài khoản
        </p>
        {canCreate && panel === null && (
          <button
            type="button"
            onClick={() => setPanel({ mode: "new" })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus className="size-4" />
            Thêm nhân viên
          </button>
        )}
      </div>

      {panel !== null && (
        <form
          key={editing?.id ?? "new"}
          ref={formRef}
          action={formAction}
          className="rounded-card border border-border bg-surface p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {editing ? `Sửa ${editing.code}` : "Nhân viên mới"}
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
              className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
                state.note
                  ? "border-warn/30 bg-warn-soft text-warn"
                  : "border-ok/30 bg-ok-soft text-ok"
              }`}
            >
              {state.note ??
                "Đã lưu. Có đặt mật khẩu thì tài khoản đã tạo xong, nhân viên đăng nhập được ngay. Để trống thì họ tự đăng ký bằng đúng email này."}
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
                placeholder="Nguyễn Văn A"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="email" className={LABEL}>
                Email {!editing && <span className="text-danger">*</span>}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required={!editing}
                defaultValue={editing?.email ?? ""}
                placeholder="nhanvien@studio.vn"
                className={INPUT}
              />
            </div>

            {!editing && (
              <div>
                <label htmlFor="password" className={LABEL}>
                  Mật khẩu đăng nhập
                </label>
                <input
                  id="password"
                  name="password"
                  type="text"
                  minLength={MIN_PASSWORD}
                  placeholder={`Để trống nếu để họ tự đăng ký`}
                  autoComplete="off"
                  className={INPUT}
                />
                <p className="mt-1.5 text-xs text-ink-muted">
                  Điền vào thì tài khoản được tạo luôn, nhân viên đăng nhập
                  được ngay mà không cần xác nhận email. Tối thiểu{" "}
                  {MIN_PASSWORD} ký tự. Nhớ nhắn lại mật khẩu cho họ.
                </p>
              </div>
            )}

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

            <Select
              name="role_id"
              label="Nhóm quyền"
              options={roles}
              defaultValue={editing?.role_id}
            />
            <Select
              name="branch_id"
              label="Chi nhánh"
              options={branches}
              defaultValue={editing?.branch_id}
            />
            <Select
              name="department_id"
              label="Bộ phận"
              options={departments}
              defaultValue={editing?.department_id}
            />
            <Select
              name="level_id"
              label="Cấp bậc"
              options={levels}
              defaultValue={editing?.level_id}
            />

            <div>
              <label htmlFor="base_salary" className={LABEL}>
                Lương cứng (đ)
              </label>
              <input
                id="base_salary"
                name="base_salary"
                type="number"
                min={0}
                step={1}
                defaultValue={editing?.base_salary ?? 0}
                className={`${INPUT} tabular`}
              />
            </div>

            <div>
              <label htmlFor="hired_on" className={LABEL}>
                Ngày vào làm
              </label>
              <input
                id="hired_on"
                name="hired_on"
                type="date"
                defaultValue={editing?.hired_on ?? ""}
                className={INPUT}
              />
            </div>
          </div>

          <p className="mt-3 text-xs text-ink-muted">
            Cấp bậc đi kèm hệ số hoa hồng, được chụp lại vào đơn lúc phân công
            nên đổi cấp bậc không ảnh hưởng đơn cũ.
          </p>

          <div className="mt-4 flex justify-end">
            <SaveButton editing={Boolean(editing)} />
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-ink-soft">
                <th className="px-5 py-2.5 font-medium">Mã</th>
                <th className="px-3 py-2.5 font-medium">Họ tên</th>
                <th className="px-3 py-2.5 font-medium">Nhóm quyền</th>
                <th className="px-3 py-2.5 font-medium">Chi nhánh</th>
                <th className="px-3 py-2.5 font-medium">Cấp bậc</th>
                <th className="px-3 py-2.5 text-right font-medium">Lương cứng</th>
                <th className="px-3 py-2.5 font-medium">Tài khoản</th>
                <th className="px-5 py-2.5 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((s) => (
                <tr
                  key={s.id}
                  className={`border-b border-border last:border-0 ${
                    s.is_active ? "" : "bg-bg/60"
                  }`}
                >
                  <td className="tabular px-5 py-3 text-ink-soft">{s.code}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`font-medium ${s.is_active ? "text-ink" : "text-ink-muted"}`}
                    >
                      {s.full_name}
                    </span>
                    {s.is_owner && (
                      <span className="ms-2 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
                        <ShieldCheck className="size-3" />
                        Chủ studio
                      </span>
                    )}
                    {!s.is_active && (
                      <span className="ms-2 rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                        Đã nghỉ
                      </span>
                    )}
                    {s.email && (
                      <p className="text-xs text-ink-muted">{s.email}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">
                    {s.is_owner ? "Toàn quyền" : (s.roleName ?? "—")}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">
                    {s.branchName ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">
                    {s.levelName ?? "—"}
                  </td>
                  <td className="tabular px-3 py-3 text-right text-ink-soft">
                    {s.base_salary ? formatMoney(s.base_salary) : "—"}
                  </td>
                  <td className="px-3 py-3">
                    {s.hasAccount ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs text-ok">
                          <UserCheck className="size-3.5" />
                          Đã đăng ký
                        </span>
                        {/* Mật khẩu chủ studio chỉ chính người đó đổi được,
                            nếu không một Quản lý sẽ chiếm được toàn quyền. */}
                        {canCreate && (!s.is_owner || s.id === myId) && (
                          <PasswordAction
                            staffId={s.id}
                            name={s.full_name}
                            serverAction={resetStaffPassword}
                            openLabel={
                              s.id === myId
                                ? "Đổi mật khẩu của tôi"
                                : "Đặt lại mật khẩu"
                            }
                            tone="muted"
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs text-warn">
                          <UserX className="size-3.5" />
                          Chờ đăng ký
                        </span>
                        {canCreate && (
                          <PasswordAction
                            staffId={s.id}
                            name={s.full_name}
                            serverAction={createStaffAccount}
                            openLabel="Tạo tài khoản"
                          />
                        )}
                      </>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPanel({ mode: "edit", id: s.id })}
                            aria-label={`Sửa ${s.full_name}`}
                            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                          >
                            <Pencil className="size-4" />
                          </button>
                          {s.id !== myId && !s.is_owner && (
                            <form action={toggleStaffActive}>
                              <input type="hidden" name="id" value={s.id} />
                              <input
                                type="hidden"
                                name="active"
                                value={String(!s.is_active)}
                              />
                              <button
                                type="submit"
                                aria-label={
                                  s.is_active
                                    ? `Đánh dấu ${s.full_name} đã nghỉ`
                                    : `Cho ${s.full_name} đi làm lại`
                                }
                                className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                              >
                                {s.is_active ? (
                                  <UserX className="size-4" />
                                ) : (
                                  <UserCheck className="size-4" />
                                )}
                              </button>
                            </form>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
