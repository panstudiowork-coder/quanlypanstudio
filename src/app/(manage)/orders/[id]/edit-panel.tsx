"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Pencil, X } from "lucide-react";
import {
  updateOrderInfo,
  type EditOrderState,
} from "../actions";
import { isoToLocalInput } from "@/lib/format";

type Option = { id: number; name: string };

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1 block text-xs font-medium text-ink-soft";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : "Lưu"}
    </button>
  );
}

export function EditOrderButton({
  orderId,
  canEdit,
  currentValues,
  categories,
  channels,
  sources,
  campaigns,
  customers,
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
    wedding_outfit: string | null;
    wedding_note: string | null;
    note: string | null;
  };
  categories: Option[];
  channels: Option[];
  sources: Option[];
  campaigns: Option[];
  customers: { id: number; full_name: string }[];
}) {
  const [editing, setEditing] = useState(false);
  const [state, formAction] = useActionState<EditOrderState, FormData>(
    async (prev, fd) => {
      const result = await updateOrderInfo(prev, fd);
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

      <div className="space-y-4">
        <div>
          <label className={LABEL}>Khách hàng</label>
          <select name="customer_id" className={INPUT} defaultValue={currentValues.customer_id ?? ""}>
            <option value="">— Giữ nguyên —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.full_name}</option>
            ))}
          </select>
        </div>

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

        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { name: "category_id", label: "Hạng mục", options: categories, value: currentValues.category_id },
            { name: "campaign_id", label: "Chiến dịch", options: campaigns, value: currentValues.campaign_id },
            { name: "channel_id", label: "Kênh kết nối", options: channels, value: currentValues.channel_id },
            { name: "source_id", label: "Nguồn khách", options: sources, value: currentValues.source_id },
          ].map((f) => (
            <div key={f.name}>
              <label className={LABEL}>{f.label}</label>
              <select name={f.name} className={INPUT} defaultValue={f.value ?? ""}>
                <option value="">— Chưa chọn —</option>
                {f.options.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL}>Dịch vụ ngày cưới</label>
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

      <div className="mt-4 flex justify-end gap-2">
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
