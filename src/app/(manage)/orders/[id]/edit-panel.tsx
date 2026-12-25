"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Pencil, X, Plus, Trash2 } from "lucide-react";
import {
  updateOrderInfo,
  deleteOrder,
  updateOrderAssignments,
  updateOrderItems,
  type EditOrderState,
} from "../actions";
import { isoToLocalInput, formatMoney } from "@/lib/format";

type Option = { id: number; name: string };
type StaffOption = { id: number; code: string; full_name: string };
type ProductOption = { id: number; code: string; name: string; price: number };

type ItemLine = {
  key: number;
  id: number | null;
  productId: number | null;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
};

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1 block text-xs font-medium text-ink-soft";

const ROLE_OPTIONS = [
  { role: "consult", label: "Tư vấn" },
  { role: "shoot", label: "Thợ chụp" },
  { role: "camera", label: "Thợ quay phim" },
  { role: "edit", label: "Chỉnh sửa" },
  { role: "support", label: "Hỗ trợ" },
  { role: "makeup", label: "Trang điểm" },
];

function SubmitBtn({ label = "Lưu" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : label}
    </button>
  );
}

type Assignment = { key: number; role: string; staffId: number | null };

function AssignmentEditor({
  initial,
  staffList,
}: {
  initial: { role_type: string; staff_id: number }[];
  staffList: StaffOption[];
}) {
  const [rows, setRows] = useState<Assignment[]>(() => {
    if (initial.length === 0) {
      return [{ key: 1, role: "shoot", staffId: null }];
    }
    return initial.map((a, i) => ({
      key: i + 1,
      role: a.role_type,
      staffId: a.staff_id,
    }));
  });

  return (
    <div className="space-y-2">
      <input
        type="hidden"
        name="assignments_json"
        value={JSON.stringify(
          rows
            .filter((r) => r.staffId !== null)
            .map(({ role, staffId }) => ({ role, staffId })),
        )}
      />
      {rows.map((row, idx) => (
        <div
          key={row.key}
          className="flex items-end gap-2"
        >
          <div className="w-36">
            {idx === 0 && <span className={LABEL}>Vai trò</span>}
            <select
              className={INPUT}
              value={row.role}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((r) =>
                    r.key === row.key ? { ...r, role: e.target.value } : r,
                  ),
                )
              }
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.role} value={r.role}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 flex-1">
            {idx === 0 && <span className={LABEL}>Nhân viên</span>}
            <select
              className={INPUT}
              value={row.staffId ?? ""}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((r) =>
                    r.key === row.key
                      ? {
                          ...r,
                          staffId: e.target.value
                            ? Number(e.target.value)
                            : null,
                        }
                      : r,
                  ),
                )
              }
            >
              <option value="">— Chưa chọn —</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.code})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              setRows((prev) =>
                prev.length === 1
                  ? prev
                  : prev.filter((r) => r.key !== row.key),
              )
            }
            disabled={rows.length === 1}
            className="shrink-0 rounded-lg border border-border p-2 text-ink-muted transition hover:border-danger/40 hover:text-danger disabled:opacity-40"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows((prev) => [
            ...prev,
            {
              key: Math.max(0, ...prev.map((r) => r.key)) + 1,
              role: "shoot",
              staffId: null,
            },
          ])
        }
        className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
      >
        <Plus className="size-3" />
        Thêm nhân viên
      </button>
    </div>
  );
}

export function EditOrderButton({
  orderId,
  canEdit,
  currentValues,
  currentAssignments,
  categories,
  channels,
  sources,
  campaigns,
  customers,
  staffList,
}: {
  orderId: number;
  canEdit: boolean;
  currentValues: {
    customer_id: number | null;
    shoot_at: string | null;
    select_at: string | null;
    edit_due_at: string | null;
    deliver_at: string | null;
    makeup_at: string | null;
    ceremony_at: string | null;
    category_id: number | null;
    campaign_id: number | null;
    channel_id: number | null;
    source_id: number | null;
    referrer_id: number | null;
    wedding_outfit: string | null;
    wedding_note: string | null;
    note: string | null;
  };
  currentAssignments: { role_type: string; staff_id: number }[];
  categories: Option[];
  channels: Option[];
  sources: Option[];
  campaigns: Option[];
  customers: { id: number; full_name: string }[];
  staffList: StaffOption[];
}) {
  const [editing, setEditing] = useState(false);
  const [state, formAction] = useActionState<EditOrderState, FormData>(
    async (prev, fd) => {
      // Lưu cả thông tin đơn lẫn phân công cùng lúc
      const [infoResult, assignResult] = await Promise.all([
        updateOrderInfo(prev, fd),
        updateOrderAssignments(prev, fd),
      ]);
      if (infoResult.error) return infoResult;
      if (assignResult.error) return assignResult;
      setEditing(false);
      return { error: null, ok: true };
    },
    { error: null, ok: false },
  );

  if (!canEdit) return null;

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
      >
        <Pencil className="size-3.5" />
        Sửa thông tin
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="rounded-card border border-brand/30 bg-surface p-5 shadow-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Chỉnh sửa đơn hàng</h3>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-lg border border-border p-1.5 text-ink-muted hover:bg-bg hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      {state.error && (
        <div className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </div>
      )}

      <input type="hidden" name="order_id" value={orderId} />

      <div className="space-y-5">
        {/* --- Khách hàng --- */}
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Khách hàng
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Đổi khách hàng</label>
              <select
                name="customer_id"
                className={INPUT}
                defaultValue={currentValues.customer_id ?? ""}
              >
                <option value="">— Giữ nguyên —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL}>Người giới thiệu</label>
              <select
                name="referrer_id"
                className={INPUT}
                defaultValue={currentValues.referrer_id ?? ""}
              >
                <option value="">— Không có —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        {/* --- Lịch hẹn --- */}
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Lịch hẹn
          </legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "shoot_at", label: "Ngày chụp", value: currentValues.shoot_at },
              { name: "select_at", label: "Ngày chọn ảnh", value: currentValues.select_at },
              { name: "edit_due_at", label: "Hạn chỉnh sửa", value: currentValues.edit_due_at },
              { name: "deliver_at", label: "Ngày giao ảnh", value: currentValues.deliver_at },
              { name: "makeup_at", label: "Giờ makeup", value: currentValues.makeup_at },
              { name: "ceremony_at", label: "Giờ ăn hỏi", value: currentValues.ceremony_at },
            ].map((f) => (
              <div key={f.name}>
                <label className={LABEL}>{f.label}</label>
                <input
                  name={f.name}
                  type="datetime-local"
                  className={INPUT}
                  defaultValue={isoToLocalInput(f.value)}
                />
              </div>
            ))}
          </div>
        </fieldset>

        {/* --- Dịch vụ ngày cưới --- */}
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Dịch vụ ngày cưới
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Váy, áo dài, vest, đồ bê tráp</label>
              <textarea
                name="wedding_outfit"
                rows={2}
                className={INPUT}
                defaultValue={currentValues.wedding_outfit ?? ""}
              />
            </div>
            <div>
              <label className={LABEL}>Ghi chú ngày cưới</label>
              <textarea
                name="wedding_note"
                rows={2}
                className={INPUT}
                defaultValue={currentValues.wedding_note ?? ""}
              />
            </div>
          </div>
        </fieldset>

        {/* --- Phân công --- */}
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Phân công
          </legend>
          <AssignmentEditor
            initial={currentAssignments}
            staffList={staffList}
          />
        </fieldset>

        {/* --- Phân loại --- */}
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Phân loại
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { name: "category_id", label: "Hạng mục", options: categories, value: currentValues.category_id },
              { name: "campaign_id", label: "Chiến dịch", options: campaigns, value: currentValues.campaign_id },
              { name: "channel_id", label: "Kênh kết nối", options: channels, value: currentValues.channel_id },
              { name: "source_id", label: "Nguồn khách", options: sources, value: currentValues.source_id },
            ].map((f) => (
              <div key={f.name}>
                <label className={LABEL}>{f.label}</label>
                <select
                  name={f.name}
                  className={INPUT}
                  defaultValue={f.value ?? ""}
                >
                  <option value="">— Chưa chọn —</option>
                  {f.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </fieldset>

        {/* --- Ghi chú --- */}
        <div>
          <label className={LABEL}>Ghi chú</label>
          <textarea
            name="note"
            rows={2}
            className={INPUT}
            defaultValue={currentValues.note ?? ""}
          />
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-lg border border-border px-4 py-2 text-sm text-ink-soft transition hover:bg-bg hover:text-ink"
        >
          Huỷ
        </button>
        <SubmitBtn />
      </div>
    </form>
  );
}

/* ================================================================== */
/* Chỉnh sửa sản phẩm & giảm giá đơn                                 */
/* ================================================================== */

function ItemsEditor({
  initial,
  products,
}: {
  initial: ItemLine[];
  products: ProductOption[];
}) {
  const [rows, setRows] = useState<ItemLine[]>(() =>
    initial.length > 0
      ? initial
      : [{ key: 1, id: null, productId: null, name: "", qty: 1, unitPrice: 0, discount: 0 }],
  );

  const updateRow = (key: number, patch: Partial<ItemLine>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const total = rows.reduce((s, r) => s + r.qty * r.unitPrice - r.discount, 0);

  return (
    <div className="space-y-2">
      <input
        type="hidden"
        name="items_json"
        value={JSON.stringify(
          rows
            .filter((r) => r.name.trim())
            .map(({ id, productId, name, qty, unitPrice, discount }) => ({
              id, productId, name, qty, unitPrice, discount,
            })),
        )}
      />
      {rows.map((row, idx) => (
        <div key={row.key} className="grid grid-cols-12 items-end gap-2">
          <div className="col-span-5">
            {idx === 0 && <span className={LABEL}>Nội dung</span>}
            <input
              className={INPUT}
              placeholder="Tên sản phẩm / dịch vụ"
              value={row.name}
              onChange={(e) => updateRow(row.key, { name: e.target.value })}
              list={`products-${row.key}`}
            />
            <datalist id={`products-${row.key}`}>
              {products.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.code} — {formatMoney(p.price)}
                </option>
              ))}
            </datalist>
          </div>
          <div className="col-span-1">
            {idx === 0 && <span className={LABEL}>SL</span>}
            <input
              type="number"
              min={1}
              className={INPUT}
              value={row.qty}
              onChange={(e) => updateRow(row.key, { qty: Number(e.target.value) || 1 })}
            />
          </div>
          <div className="col-span-2">
            {idx === 0 && <span className={LABEL}>Đơn giá</span>}
            <input
              type="number"
              min={0}
              className={INPUT}
              value={row.unitPrice}
              onChange={(e) => updateRow(row.key, { unitPrice: Number(e.target.value) || 0 })}
            />
          </div>
          <div className="col-span-2">
            {idx === 0 && <span className={LABEL}>Chiết khấu</span>}
            <input
              type="number"
              min={0}
              className={INPUT}
              value={row.discount}
              onChange={(e) => updateRow(row.key, { discount: Number(e.target.value) || 0 })}
            />
          </div>
          <div className="col-span-1">
            {idx === 0 && <span className={LABEL}>Thành tiền</span>}
            <div className="px-1 py-2 text-right text-sm font-medium text-ink">
              {formatMoney(row.qty * row.unitPrice - row.discount)}
            </div>
          </div>
          <div className="col-span-1">
            {idx === 0 && <span className={LABEL}>&nbsp;</span>}
            <button
              type="button"
              onClick={() =>
                setRows((prev) =>
                  prev.length === 1 ? prev : prev.filter((r) => r.key !== row.key),
                )
              }
              disabled={rows.length === 1}
              className="rounded-lg border border-border p-2 text-ink-muted transition hover:border-danger/40 hover:text-danger disabled:opacity-40"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() =>
            setRows((prev) => [
              ...prev,
              {
                key: Math.max(0, ...prev.map((r) => r.key)) + 1,
                id: null,
                productId: null,
                name: "",
                qty: 1,
                unitPrice: 0,
                discount: 0,
              },
            ])
          }
          className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          <Plus className="size-3" />
          Thêm dòng
        </button>
        <span className="text-sm font-semibold text-ink">
          Tổng: {formatMoney(total)}
        </span>
      </div>
    </div>
  );
}

export function EditOrderItemsButton({
  orderId,
  canEdit,
  currentItems,
  currentDiscountAmount,
  products,
}: {
  orderId: number;
  canEdit: boolean;
  currentItems: {
    id: number;
    product_id: number | null;
    product_name_snapshot: string;
    qty: number;
    unit_price: number;
    discount: number;
    sort_order: number;
  }[];
  currentDiscountAmount: number;
  products: ProductOption[];
}) {
  const [editing, setEditing] = useState(false);
  const [state, formAction] = useActionState<EditOrderState, FormData>(
    async (prev, fd) => {
      const result = await updateOrderItems(prev, fd);
      if (result.ok) setEditing(false);
      return result;
    },
    { error: null, ok: false },
  );

  if (!canEdit) return null;

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
      >
        <Pencil className="size-3.5" />
        Sửa sản phẩm & giá
      </button>
    );
  }

  const initialItems: ItemLine[] = [...currentItems]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((it, i) => ({
      key: i + 1,
      id: it.id,
      productId: it.product_id,
      name: it.product_name_snapshot,
      qty: it.qty,
      unitPrice: it.unit_price,
      discount: it.discount,
    }));

  return (
    <form
      action={formAction}
      className="rounded-card border border-brand/30 bg-surface p-5 shadow-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Chỉnh sửa sản phẩm & giá</h3>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-lg border border-border p-1.5 text-ink-muted hover:bg-bg hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      {state.error && (
        <div className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </div>
      )}

      <input type="hidden" name="order_id" value={orderId} />

      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Sản phẩm & dịch vụ
          </legend>
          <ItemsEditor initial={initialItems} products={products} />
        </fieldset>

        <div className="max-w-xs">
          <label className={LABEL}>Giảm giá đơn hàng</label>
          <input
            type="number"
            name="discount_amount"
            min={0}
            className={INPUT}
            defaultValue={currentDiscountAmount}
          />
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-lg border border-border px-4 py-2 text-sm text-ink-soft transition hover:bg-bg hover:text-ink"
        >
          Huỷ
        </button>
        <SubmitBtn />
      </div>
    </form>
  );
}

/* ================================================================== */
/* Nút xoá đơn hàng                                                  */
/* ================================================================== */

export function DeleteOrderButton({
  orderId,
  canDelete,
}: {
  orderId: number;
  canDelete: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction] = useActionState(deleteOrder, {
    error: null,
    ok: false,
  });

  if (!canDelete) return null;

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 px-3 py-1.5 text-sm font-medium text-danger transition hover:bg-danger-soft"
      >
        <Trash2 className="size-3.5" />
        Xoá đơn
      </button>
    );
  }

  return (
    <form action={formAction} className="rounded-lg border border-danger/30 bg-danger-soft p-3">
      <input type="hidden" name="order_id" value={orderId} />
      <p className="mb-2 text-sm text-danger">
        Bạn có chắc muốn xoá đơn hàng này? Thao tác không thể hoàn tác. Toàn bộ
        thanh toán, lịch sử, album và phân công cũng bị xoá theo.
      </p>
      {state.error && (
        <p className="mb-2 text-sm font-medium text-danger">{state.error}</p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          className="rounded-lg bg-danger px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-danger/80"
        >
          Xoá hẳn
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-lg border border-border px-3 py-1.5 text-sm text-ink-soft transition hover:bg-bg"
        >
          Huỷ
        </button>
      </div>
    </form>
  );
}
