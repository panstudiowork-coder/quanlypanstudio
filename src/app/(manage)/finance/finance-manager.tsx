"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, StatTile } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import {
  createPeriod,
  getFinancialData,
  upsertRevenue,
  saveExpense,
  deleteExpense,
  updateCashAccount,
  saveReceivable,
  deleteReceivable,
  savePayable,
  deletePayable,
  lockPeriod,
  unlockPeriod,
} from "./actions";

type Period = {
  id: number;
  month: number;
  year: number;
  status: string;
};

type ServiceType = { id: number; name: string; seq: number };

const TABS = [
  { key: "overview", label: "Tổng quan" },
  { key: "revenue", label: "Doanh thu" },
  { key: "expenses", label: "Chi phí" },
  { key: "cash", label: "Quỹ tiền" },
  { key: "receivables", label: "Công nợ KH" },
  { key: "payables", label: "Công nợ NCC" },
  { key: "reconcile", label: "Đối chiếu" },
] as const;

const CHANNELS = [
  { key: "cash", label: "Tiền mặt" },
  { key: "internal", label: "Nội bộ" },
  { key: "transfer_invoice", label: "CK/ Công nợ (xuất HĐ)" },
  { key: "transfer_no_invoice", label: "CK/ Công nợ (ko xuất HĐ)" },
  { key: "staff_debt", label: "Nợ nhân viên" },
] as const;

const EXPENSE_GROUPS = [
  { key: "salary_staff", label: "Quỹ lương NV cửa hàng" },
  { key: "salary_freelancer", label: "Quỹ lương NV thuê ngoài" },
  { key: "fixed", label: "Chi phí cố định" },
  { key: "variable", label: "Chi phí khác" },
  { key: "investment", label: "Chi phí mua sắm, đầu tư" },
  { key: "repair", label: "Chi phí sửa chữa" },
] as const;

const ACCOUNT_LABELS: Record<string, string> = {
  cash: "Tài khoản tiền mặt",
  bank_868: "Tài khoản KHĐ - 868 MB",
  bank_979: "Tài khoản HĐ - 979 AG",
};

const SUPPLIER_CATS: Record<string, string> = {
  repair: "Sửa chữa",
  printing: "In ấn",
  fixed_cost: "Điện nước, Mặt bằng",
};

type FinData = Awaited<ReturnType<typeof getFinancialData>>;

export function FinanceManager({
  periods: initialPeriods,
  serviceTypes,
  canEdit,
  isOwner,
}: {
  periods: Period[];
  serviceTypes: ServiceType[];
  canEdit: boolean;
  isOwner: boolean;
}) {
  const [periods, setPeriods] = useState(initialPeriods);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | null>(
    periods[0]?.id ?? null
  );
  const [tab, setTab] = useState<string>("overview");
  const [data, setData] = useState<FinData | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async (periodId: number) => {
    setLoading(true);
    try {
      const d = await getFinancialData(periodId);
      setData(d);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPeriodId) loadData(selectedPeriodId);
  }, [selectedPeriodId, loadData]);

  const handleCreatePeriod = async () => {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    if (periods.some((p) => p.month === month && p.year === year)) {
      alert(`Kỳ tháng ${month}/${year} đã tồn tại`);
      return;
    }
    try {
      const p = await createPeriod(month, year);
      setPeriods((prev) => [p, ...prev]);
      setSelectedPeriodId(p.id);
    } catch (e: unknown) {
      alert((e as Error).message);
    }
  };

  const isLocked = data?.period?.status === "locked";

  // Calculations
  const totalRevenue =
    data?.revenue.reduce((s, r) => s + (r.amount ?? 0), 0) ?? 0;
  const expenseByGroup = EXPENSE_GROUPS.map((g) => ({
    ...g,
    total: (data?.expenses ?? [])
      .filter((e) => e.expense_group === g.key)
      .reduce((s, e) => s + (e.amount ?? 0), 0),
    items: (data?.expenses ?? []).filter((e) => e.expense_group === g.key),
  }));
  const totalExpenses = expenseByGroup.reduce((s, g) => s + g.total, 0);
  const profitLoss = totalRevenue - totalExpenses;

  const totalCashIn =
    data?.accounts.reduce((s, a) => s + (a.total_in ?? 0), 0) ?? 0;
  const totalCashOut =
    data?.accounts.reduce((s, a) => s + (a.total_out ?? 0), 0) ?? 0;
  const totalOpeningBalance =
    data?.accounts.reduce((s, a) => s + (a.opening_balance ?? 0), 0) ?? 0;
  const totalClosingBalance = totalOpeningBalance + totalCashIn - totalCashOut;

  const totalReceivables =
    data?.receivables.reduce((s, r) => s + (r.total_debt - r.total_paid), 0) ??
    0;
  const totalPayables =
    data?.payables.reduce((s, p) => s + (p.amount ?? 0), 0) ?? 0;

  if (periods.length === 0 && canEdit) {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <p className="text-ink-soft">Chưa có kỳ báo cáo nào</p>
        <button onClick={handleCreatePeriod} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
          Tạo kỳ báo cáo tháng này
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Period selector */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={selectedPeriodId ?? ""}
          onChange={(e) => setSelectedPeriodId(Number(e.target.value))}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              Tháng {p.month}/{p.year}
              {p.status === "locked" ? " 🔒" : ""}
            </option>
          ))}
        </select>
        {canEdit && (
          <button
            onClick={handleCreatePeriod}
            className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-bg"
          >
            + Tạo kỳ mới
          </button>
        )}
        {canEdit && data?.period && (
          <button
            onClick={async () => {
              if (isLocked) {
                if (!isOwner) return alert("Chỉ chủ studio mới mở lại kỳ đã chốt");
                await unlockPeriod(data.period!.id);
              } else {
                if (!confirm("Chốt kỳ này? Sau khi chốt chỉ chủ studio mới mở lại được.")) return;
                await lockPeriod(data.period!.id);
              }
              loadData(selectedPeriodId!);
            }}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              isLocked
                ? "border border-warn text-warn hover:bg-warn-soft"
                : "bg-ok text-white hover:bg-ok/90"
            }`}
          >
            {isLocked ? "Mở lại kỳ" : "Chốt kỳ"}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium transition ${
              tab === t.key
                ? "border-b-2 border-brand text-brand"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-10 text-center text-ink-soft">Đang tải...</div>
      ) : !data ? (
        <div className="py-10 text-center text-ink-soft">
          Chọn kỳ báo cáo để xem
        </div>
      ) : (
        <div>
          {tab === "overview" && (
            <OverviewTab
              totalRevenue={totalRevenue}
              totalExpenses={totalExpenses}
              profitLoss={profitLoss}
              totalClosingBalance={totalClosingBalance}
              totalReceivables={totalReceivables}
              totalPayables={totalPayables}
              expenseByGroup={expenseByGroup}
            />
          )}
          {tab === "revenue" && (
            <RevenueTab
              data={data}
              serviceTypes={serviceTypes}
              canEdit={canEdit && !isLocked}
              onSave={async (st, ch, amt) => {
                await upsertRevenue(selectedPeriodId!, st, ch, amt);
                loadData(selectedPeriodId!);
              }}
            />
          )}
          {tab === "expenses" && (
            <ExpensesTab
              data={data}
              canEdit={canEdit && !isLocked}
              periodId={selectedPeriodId!}
              onReload={() => loadData(selectedPeriodId!)}
            />
          )}
          {tab === "cash" && (
            <CashTab
              data={data}
              canEdit={canEdit && !isLocked}
              periodId={selectedPeriodId!}
              onReload={() => loadData(selectedPeriodId!)}
            />
          )}
          {tab === "receivables" && (
            <ReceivablesTab
              data={data}
              canEdit={canEdit && !isLocked}
              periodId={selectedPeriodId!}
              onReload={() => loadData(selectedPeriodId!)}
            />
          )}
          {tab === "payables" && (
            <PayablesTab
              data={data}
              canEdit={canEdit && !isLocked}
              periodId={selectedPeriodId!}
              onReload={() => loadData(selectedPeriodId!)}
            />
          )}
          {tab === "reconcile" && (
            <ReconcileTab
              data={data}
              totalRevenue={totalRevenue}
              totalExpenses={totalExpenses}
              profitLoss={profitLoss}
              totalCashIn={totalCashIn}
              totalCashOut={totalCashOut}
              totalClosingBalance={totalClosingBalance}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ========== OVERVIEW TAB ========== */
function OverviewTab({
  totalRevenue,
  totalExpenses,
  profitLoss,
  totalClosingBalance,
  totalReceivables,
  totalPayables,
  expenseByGroup,
}: {
  totalRevenue: number;
  totalExpenses: number;
  profitLoss: number;
  totalClosingBalance: number;
  totalReceivables: number;
  totalPayables: number;
  expenseByGroup: { key: string; label: string; total: number }[];
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile label="Doanh thu" value={formatMoney(totalRevenue)} />
        <StatTile label="Tổng chi phí" value={formatMoney(totalExpenses)} />
        <StatTile
          label="Lãi / Lỗ"
          value={formatMoney(profitLoss)}
          hint={profitLoss >= 0 ? "Có lãi" : "Đang lỗ"}
        />
        <StatTile label="Tổng quỹ tiền" value={formatMoney(totalClosingBalance)} />
        <StatTile label="Công nợ phải thu" value={formatMoney(totalReceivables)} />
        <StatTile label="Công nợ NCC" value={formatMoney(totalPayables)} />
      </div>

      <Card title="Cơ cấu chi phí">
        <div className="divide-y divide-border">
          {expenseByGroup.map((g) => (
            <div key={g.key} className="flex items-center justify-between px-5 py-3">
              <span className="text-sm text-ink">{g.label}</span>
              <span className="tabular text-sm font-medium text-ink">
                {formatMoney(g.total)}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between bg-bg px-5 py-3 font-semibold">
            <span className="text-sm">Tổng chi phí</span>
            <span className="tabular text-sm">{formatMoney(totalExpenses)}</span>
          </div>
        </div>
      </Card>

      {totalRevenue > 0 && (
        <Card title="Tỷ lệ chi phí / doanh thu">
          <div className="p-5">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-ink-soft">Tỷ lệ chi phí</span>
              <span className="font-medium">
                {((totalExpenses / totalRevenue) * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-brand"
                style={{
                  width: `${Math.min((totalExpenses / totalRevenue) * 100, 100)}%`,
                }}
              />
            </div>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-ink-soft">Biên lợi nhuận</span>
              <span className={`font-medium ${profitLoss >= 0 ? "text-ok" : "text-danger"}`}>
                {((profitLoss / totalRevenue) * 100).toFixed(1)}%
              </span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ========== REVENUE TAB ========== */
function RevenueTab({
  data,
  serviceTypes,
  canEdit,
  onSave,
}: {
  data: FinData;
  serviceTypes: ServiceType[];
  canEdit: boolean;
  onSave: (serviceType: string, channel: string, amount: number) => Promise<void>;
}) {
  const getAmount = (st: string, ch: string) =>
    data.revenue.find((r) => r.service_type === st && r.channel === ch)
      ?.amount ?? 0;

  const channelTotals = CHANNELS.map((ch) => ({
    ...ch,
    total: serviceTypes.reduce((s, st) => s + getAmount(st.name, ch.key), 0),
  }));

  const grandTotal = channelTotals.reduce((s, ch) => s + ch.total, 0);

  return (
    <Card title={`Doanh thu tháng ${data.period?.month}/${data.period?.year}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg text-left">
              <th className="px-3 py-2.5 font-medium">STT</th>
              <th className="px-3 py-2.5 font-medium">Nội dung</th>
              {CHANNELS.map((ch) => (
                <th key={ch.key} className="px-3 py-2.5 text-right font-medium">
                  {ch.label}
                </th>
              ))}
              <th className="px-3 py-2.5 text-right font-medium">Tổng doanh thu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {serviceTypes.map((st, i) => {
              const rowTotal = CHANNELS.reduce(
                (s, ch) => s + getAmount(st.name, ch.key),
                0
              );
              return (
                <tr key={st.id} className="hover:bg-bg/50">
                  <td className="px-3 py-2 text-ink-soft">{i + 1}</td>
                  <td className="px-3 py-2">{st.name}</td>
                  {CHANNELS.map((ch) => (
                    <td key={ch.key} className="px-3 py-2 text-right">
                      {canEdit ? (
                        <input
                          type="number"
                          className="w-28 rounded border border-border px-2 py-1 text-right tabular text-sm"
                          defaultValue={getAmount(st.name, ch.key) || ""}
                          onBlur={async (e) => {
                            const val = Number(e.target.value) || 0;
                            if (val !== getAmount(st.name, ch.key)) {
                              await onSave(st.name, ch.key, val);
                            }
                          }}
                        />
                      ) : (
                        <span className="tabular">
                          {getAmount(st.name, ch.key)
                            ? formatMoney(getAmount(st.name, ch.key))
                            : ""}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right font-medium tabular">
                    {rowTotal ? formatMoney(rowTotal) : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-warn-soft font-semibold">
              <td className="px-3 py-2.5" colSpan={2}>
                Tổng cộng
              </td>
              {channelTotals.map((ch) => (
                <td key={ch.key} className="px-3 py-2.5 text-right tabular">
                  {ch.total ? formatMoney(ch.total) : "-"}
                </td>
              ))}
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

/* ========== EXPENSES TAB ========== */
function ExpensesTab({
  data,
  canEdit,
  periodId,
  onReload,
}: {
  data: FinData;
  canEdit: boolean;
  periodId: number;
  onReload: () => void;
}) {
  const [adding, setAdding] = useState<string | null>(null);

  const totalRevenue = data.revenue.reduce((s, r) => s + (r.amount ?? 0), 0);

  return (
    <div className="space-y-4">
      {/* Revenue summary at top */}
      <Card>
        <div className="flex items-center justify-between bg-warn-soft px-5 py-3 font-semibold text-sm">
          <span>I) Doanh thu</span>
          <span className="tabular">{formatMoney(totalRevenue)}</span>
        </div>
      </Card>

      {EXPENSE_GROUPS.map((group, gi) => {
        const items = data.expenses.filter((e) => e.expense_group === group.key);
        const total = items.reduce((s, e) => s + (e.amount ?? 0), 0);

        return (
          <Card key={group.key}>
            <div className="flex items-center justify-between bg-warn-soft px-5 py-3 font-semibold text-sm">
              <span>
                {["II-1)", "II-2)", "III)", "IV)", "V)", "VI)"][gi]} {group.label}
              </span>
              <span className="tabular">{formatMoney(total)}</span>
            </div>
            <div className="divide-y divide-border">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-5 py-2.5 text-sm"
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-ink-soft mr-2">{item.seq}</span>
                    <span>{item.description}</span>
                    {item.staff_name && (
                      <span className="ml-1 text-ink-soft">
                        ({item.staff_name}
                        {item.staff_role ? ` - ${item.staff_role}` : ""})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular font-medium">
                      {formatMoney(item.amount)}
                    </span>
                    {canEdit && (
                      <button
                        onClick={async () => {
                          if (!confirm("Xoá khoản chi này?")) return;
                          await deleteExpense(item.id);
                          onReload();
                        }}
                        className="text-xs text-danger hover:underline"
                      >
                        Xoá
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {items.length === 0 && (
                <div className="px-5 py-3 text-sm text-ink-muted">
                  Chưa có khoản chi nào
                </div>
              )}
            </div>
            {canEdit && (
              <div className="border-t border-border px-5 py-2">
                {adding === group.key ? (
                  <AddExpenseForm
                    group={group.key}
                    nextSeq={items.length + 1}
                    isSalary={group.key.startsWith("salary")}
                    onSave={async (entry) => {
                      await saveExpense(periodId, entry);
                      setAdding(null);
                      onReload();
                    }}
                    onCancel={() => setAdding(null)}
                  />
                ) : (
                  <button
                    onClick={() => setAdding(group.key)}
                    className="text-sm text-brand hover:underline"
                  >
                    + Thêm khoản chi
                  </button>
                )}
              </div>
            )}
          </Card>
        );
      })}

      {/* P&L summary */}
      <Card>
        <div className="flex items-center justify-between bg-warn-soft px-5 py-3 font-bold text-sm">
          <span>VII) LÃI LỖ</span>
          <span
            className={`tabular ${
              totalRevenue - data.expenses.reduce((s, e) => s + (e.amount ?? 0), 0) >= 0
                ? "text-ok"
                : "text-danger"
            }`}
          >
            {formatMoney(
              totalRevenue -
                data.expenses.reduce((s, e) => s + (e.amount ?? 0), 0)
            )}
          </span>
        </div>
      </Card>
    </div>
  );
}

function AddExpenseForm({
  group,
  nextSeq,
  isSalary,
  onSave,
  onCancel,
}: {
  group: string;
  nextSeq: number;
  isSalary: boolean;
  onSave: (entry: {
    expense_group: string;
    seq: number;
    description: string;
    amount: number;
    staff_name?: string;
    staff_role?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <div className="flex flex-wrap items-end gap-2 py-1">
      {isSalary && (
        <>
          <input
            placeholder="Tên nhân viên"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            className="w-36 rounded border border-border px-2 py-1.5 text-sm"
          />
          <input
            placeholder="Vai trò"
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value)}
            className="w-28 rounded border border-border px-2 py-1.5 text-sm"
          />
        </>
      )}
      <input
        placeholder="Nội dung"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        className="min-w-48 flex-1 rounded border border-border px-2 py-1.5 text-sm"
      />
      <input
        type="number"
        placeholder="Số tiền"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="w-32 rounded border border-border px-2 py-1.5 text-right text-sm tabular"
      />
      <button
        disabled={saving || !desc || !amount}
        onClick={async () => {
          setSaving(true);
          await onSave({
            expense_group: group,
            seq: nextSeq,
            description: isSalary ? (staffName || desc) : desc,
            amount: Number(amount),
            staff_name: isSalary ? staffName : undefined,
            staff_role: isSalary ? staffRole : undefined,
          });
          setSaving(false);
        }}
        className="rounded bg-brand px-3 py-1.5 text-sm text-white hover:bg-brand-hover disabled:opacity-50"
      >
        Lưu
      </button>
      <button
        onClick={onCancel}
        className="rounded border border-border px-3 py-1.5 text-sm hover:bg-bg"
      >
        Huỷ
      </button>
    </div>
  );
}

/* ========== CASH TAB ========== */
function CashTab({
  data,
  canEdit,
  periodId,
  onReload,
}: {
  data: FinData;
  canEdit: boolean;
  periodId: number;
  onReload: () => void;
}) {
  const accountOrder: string[] = ["cash", "bank_868", "bank_979"];
  const sorted = accountOrder
    .map((t) => data.accounts.find((a) => a.account_type === t))
    .filter(Boolean) as NonNullable<(typeof data.accounts)[0]>[];

  const totals = {
    opening: sorted.reduce((s, a) => s + (a.opening_balance ?? 0), 0),
    in: sorted.reduce((s, a) => s + (a.total_in ?? 0), 0),
    out: sorted.reduce((s, a) => s + (a.total_out ?? 0), 0),
    closing: sorted.reduce(
      (s, a) => s + (a.opening_balance ?? 0) + (a.total_in ?? 0) - (a.total_out ?? 0),
      0
    ),
  };

  return (
    <Card
      title={`Báo cáo tài chính tháng ${data.period?.month}/${data.period?.year}`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg text-left">
              <th className="px-3 py-2.5 font-medium">STT</th>
              <th className="px-3 py-2.5 font-medium">Nội dung</th>
              <th className="px-3 py-2.5 text-right font-medium">Tồn đầu</th>
              <th className="px-3 py-2.5 text-right font-medium">
                Phát sinh có (Thu)
              </th>
              <th className="px-3 py-2.5 text-right font-medium">
                Phát sinh nợ (Chi)
              </th>
              <th className="px-3 py-2.5 text-right font-medium">Tồn cuối</th>
              <th className="px-3 py-2.5 text-right font-medium">Ghi chú</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sorted.map((acc, i) => {
              const closing =
                (acc.opening_balance ?? 0) +
                (acc.total_in ?? 0) -
                (acc.total_out ?? 0);
              return (
                <tr key={acc.id} className="hover:bg-bg/50">
                  <td className="px-3 py-2 text-ink-soft">{i + 1}</td>
                  <td className="px-3 py-2">
                    {ACCOUNT_LABELS[acc.account_type] ?? acc.account_type}
                  </td>
                  <td className="px-3 py-2 text-right tabular">
                    {formatMoney(acc.opening_balance)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {canEdit ? (
                      <input
                        type="number"
                        className="w-32 rounded border border-border px-2 py-1 text-right tabular text-sm"
                        defaultValue={acc.total_in || ""}
                        onBlur={async (e) => {
                          const val = Number(e.target.value) || 0;
                          if (val !== acc.total_in) {
                            await updateCashAccount(
                              periodId,
                              acc.account_type,
                              val,
                              acc.total_out ?? 0,
                              acc.actual_balance ?? undefined
                            );
                            onReload();
                          }
                        }}
                      />
                    ) : (
                      <span className="tabular">{formatMoney(acc.total_in)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {canEdit ? (
                      <input
                        type="number"
                        className="w-32 rounded border border-border px-2 py-1 text-right tabular text-sm"
                        defaultValue={acc.total_out || ""}
                        onBlur={async (e) => {
                          const val = Number(e.target.value) || 0;
                          if (val !== acc.total_out) {
                            await updateCashAccount(
                              periodId,
                              acc.account_type,
                              acc.total_in ?? 0,
                              val,
                              acc.actual_balance ?? undefined
                            );
                            onReload();
                          }
                        }}
                      />
                    ) : (
                      <span className="tabular">{formatMoney(acc.total_out)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-medium tabular text-ok">
                    {formatMoney(closing)}
                  </td>
                  <td className="px-3 py-2 text-right text-ink-soft text-xs">
                    {acc.actual_balance != null &&
                      closing !== acc.actual_balance && (
                        <span className="text-danger">
                          Thực: {formatMoney(acc.actual_balance)} (lệch{" "}
                          {formatMoney(Math.abs(closing - acc.actual_balance))})
                        </span>
                      )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-warn-soft font-semibold">
              <td className="px-3 py-2.5" colSpan={2}>
                TỔNG CỘNG
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totals.opening)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totals.in)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totals.out)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totals.closing)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

/* ========== RECEIVABLES TAB ========== */
function ReceivablesTab({
  data,
  canEdit,
  periodId,
  onReload,
}: {
  data: FinData;
  canEdit: boolean;
  periodId: number;
  onReload: () => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const totalDebt = data.receivables.reduce((s, r) => s + r.total_debt, 0);
  const totalPaid = data.receivables.reduce((s, r) => s + r.total_paid, 0);
  const totalBalance = data.receivables.reduce(
    (s, r) => s + (r.total_debt - r.total_paid),
    0
  );

  return (
    <Card title="Bảng tổng hợp công nợ">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg text-left">
              <th className="px-3 py-2.5 font-medium">STT</th>
              <th className="px-3 py-2.5 font-medium">Nội dung</th>
              <th className="px-3 py-2.5 text-right font-medium">Công nợ</th>
              <th className="px-3 py-2.5 text-right font-medium">Thu nợ</th>
              <th className="px-3 py-2.5 text-right font-medium">Tồn</th>
              <th className="px-3 py-2.5 font-medium">Ghi chú</th>
              {canEdit && <th className="px-3 py-2.5" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.receivables.map((r, i) => {
              const bal = r.total_debt - r.total_paid;
              return (
                <tr key={r.id} className="hover:bg-bg/50">
                  <td className="px-3 py-2 text-ink-soft">{i + 1}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{r.customer_name}</div>
                    {r.description && (
                      <div className="text-xs text-ink-soft">{r.description}</div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular">
                    {formatMoney(r.total_debt)}
                  </td>
                  <td className="px-3 py-2 text-right tabular">
                    {r.total_paid ? formatMoney(r.total_paid) : "-"}
                  </td>
                  <td
                    className={`px-3 py-2 text-right tabular font-medium ${
                      bal > 0 ? "text-danger" : "text-ok"
                    }`}
                  >
                    {formatMoney(bal)}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink-soft">{r.notes}</td>
                  {canEdit && (
                    <td className="px-3 py-2">
                      <button
                        onClick={async () => {
                          if (!confirm(`Xoá công nợ "${r.customer_name}"?`))
                            return;
                          await deleteReceivable(r.id);
                          onReload();
                        }}
                        className="text-xs text-danger hover:underline"
                      >
                        Xoá
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-warn-soft font-semibold">
              <td className="px-3 py-2.5" colSpan={2}>
                Tổng cộng
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totalDebt)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">
                {formatMoney(totalPaid)}
              </td>
              <td className="px-3 py-2.5 text-right tabular text-danger">
                {formatMoney(totalBalance)}
              </td>
              <td colSpan={canEdit ? 2 : 1} />
            </tr>
          </tfoot>
        </table>
      </div>
      {canEdit && (
        <div className="border-t border-border px-5 py-3">
          {showAdd ? (
            <AddReceivableForm
              nextSeq={data.receivables.length + 1}
              onSave={async (entry) => {
                await saveReceivable(periodId, entry);
                setShowAdd(false);
                onReload();
              }}
              onCancel={() => setShowAdd(false)}
            />
          ) : (
            <button
              onClick={() => setShowAdd(true)}
              className="text-sm text-brand hover:underline"
            >
              + Thêm công nợ
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function AddReceivableForm({
  nextSeq,
  onSave,
  onCancel,
}: {
  nextSeq: number;
  onSave: (entry: {
    seq: number;
    customer_name: string;
    description?: string;
    total_debt: number;
    total_paid: number;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [debt, setDebt] = useState("");
  const [paid, setPaid] = useState("");

  return (
    <div className="flex flex-wrap items-end gap-2">
      <input
        placeholder="Tên khách"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-40 rounded border border-border px-2 py-1.5 text-sm"
      />
      <input
        placeholder="Mô tả"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        className="min-w-48 flex-1 rounded border border-border px-2 py-1.5 text-sm"
      />
      <input
        type="number"
        placeholder="Công nợ"
        value={debt}
        onChange={(e) => setDebt(e.target.value)}
        className="w-28 rounded border border-border px-2 py-1.5 text-right text-sm tabular"
      />
      <input
        type="number"
        placeholder="Thu nợ"
        value={paid}
        onChange={(e) => setPaid(e.target.value)}
        className="w-28 rounded border border-border px-2 py-1.5 text-right text-sm tabular"
      />
      <button
        disabled={!name || !debt}
        onClick={() =>
          onSave({
            seq: nextSeq,
            customer_name: name,
            description: desc || undefined,
            total_debt: Number(debt),
            total_paid: Number(paid) || 0,
          })
        }
        className="rounded bg-brand px-3 py-1.5 text-sm text-white hover:bg-brand-hover disabled:opacity-50"
      >
        Lưu
      </button>
      <button
        onClick={onCancel}
        className="rounded border border-border px-3 py-1.5 text-sm hover:bg-bg"
      >
        Huỷ
      </button>
    </div>
  );
}

/* ========== PAYABLES TAB ========== */
function PayablesTab({
  data,
  canEdit,
  periodId,
  onReload,
}: {
  data: FinData;
  canEdit: boolean;
  periodId: number;
  onReload: () => void;
}) {
  const [showAdd, setShowAdd] = useState(false);

  const groups = Object.entries(SUPPLIER_CATS).map(([key, label]) => ({
    key,
    label,
    items: data.payables.filter((p) => p.category === key),
    total: data.payables
      .filter((p) => p.category === key)
      .reduce((s, p) => s + (p.amount ?? 0), 0),
  }));

  const grandTotal = data.payables.reduce((s, p) => s + (p.amount ?? 0), 0);

  return (
    <Card title="Danh mục công nợ NCC">
      <div className="divide-y divide-border">
        {groups.map((g) => (
          <div key={g.key}>
            <div className="flex items-center justify-between bg-warn-soft px-5 py-2.5 text-sm font-semibold">
              <span>{g.label}</span>
              <span className="tabular">{formatMoney(g.total)}</span>
            </div>
            {g.items.length > 0 ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-ink-soft">
                    <th className="px-5 py-2 font-medium">STT</th>
                    <th className="px-3 py-2 font-medium">NCC</th>
                    <th className="px-3 py-2 font-medium">Nội dung</th>
                    <th className="px-3 py-2 font-medium">SĐT</th>
                    <th className="px-3 py-2 text-right font-medium">Công nợ</th>
                    {canEdit && <th className="px-3 py-2" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {g.items.map((p, i) => (
                    <tr key={p.id} className="hover:bg-bg/50">
                      <td className="px-5 py-2 text-ink-soft">{i + 1}</td>
                      <td className="px-3 py-2">{p.supplier_name}</td>
                      <td className="px-3 py-2 text-ink-soft">{p.description}</td>
                      <td className="px-3 py-2 text-ink-soft tabular">{p.phone}</td>
                      <td className="px-3 py-2 text-right tabular font-medium">
                        {formatMoney(p.amount)}
                      </td>
                      {canEdit && (
                        <td className="px-3 py-2">
                          <button
                            onClick={async () => {
                              if (!confirm(`Xoá NCC "${p.supplier_name}"?`)) return;
                              await deletePayable(p.id);
                              onReload();
                            }}
                            className="text-xs text-danger hover:underline"
                          >
                            Xoá
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="px-5 py-2 text-sm text-ink-muted">-</div>
            )}
          </div>
        ))}
        <div className="flex items-center justify-between bg-warn-soft px-5 py-3 font-bold text-sm">
          <span>TỔNG CÔNG NỢ</span>
          <span className="tabular">{formatMoney(grandTotal)}</span>
        </div>
      </div>
      {canEdit && (
        <div className="border-t border-border px-5 py-3">
          {showAdd ? (
            <AddPayableForm
              onSave={async (entry) => {
                await savePayable(periodId, entry);
                setShowAdd(false);
                onReload();
              }}
              onCancel={() => setShowAdd(false)}
            />
          ) : (
            <button
              onClick={() => setShowAdd(true)}
              className="text-sm text-brand hover:underline"
            >
              + Thêm NCC
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function AddPayableForm({
  onSave,
  onCancel,
}: {
  onSave: (entry: {
    category: string;
    supplier_name: string;
    description?: string;
    phone?: string;
    amount: number;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [cat, setCat] = useState("repair");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");

  return (
    <div className="flex flex-wrap items-end gap-2">
      <select
        value={cat}
        onChange={(e) => setCat(e.target.value)}
        className="rounded border border-border px-2 py-1.5 text-sm"
      >
        {Object.entries(SUPPLIER_CATS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <input
        placeholder="Tên NCC"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-32 rounded border border-border px-2 py-1.5 text-sm"
      />
      <input
        placeholder="Nội dung"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        className="w-40 rounded border border-border px-2 py-1.5 text-sm"
      />
      <input
        placeholder="SĐT"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        className="w-28 rounded border border-border px-2 py-1.5 text-sm tabular"
      />
      <input
        type="number"
        placeholder="Công nợ"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="w-28 rounded border border-border px-2 py-1.5 text-right text-sm tabular"
      />
      <button
        disabled={!name || !amount}
        onClick={() =>
          onSave({
            category: cat,
            supplier_name: name,
            description: desc || undefined,
            phone: phone || undefined,
            amount: Number(amount),
          })
        }
        className="rounded bg-brand px-3 py-1.5 text-sm text-white hover:bg-brand-hover disabled:opacity-50"
      >
        Lưu
      </button>
      <button
        onClick={onCancel}
        className="rounded border border-border px-3 py-1.5 text-sm hover:bg-bg"
      >
        Huỷ
      </button>
    </div>
  );
}

/* ========== RECONCILE TAB ========== */
function ReconcileTab({
  data,
  totalRevenue,
  totalExpenses,
  profitLoss,
  totalCashIn,
  totalCashOut,
  totalClosingBalance,
}: {
  data: FinData;
  totalRevenue: number;
  totalExpenses: number;
  profitLoss: number;
  totalCashIn: number;
  totalCashOut: number;
  totalClosingBalance: number;
}) {
  const checks: { label: string; ok: boolean; detail: string }[] = [];

  // Check 1: Lãi lỗ = Doanh thu - Chi phí
  checks.push({
    label: "Lãi/Lỗ = Doanh thu - Chi phí",
    ok: profitLoss === totalRevenue - totalExpenses,
    detail: `${formatMoney(totalRevenue)} - ${formatMoney(totalExpenses)} = ${formatMoney(profitLoss)}`,
  });

  // Check 2: Tồn cuối = Tồn đầu + Thu - Chi
  const totalOpening = data.accounts.reduce(
    (s, a) => s + (a.opening_balance ?? 0),
    0
  );
  const calcClosing = totalOpening + totalCashIn - totalCashOut;
  checks.push({
    label: "Tồn cuối = Tồn đầu + Thu - Chi",
    ok: calcClosing === totalClosingBalance,
    detail: `${formatMoney(totalOpening)} + ${formatMoney(totalCashIn)} - ${formatMoney(totalCashOut)} = ${formatMoney(calcClosing)}`,
  });

  // Check 3: Actual balance matches
  for (const acc of data.accounts) {
    if (acc.actual_balance != null) {
      const closing =
        (acc.opening_balance ?? 0) + (acc.total_in ?? 0) - (acc.total_out ?? 0);
      checks.push({
        label: `Số dư thực ${ACCOUNT_LABELS[acc.account_type] ?? acc.account_type}`,
        ok: closing === acc.actual_balance,
        detail: closing === acc.actual_balance
          ? `Khớp: ${formatMoney(closing)}`
          : `Tính: ${formatMoney(closing)} / Thực: ${formatMoney(acc.actual_balance)} → Lệch ${formatMoney(Math.abs(closing - acc.actual_balance))}`,
      });
    }
  }

  // Check 4: Revenue vs cash in
  const revenueCash =
    data.revenue
      .filter((r) => r.channel === "cash")
      .reduce((s, r) => s + (r.amount ?? 0), 0);
  const cashAccountIn = data.accounts.find((a) => a.account_type === "cash")?.total_in ?? 0;
  if (revenueCash > 0 || cashAccountIn > 0) {
    checks.push({
      label: "DT tiền mặt ≤ Thu tiền mặt (sổ quỹ)",
      ok: revenueCash <= cashAccountIn,
      detail: `DT: ${formatMoney(revenueCash)} / Sổ quỹ thu: ${formatMoney(cashAccountIn)}`,
    });
  }

  return (
    <Card title="Kết quả đối chiếu">
      <div className="divide-y divide-border">
        {checks.map((c, i) => (
          <div key={i} className="flex items-start gap-3 px-5 py-3">
            <span className={`mt-0.5 text-lg ${c.ok ? "text-ok" : "text-danger"}`}>
              {c.ok ? "✓" : "✗"}
            </span>
            <div>
              <div className="text-sm font-medium text-ink">{c.label}</div>
              <div className="text-xs text-ink-soft">{c.detail}</div>
            </div>
          </div>
        ))}
        {checks.length === 0 && (
          <div className="px-5 py-6 text-center text-sm text-ink-muted">
            Chưa có đủ dữ liệu để đối chiếu. Nhập doanh thu, chi phí và quỹ
            tiền trước.
          </div>
        )}
      </div>
    </Card>
  );
}
