"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, Pencil, Eye, EyeOff, X } from "lucide-react";
import {
  saveProduct,
  toggleProductActive,
  createProductGroup,
  type ProductFormState,
} from "./actions";
import { formatMoney } from "@/lib/format";

export type Product = {
  id: number;
  code: string;
  name: string;
  group_id: number | null;
  groupName: string | null;
  price: number;
  commission_rate: number;
  vat_rate: number;
  pit_rate: number;
  is_active: boolean;
};

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

function percent(value: number) {
  // Postgres trả numeric về dạng chuỗi "5.000", bỏ số 0 thừa cho dễ đọc.
  const n = Number(value);
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, "")}%`;
}

function SaveButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm sản phẩm"}
    </button>
  );
}

export function ProductManager({
  products,
  groups,
  canCreate,
  canEdit,
  canManageGroups,
}: {
  products: Product[];
  groups: { id: number; name: string }[];
  canCreate: boolean;
  canEdit: boolean;
  canManageGroups: boolean;
}) {
  const [state, formAction] = useActionState<ProductFormState, FormData>(
    saveProduct,
    { error: null, ok: false },
  );
  const [groupState, groupAction] = useActionState<ProductFormState, FormData>(
    createProductGroup,
    { error: null, ok: false },
  );

  // Chỉ giữ id chứ không giữ cả object: sau khi lưu, danh sách được nạp lại
  // nên object cũ sẽ lỗi thời, còn id thì luôn tra ra bản mới nhất.
  const [panel, setPanel] = useState<
    { mode: "new" } | { mode: "edit"; id: number } | null
  >(null);

  const editing =
    panel?.mode === "edit"
      ? (products.find((p) => p.id === panel.id) ?? null)
      : null;

  const formRef = useRef<HTMLFormElement>(null);
  const groupFormRef = useRef<HTMLFormElement>(null);

  // Chỉ đụng vào DOM, không gọi setState — đóng form sau khi lưu sẽ khiến
  // React phải render dây chuyền, nên thay bằng báo lưu xong tại chỗ.
  useEffect(() => {
    if (state.ok && panel?.mode === "new") formRef.current?.reset();
  }, [state, panel]);

  useEffect(() => {
    if (groupState.ok) groupFormRef.current?.reset();
  }, [groupState]);

  // Gộp theo nhóm, nhóm chưa đặt tên xuống cuối.
  const grouped = new Map<string, Product[]>();
  for (const p of products) {
    const key = p.groupName ?? "Chưa phân nhóm";
    const list = grouped.get(key);
    if (list) list.push(p);
    else grouped.set(key, [p]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {products.length} sản phẩm · {products.filter((p) => p.is_active).length}{" "}
          đang bán
        </p>
        {canCreate && panel === null && (
          <button
            type="button"
            onClick={() => setPanel({ mode: "new" })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus className="size-4" />
            Thêm sản phẩm
          </button>
        )}
      </div>

      {panel !== null && (
        <form
          // key buộc form dựng lại khi chuyển giữa thêm mới và sửa, nhờ vậy
          // defaultValue được nạp lại mà không cần biến state cho từng ô.
          key={editing?.id ?? "new"}
          ref={formRef}
          action={formAction}
          className="rounded-card border border-border bg-surface p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {editing ? `Sửa ${editing.code}` : "Sản phẩm mới"}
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
              Đã lưu. Bảng bên dưới đã cập nhật.
            </p>
          )}

          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="name" className={LABEL}>
                Tên sản phẩm / dịch vụ <span className="text-danger">*</span>
              </label>
              <input
                id="name"
                name="name"
                required
                defaultValue={editing?.name ?? ""}
                placeholder="Chụp phóng sự cưới trọn gói"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="group_id" className={LABEL}>
                Nhóm
              </label>
              <select
                id="group_id"
                name="group_id"
                defaultValue={editing?.group_id ?? ""}
                className={INPUT}
              >
                <option value="">— Chưa phân nhóm —</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            {!editing && (
              <div>
                <label htmlFor="code" className={LABEL}>
                  Mã riêng
                </label>
                <input
                  id="code"
                  name="code"
                  placeholder="Để trống sẽ tự sinh"
                  className={INPUT}
                />
              </div>
            )}

            <div>
              <label htmlFor="price" className={LABEL}>
                Giá bán (đ)
              </label>
              <input
                id="price"
                name="price"
                type="number"
                min={0}
                step={1}
                defaultValue={editing?.price ?? 0}
                className={`${INPUT} tabular`}
              />
            </div>

            <div>
              <label htmlFor="commission_rate" className={LABEL}>
                Hoa hồng (%)
              </label>
              <input
                id="commission_rate"
                name="commission_rate"
                type="number"
                min={0}
                max={100}
                step="0.001"
                defaultValue={editing?.commission_rate ?? 0}
                className={`${INPUT} tabular`}
              />
            </div>

            <div>
              <label htmlFor="vat_rate" className={LABEL}>
                VAT (%)
              </label>
              <input
                id="vat_rate"
                name="vat_rate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={editing?.vat_rate ?? 0}
                className={`${INPUT} tabular`}
              />
            </div>

            <div>
              <label htmlFor="pit_rate" className={LABEL}>
                Thuế TNCN (%)
              </label>
              <input
                id="pit_rate"
                name="pit_rate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={editing?.pit_rate ?? 0}
                className={`${INPUT} tabular`}
              />
            </div>
          </div>

          <p className="mt-3 text-xs text-ink-muted">
            Tỷ lệ hoa hồng được chụp lại vào từng dòng đơn lúc tạo đơn, nên sửa ở
            đây không làm thay đổi đơn cũ.
          </p>

          <div className="mt-4 flex justify-end">
            <SaveButton editing={Boolean(editing)} />
          </div>
        </form>
      )}

      {canManageGroups && (
        <form
          ref={groupFormRef}
          action={groupAction}
          className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4"
        >
          <div className="min-w-56 flex-1">
            <label htmlFor="group_name" className={LABEL}>
              Thêm nhóm sản phẩm
            </label>
            <input
              id="group_name"
              name="group_name"
              placeholder="Album, Váy cưới, Dịch vụ thêm…"
              className={INPUT}
            />
            {groupState.error && (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {groupState.error}
              </p>
            )}
          </div>
          <button
            type="submit"
            className="rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
          >
            Thêm nhóm
          </button>
        </form>
      )}

      {products.length === 0 ? (
        <div className="rounded-card border border-border bg-surface px-5 py-12 text-center">
          <p className="text-sm font-medium text-ink">Chưa có sản phẩm nào</p>
          <p className="mt-1 text-sm text-ink-soft">
            Thêm bảng giá để khỏi gõ tay giá cho từng đơn.
          </p>
        </div>
      ) : (
        [...grouped.entries()].map(([groupName, items]) => (
          <div
            key={groupName}
            className="overflow-hidden rounded-card border border-border bg-surface"
          >
            <h2 className="border-b border-border px-5 py-3 text-sm font-semibold text-ink">
              {groupName}
              <span className="ms-2 font-normal text-ink-muted">
                {items.length}
              </span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-ink-soft">
                    <th className="px-5 py-2.5 font-medium">Mã</th>
                    <th className="px-3 py-2.5 font-medium">Tên</th>
                    <th className="px-3 py-2.5 text-right font-medium">Giá bán</th>
                    <th className="px-3 py-2.5 text-right font-medium">Hoa hồng</th>
                    <th className="px-3 py-2.5 text-right font-medium">VAT</th>
                    <th className="px-5 py-2.5 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr
                      key={p.id}
                      className={`border-b border-border last:border-0 ${
                        p.is_active ? "" : "bg-bg/60"
                      }`}
                    >
                      <td className="tabular px-5 py-3 text-ink-soft">{p.code}</td>
                      <td className="px-3 py-3">
                        <span className={p.is_active ? "text-ink" : "text-ink-muted"}>
                          {p.name}
                        </span>
                        {!p.is_active && (
                          <span className="ms-2 rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                            Đã ẩn
                          </span>
                        )}
                      </td>
                      <td className="tabular px-3 py-3 text-right font-medium text-ink">
                        {formatMoney(p.price)}
                      </td>
                      <td className="tabular px-3 py-3 text-right text-ink-soft">
                        {percent(p.commission_rate)}
                      </td>
                      <td className="tabular px-3 py-3 text-right text-ink-soft">
                        {percent(p.vat_rate)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPanel({ mode: "edit", id: p.id })
                                }
                                aria-label={`Sửa ${p.name}`}
                                className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                              >
                                <Pencil className="size-4" />
                              </button>
                              <form action={toggleProductActive}>
                                <input type="hidden" name="id" value={p.id} />
                                <input
                                  type="hidden"
                                  name="active"
                                  value={String(!p.is_active)}
                                />
                                <button
                                  type="submit"
                                  aria-label={
                                    p.is_active
                                      ? `Ẩn ${p.name}`
                                      : `Hiện lại ${p.name}`
                                  }
                                  className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                                >
                                  {p.is_active ? (
                                    <EyeOff className="size-4" />
                                  ) : (
                                    <Eye className="size-4" />
                                  )}
                                </button>
                              </form>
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
        ))
      )}
    </div>
  );
}
