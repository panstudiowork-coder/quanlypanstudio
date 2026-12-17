"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, Trash2 } from "lucide-react";
import { createOrder, type OrderFormState } from "../actions";
import { formatMoney } from "@/lib/format";

type Option = { id: number; name: string };
type Product = { id: number; code: string; name: string; price: number };
type Customer = { id: number; code: string; full_name: string; phone: string | null };
type StaffOption = { id: number; code: string; full_name: string };

type Line = {
  key: number;
  productId: number | null;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
};

const INPUT =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-ink-soft";

function Section({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-border bg-surface shadow-sm">
      <header className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
          {step}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-ink-soft">{description}</p>
          )}
        </div>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

const ROLE_OPTIONS = [
  { role: "consult", label: "Tư vấn" },
  { role: "shoot", label: "Thợ chụp" },
  { role: "camera", label: "Thợ quay phim" },
  { role: "edit", label: "Chỉnh sửa" },
  { role: "support", label: "Hỗ trợ" },
  { role: "makeup", label: "Trang điểm" },
];

type Assignment = { key: number; role: string; staffId: number | null };

function StaffAssignments({ staffList }: { staffList: StaffOption[] }) {
  const [assignments, setAssignments] = useState<Assignment[]>([
    { key: 1, role: "consult", staffId: null },
    { key: 2, role: "shoot", staffId: null },
    { key: 3, role: "edit", staffId: null },
  ]);

  return (
    <div className="space-y-3">
      <input
        type="hidden"
        name="assignments_json"
        value={JSON.stringify(
          assignments
            .filter((a) => a.staffId !== null)
            .map(({ role, staffId }) => ({ role, staffId })),
        )}
      />
      {assignments.map((a, idx) => (
        <div
          key={a.key}
          className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-bg p-3"
        >
          <div className="w-40">
            <label className={LABEL}>Vai trò</label>
            <select
              className={INPUT}
              value={a.role}
              onChange={(e) =>
                setAssignments((prev) =>
                  prev.map((x) =>
                    x.key === a.key ? { ...x, role: e.target.value } : x,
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
            <label className={LABEL}>Nhân viên</label>
            <select
              className={INPUT}
              value={a.staffId ?? ""}
              onChange={(e) =>
                setAssignments((prev) =>
                  prev.map((x) =>
                    x.key === a.key
                      ? { ...x, staffId: e.target.value ? Number(e.target.value) : null }
                      : x,
                  ),
                )
              }
            >
              <option value="">— Chưa phân công —</option>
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
              setAssignments((prev) =>
                prev.length === 1 ? prev : prev.filter((x) => x.key !== a.key),
              )
            }
            disabled={assignments.length === 1}
            aria-label={`Xoá dòng ${idx + 1}`}
            className="rounded-lg border border-border p-2 text-ink-muted transition hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setAssignments((prev) => [
            ...prev,
            {
              key: Math.max(0, ...prev.map((a) => a.key)) + 1,
              role: "shoot",
              staffId: null,
            },
          ])
        }
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
      >
        <Plus className="size-4" />
        Thêm nhân viên
      </button>
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Đang lưu…" : "Lưu đơn hàng"}
    </button>
  );
}

export function OrderForm({
  defaultBranchId,
  branches,
  statuses,
  categories,
  channels,
  sources,
  campaigns,
  products,
  staffList,
  customers,
}: {
  defaultBranchId: number | null;
  branches: Option[];
  statuses: { id: number; name: string; color: string }[];
  categories: Option[];
  channels: Option[];
  sources: Option[];
  campaigns: Option[];
  products: Product[];
  staffList: StaffOption[];
  customers: Customer[];
}) {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    createOrder,
    { error: null },
  );

  const [isNewCustomer, setIsNewCustomer] = useState(customers.length === 0);
  const [lines, setLines] = useState<Line[]>([
    { key: 1, productId: null, name: "", qty: 1, unitPrice: 0, discount: 0 },
  ]);

  const total = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + Math.max(0, l.qty * l.unitPrice - l.discount),
        0,
      ),
    [lines],
  );

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function pickProduct(key: number, value: string) {
    if (value === "") {
      updateLine(key, { productId: null });
      return;
    }
    const product = products.find((p) => String(p.id) === value);
    if (product) {
      updateLine(key, {
        productId: product.id,
        name: product.name,
        unitPrice: product.price,
      });
    }
  }

  return (
    <form action={formAction} className="space-y-5 pb-10">
      {/* Giá trị cuối cùng do server tính lại từ database, ô này chỉ để gửi dữ liệu. */}
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          lines
            .filter((l) => l.name.trim())
            .map(({ productId, name, qty, unitPrice, discount }) => ({
              productId,
              name,
              qty,
              unitPrice,
              discount,
            })),
        )}
      />

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {state.error}
        </div>
      )}

      <Section
        step={1}
        title="Thông tin khách hàng"
        description="Chọn khách đã có hoặc nhập khách mới"
      >
        {customers.length > 0 && (
          <div className="mb-4 flex gap-2">
            {[
              { value: false, label: "Khách đã có" },
              { value: true, label: "Khách mới" },
            ].map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setIsNewCustomer(opt.value)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  isNewCustomer === opt.value
                    ? "bg-brand text-white"
                    : "border border-border text-ink-soft hover:bg-bg"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {!isNewCustomer && customers.length > 0 ? (
          <div>
            <label htmlFor="customer_id" className={LABEL}>
              Khách hàng <span className="text-danger">*</span>
            </label>
            <select id="customer_id" name="customer_id" className={INPUT} required>
              <option value="">— Chọn khách hàng —</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                  {c.phone ? ` · ${c.phone}` : ""} ({c.code})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer_name" className={LABEL}>
                Tên khách hàng <span className="text-danger">*</span>
              </label>
              <input
                id="customer_name"
                name="customer_name"
                className={INPUT}
                placeholder="Nguyễn Văn A"
                required
              />
            </div>
            <div>
              <label htmlFor="customer_phone" className={LABEL}>
                Số điện thoại
              </label>
              <input
                id="customer_phone"
                name="customer_phone"
                type="tel"
                className={INPUT}
                placeholder="0912 345 678"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="customer_address" className={LABEL}>
                Địa chỉ
              </label>
              <input id="customer_address" name="customer_address" className={INPUT} />
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="branch_id" className={LABEL}>
              Chi nhánh <span className="text-danger">*</span>
            </label>
            <select
              id="branch_id"
              name="branch_id"
              className={INPUT}
              defaultValue={defaultBranchId ?? ""}
              required
            >
              <option value="">— Chọn chi nhánh —</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="referrer_id" className={LABEL}>
              Người giới thiệu
            </label>
            <select id="referrer_id" name="referrer_id" className={INPUT}>
              <option value="">— Không có —</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.code})
                </option>
              ))}
            </select>
          </div>
        </div>
      </Section>

      <Section step={2} title="Phân loại đơn" description="Dùng cho báo cáo và theo dõi hiệu quả marketing">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "category_id", label: "Hạng mục", options: categories },
            { name: "campaign_id", label: "Chiến dịch", options: campaigns },
            { name: "channel_id", label: "Kênh kết nối", options: channels },
            { name: "source_id", label: "Nguồn khách", options: sources },
          ].map((field) => (
            <div key={field.name}>
              <label htmlFor={field.name} className={LABEL}>
                {field.label}
              </label>
              <select id={field.name} name={field.name} className={INPUT}>
                <option value="">— Chưa chọn —</option>
                {field.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </Section>

      <Section step={3} title="Trạng thái đơn">
        <div className="flex flex-wrap gap-2">
          {statuses.map((s, i) => (
            <label
              key={s.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3.5 py-2 text-sm text-ink-soft transition has-checked:border-brand has-checked:bg-brand/5 has-checked:text-ink"
            >
              <input
                type="radio"
                name="status_id"
                value={s.id}
                defaultChecked={i === 0}
                className="accent-brand"
                required
              />
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              {s.name}
            </label>
          ))}
        </div>
      </Section>

      <Section
        step={4}
        title="Sản phẩm & dịch vụ"
        description="Chọn từ danh mục hoặc gõ tay một dòng tự do"
      >
        <div className="space-y-3">
          {lines.map((line, index) => {
            const lineTotal = Math.max(0, line.qty * line.unitPrice - line.discount);
            return (
              <div
                key={line.key}
                className="grid gap-3 rounded-lg border border-border bg-bg p-3 lg:grid-cols-12"
              >
                <div className="lg:col-span-3">
                  <label className={LABEL} htmlFor={`product-${line.key}`}>
                    Sản phẩm
                  </label>
                  <select
                    id={`product-${line.key}`}
                    className={INPUT}
                    value={line.productId ?? ""}
                    onChange={(e) => pickProduct(line.key, e.target.value)}
                  >
                    <option value="">— Gõ tay —</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label className={LABEL} htmlFor={`name-${line.key}`}>
                    Nội dung <span className="text-danger">*</span>
                  </label>
                  <input
                    id={`name-${line.key}`}
                    className={INPUT}
                    value={line.name}
                    placeholder="Chụp phóng sự cưới"
                    onChange={(e) => updateLine(line.key, { name: e.target.value })}
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className={LABEL} htmlFor={`qty-${line.key}`}>
                    SL
                  </label>
                  <input
                    id={`qty-${line.key}`}
                    type="number"
                    min={1}
                    step={1}
                    className={`${INPUT} tabular`}
                    value={line.qty}
                    onChange={(e) =>
                      updateLine(line.key, { qty: Number(e.target.value) || 0 })
                    }
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className={LABEL} htmlFor={`price-${line.key}`}>
                    Đơn giá
                  </label>
                  <input
                    id={`price-${line.key}`}
                    type="number"
                    min={0}
                    step={1}
                    className={`${INPUT} tabular`}
                    value={line.unitPrice}
                    onChange={(e) =>
                      updateLine(line.key, { unitPrice: Number(e.target.value) || 0 })
                    }
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className={LABEL} htmlFor={`discount-${line.key}`}>
                    Chiết khấu
                  </label>
                  <input
                    id={`discount-${line.key}`}
                    type="number"
                    min={0}
                    step={1}
                    className={`${INPUT} tabular`}
                    value={line.discount}
                    onChange={(e) =>
                      updateLine(line.key, { discount: Number(e.target.value) || 0 })
                    }
                  />
                </div>

                <div className="flex items-end justify-between gap-2 lg:col-span-1">
                  <div className="lg:hidden">
                    <span className="text-xs text-ink-soft">Thành tiền</span>
                    <p className="tabular text-sm font-semibold text-ink">
                      {formatMoney(lineTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLines((prev) =>
                        prev.length === 1
                          ? prev
                          : prev.filter((l) => l.key !== line.key),
                      )
                    }
                    disabled={lines.length === 1}
                    aria-label={`Xoá dòng ${index + 1}`}
                    className="rounded-lg border border-border p-2 text-ink-muted transition hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <div className="hidden lg:col-span-12 lg:block lg:text-right">
                  <span className="text-xs text-ink-soft">Thành tiền: </span>
                  <span className="tabular text-sm font-semibold text-ink">
                    {formatMoney(lineTotal)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                {
                  key: Math.max(0, ...prev.map((l) => l.key)) + 1,
                  productId: null,
                  name: "",
                  qty: 1,
                  unitPrice: 0,
                  discount: 0,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
          >
            <Plus className="size-4" />
            Thêm dòng
          </button>

          <div className="text-right">
            <span className="text-sm text-ink-soft">Tổng đơn hàng</span>
            <p className="tabular text-xl font-semibold text-ink">
              {formatMoney(total)}
            </p>
          </div>
        </div>
      </Section>

      <Section step={5} title="Lịch hẹn" description="Để trống nếu chưa chốt được ngày">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "shoot_at", label: "Ngày chụp" },
            { name: "select_at", label: "Ngày chọn ảnh" },
            { name: "edit_due_at", label: "Hạn chỉnh sửa" },
            { name: "deliver_at", label: "Ngày giao ảnh" },
            { name: "makeup_at", label: "Giờ makeup" },
            { name: "ceremony_at", label: "Giờ ăn hỏi" },
          ].map((field) => (
            <div key={field.name}>
              <label htmlFor={field.name} className={LABEL}>
                {field.label}
              </label>
              <input
                id={field.name}
                name={field.name}
                type="datetime-local"
                className={INPUT}
              />
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wedding_outfit" className={LABEL}>
              Dịch vụ ngày cưới (váy, áo dài, vest, đồ bê tráp…)
            </label>
            <textarea
              id="wedding_outfit"
              name="wedding_outfit"
              rows={2}
              className={INPUT}
              placeholder="VD: 1 váy cưới, 2 áo dài, 1 vest, 2 bộ đồ bê tráp"
            />
          </div>
          <div>
            <label htmlFor="wedding_note" className={LABEL}>
              Ghi chú ngày cưới
            </label>
            <textarea
              id="wedding_note"
              name="wedding_note"
              rows={2}
              className={INPUT}
            />
          </div>
        </div>
      </Section>

      <Section
        step={6}
        title="Nhân viên phụ trách"
        description="Thêm nhiều người cho mỗi vai trò. Hệ số cấp bậc lưu tại thời điểm tạo đơn."
      >
        <StaffAssignments staffList={staffList} />

        <div className="mt-4">
          <label htmlFor="note" className={LABEL}>
            Ghi chú
          </label>
          <textarea id="note" name="note" rows={3} className={INPUT} />
        </div>
      </Section>

      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}
