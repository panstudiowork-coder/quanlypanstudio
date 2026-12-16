"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus, X, Undo2 } from "lucide-react";
import { saveItem, createRental, returnRental } from "./actions";
import type { WardrobeState } from "./actions";
import { formatMoney, formatDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

export type Item = {
  id: number;
  code: string;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  size: string | null;
  color: string | null;
  buyPrice: number;
  rentalPrice: number;
  isActive: boolean;
  note: string | null;
  rentalId: number | null;
  takenOn: string | null;
  dueOn: string | null;
  customerName: string | null;
};

export type Option = { id: number; name: string };

const EMPTY: WardrobeState = { error: null, ok: false };

function ReturnButton({ rentalId, onClick }: { rentalId: number; onClick: () => void }) {
  const [state, action, pending] = useActionState(returnRental, EMPTY);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="rental_id" value={rentalId} />
      <button
        type="submit"
        // Xoá luôn ô "đang mở form cho thuê" của bộ này, không thì nhận đồ
        // xong form cũ lại bật lên như vừa bấm Cho thuê.
        onClick={onClick}
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-ok-soft px-2.5 py-1.5 text-xs font-medium text-ok transition hover:brightness-95 disabled:opacity-50"
      >
        <Undo2 className="size-3.5" />
        Nhận lại đồ
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

function RentForm({
  item,
  customers,
  onClose,
}: {
  item: Item;
  customers: Option[];
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(createRental, EMPTY);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="mt-2 space-y-3 rounded-lg bg-bg p-3">
      <input type="hidden" name="item_id" value={item.id} />
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink">Cho thuê {item.name}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng biểu mẫu cho thuê"
          className="rounded-lg p-1 text-ink-muted transition hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <select
        name="customer_id"
        aria-label="Khách thuê"
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
      >
        <option value="">— Chọn khách —</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-soft">
          Ngày lấy
          <input
            name="taken_on"
            type="date"
            required
            defaultValue={today}
            className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
          />
        </label>
        <label className="text-xs text-ink-soft">
          Hẹn trả
          <input
            name="due_on"
            type="date"
            required
            className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-soft">
          Tiền thuê
          <input
            name="fee"
            type="number"
            min={0}
            step={1}
            defaultValue={item.rentalPrice}
            className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
          />
        </label>
        <label className="text-xs text-ink-soft">
          Tiền cọc
          <input
            name="deposit"
            type="number"
            min={0}
            step={1}
            defaultValue={0}
            className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
          />
        </label>
      </div>

      {state.error && <p className="text-sm text-danger">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
      >
        {pending ? "Đang ghi…" : "Ghi lượt thuê"}
      </button>
    </form>
  );
}

export function WardrobeManager({
  items,
  categories,
  customers,
  canEdit,
  canRent,
  today,
}: {
  items: Item[];
  categories: Option[];
  customers: Option[];
  canEdit: boolean;
  canRent: boolean;
  today: string;
}) {
  const [state, action, pending] = useActionState(saveItem, EMPTY);
  const [editing, setEditing] = useState<Item | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [rentingId, setRentingId] = useState<number | null>(null);

  const showForm = canEdit && (formOpen || editing !== null);

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {canEdit && (
        <div className="lg:col-span-1">
          <Card title={editing ? "Sửa bộ đồ" : "Thêm bộ đồ"}>
            {!showForm ? (
              <div className="px-5 py-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
                >
                  <Plus className="size-4" />
                  Thêm bộ đồ
                </button>
              </div>
            ) : (
              <form
                key={`item-${editing?.id ?? "new"}-${state.ok}`}
                action={action}
                className="space-y-3 px-5 py-4"
              >
                {editing && <input type="hidden" name="id" value={editing.id} />}

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">
                    {editing ? editing.code : "Bộ mới"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(false);
                    }}
                    aria-label="Đóng biểu mẫu"
                    className="rounded-lg p-1 text-ink-muted transition hover:text-ink"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <input
                  name="name"
                  required
                  defaultValue={editing?.name ?? ""}
                  placeholder="Váy cưới đuôi cá trắng"
                  aria-label="Tên bộ đồ"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <select
                  name="category_id"
                  defaultValue={editing?.categoryId ?? ""}
                  aria-label="Loại trang phục"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                >
                  <option value="">— Chưa xếp loại —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    name="size"
                    defaultValue={editing?.size ?? ""}
                    placeholder="Size M"
                    aria-label="Kích cỡ"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                  />
                  <input
                    name="color"
                    defaultValue={editing?.color ?? ""}
                    placeholder="Trắng"
                    aria-label="Màu"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-ink-soft">
                    Giá mua
                    <input
                      name="buy_price"
                      type="number"
                      min={0}
                      step={1}
                      defaultValue={editing?.buyPrice ?? 0}
                      className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    />
                  </label>
                  <label className="text-xs text-ink-soft">
                    Giá thuê
                    <input
                      name="rental_price"
                      type="number"
                      min={0}
                      step={1}
                      defaultValue={editing?.rentalPrice ?? 0}
                      className="tabular mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                    />
                  </label>
                </div>

                <input
                  name="note"
                  defaultValue={editing?.note ?? ""}
                  placeholder="Ghi chú"
                  aria-label="Ghi chú"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />

                <label className="flex items-center gap-2 text-sm text-ink-soft">
                  <input
                    name="is_active"
                    type="checkbox"
                    defaultChecked={editing ? editing.isActive : true}
                  />
                  Còn dùng
                </label>

                {state.error && <p className="text-sm text-danger">{state.error}</p>}
                {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

                <button
                  type="submit"
                  disabled={pending}
                  className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
                >
                  {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm bộ đồ"}
                </button>
              </form>
            )}
          </Card>
        </div>
      )}

      <div className={canEdit ? "lg:col-span-2" : "lg:col-span-3"}>
        <Card title="Tủ đồ">
          {items.length === 0 ? (
            <EmptyState
              title="Tủ đồ còn trống"
              description="Thêm bộ đồ đầu tiên để bắt đầu theo dõi việc cho thuê."
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.map((it) => {
                // Ba trạng thái khác nhau, không gộp làm một: đã đặt cho mai
                // sau thì bộ đồ vẫn đang nằm trong tủ, không phải khách đang cầm.
                const booked = it.rentalId !== null;
                const notYetOut = booked && it.takenOn !== null && it.takenOn > today;
                const overdue = booked && !notYetOut && it.dueOn !== null && it.dueOn < today;
                return (
                  <li key={it.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">{it.name}</span>
                          <span className="tabular text-xs text-ink-muted">{it.code}</span>
                          {!it.isActive && (
                            <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-muted">
                              đã thanh lý
                            </span>
                          )}
                          {booked ? (
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                overdue
                                  ? "bg-danger-soft text-danger"
                                  : notYetOut
                                    ? "bg-brand-soft text-brand"
                                    : "bg-warn-soft text-warn"
                              }`}
                            >
                              {overdue
                                ? "Quá hạn trả"
                                : notYetOut
                                  ? "Đã đặt trước"
                                  : "Khách đang giữ"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">
                              Còn trống
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {[it.categoryName, it.size, it.color].filter(Boolean).join(" · ") ||
                            "Chưa xếp loại"}
                          {it.rentalPrice > 0 && ` · thuê ${formatMoney(it.rentalPrice)}`}
                        </p>
                        {booked && (
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {it.customerName ?? "Khách lẻ"}
                            {notYetOut ? " đặt từ " : " giữ từ "}
                            {formatDate(it.takenOn)}
                            {", hẹn trả "}
                            {formatDate(it.dueOn)}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {canRent && booked && !notYetOut && it.rentalId !== null && (
                          <ReturnButton rentalId={it.rentalId} onClick={() => setRentingId(null)} />
                        )}
                        {canRent && !booked && it.isActive && (
                          <button
                            type="button"
                            onClick={() =>
                              setRentingId(rentingId === it.id ? null : it.id)
                            }
                            className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-medium text-brand transition hover:brightness-95"
                          >
                            Cho thuê
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(it);
                              setFormOpen(true);
                            }}
                            aria-label={`Sửa ${it.name}`}
                            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/*
                      Ghi xong lượt thuê là bộ đồ chuyển sang "đang thuê", form
                      tự biến mất theo điều kiện này. Không gọi onClose trong
                      lúc render, vì làm vậy là sửa state của component cha
                      giữa chừng.
                    */}
                    {rentingId === it.id && !booked && (
                      <RentForm
                        item={it}
                        customers={customers}
                        onClose={() => setRentingId(null)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
