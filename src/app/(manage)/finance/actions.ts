"use server";

import { createClient } from "@/lib/supabase/server";
import { requireStaff, can } from "@/lib/auth";
import { revalidatePath } from "next/cache";

type Staff = Awaited<ReturnType<typeof requireStaff>>;

function requireFinanceView(staff: Staff) {
  if (!can(staff, "finance.view"))
    throw new Error("Không có quyền xem báo cáo tài chính");
}

function requireFinanceEdit(staff: Staff) {
  if (!can(staff, "finance.edit"))
    throw new Error("Không có quyền sửa báo cáo tài chính");
}

export async function getPeriods() {
  const staff = await requireStaff();
  requireFinanceView(staff);
  const supabase = await createClient();
  const { data } = await supabase
    .from("fin_periods")
    .select("*")
    .order("year", { ascending: false })
    .order("month", { ascending: false });
  return data ?? [];
}

export async function createPeriod(month: number, year: number) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  const { data: period, error } = await supabase
    .from("fin_periods")
    .insert({ month, year })
    .select()
    .single();
  if (error) throw new Error(error.message);

  const accounts: { period_id: number; account_type: string }[] = [
    { period_id: period.id, account_type: "cash" },
    { period_id: period.id, account_type: "bank_868" },
    { period_id: period.id, account_type: "bank_979" },
  ];

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const { data: prevAccounts } = await supabase
    .from("fin_cash_accounts")
    .select("account_type, closing_balance")
    .eq(
      "period_id",
      (
        await supabase
          .from("fin_periods")
          .select("id")
          .eq("month", prevMonth)
          .eq("year", prevYear)
          .single()
      ).data?.id ?? -1
    );

  for (const acc of accounts) {
    const prev = prevAccounts?.find(
      (p: { account_type: string }) => p.account_type === acc.account_type
    );
    await supabase.from("fin_cash_accounts").insert({
      ...acc,
      opening_balance: prev?.closing_balance ?? 0,
    });
  }

  revalidatePath("/finance");
  return period;
}

export async function getFinancialData(periodId: number) {
  const staff = await requireStaff();
  requireFinanceView(staff);
  const supabase = await createClient();

  const [period, revenue, expenses, accounts, receivables, payables, serviceTypes] =
    await Promise.all([
      supabase.from("fin_periods").select("*").eq("id", periodId).single(),
      supabase
        .from("fin_revenue_entries")
        .select("*")
        .eq("period_id", periodId),
      supabase
        .from("fin_expense_entries")
        .select("*")
        .eq("period_id", periodId)
        .order("expense_group")
        .order("seq"),
      supabase
        .from("fin_cash_accounts")
        .select("*")
        .eq("period_id", periodId),
      supabase
        .from("fin_receivables")
        .select("*")
        .eq("period_id", periodId)
        .order("seq"),
      supabase
        .from("fin_payables")
        .select("*")
        .eq("period_id", periodId),
      supabase
        .from("fin_service_types")
        .select("*")
        .order("seq"),
    ]);

  return {
    period: period.data,
    revenue: revenue.data ?? [],
    expenses: expenses.data ?? [],
    accounts: accounts.data ?? [],
    receivables: receivables.data ?? [],
    payables: payables.data ?? [],
    serviceTypes: serviceTypes.data ?? [],
  };
}

export async function upsertRevenue(
  periodId: number,
  serviceType: string,
  channel: string,
  amount: number
) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  const { error } = await supabase.from("fin_revenue_entries").upsert(
    { period_id: periodId, service_type: serviceType, channel, amount },
    { onConflict: "period_id,service_type,channel" }
  );
  if (error) throw new Error(error.message);
  revalidatePath("/finance");
}

export async function saveExpense(
  periodId: number,
  entry: {
    id?: number;
    expense_group: string;
    seq: number;
    description: string;
    amount: number;
    staff_name?: string;
    staff_role?: string;
    notes?: string;
  }
) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  if (entry.id) {
    const { error } = await supabase
      .from("fin_expense_entries")
      .update({
        expense_group: entry.expense_group,
        seq: entry.seq,
        description: entry.description,
        amount: entry.amount,
        staff_name: entry.staff_name,
        staff_role: entry.staff_role,
        notes: entry.notes,
      })
      .eq("id", entry.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("fin_expense_entries").insert({
      period_id: periodId,
      ...entry,
    });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/finance");
}

export async function deleteExpense(id: number) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();
  await supabase.from("fin_expense_entries").delete().eq("id", id);
  revalidatePath("/finance");
}

export async function updateCashAccount(
  periodId: number,
  accountType: string,
  totalIn: number,
  totalOut: number,
  actualBalance?: number
) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  const { error } = await supabase
    .from("fin_cash_accounts")
    .update({
      total_in: totalIn,
      total_out: totalOut,
      actual_balance: actualBalance,
    })
    .eq("period_id", periodId)
    .eq("account_type", accountType);
  if (error) throw new Error(error.message);
  revalidatePath("/finance");
}

export async function saveReceivable(
  periodId: number,
  entry: {
    id?: number;
    seq: number;
    customer_name: string;
    description?: string;
    total_debt: number;
    total_paid: number;
    notes?: string;
  }
) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  if (entry.id) {
    const { error } = await supabase
      .from("fin_receivables")
      .update({
        seq: entry.seq,
        customer_name: entry.customer_name,
        description: entry.description,
        total_debt: entry.total_debt,
        total_paid: entry.total_paid,
        notes: entry.notes,
      })
      .eq("id", entry.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("fin_receivables").insert({
      period_id: periodId,
      ...entry,
    });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/finance");
}

export async function deleteReceivable(id: number) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();
  await supabase.from("fin_receivables").delete().eq("id", id);
  revalidatePath("/finance");
}

export async function savePayable(
  periodId: number,
  entry: {
    id?: number;
    category: string;
    supplier_name: string;
    description?: string;
    phone?: string;
    amount: number;
    notes?: string;
  }
) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  if (entry.id) {
    const { error } = await supabase
      .from("fin_payables")
      .update({
        category: entry.category,
        supplier_name: entry.supplier_name,
        description: entry.description,
        phone: entry.phone,
        amount: entry.amount,
        notes: entry.notes,
      })
      .eq("id", entry.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("fin_payables").insert({
      period_id: periodId,
      ...entry,
    });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/finance");
}

export async function deletePayable(id: number) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();
  await supabase.from("fin_payables").delete().eq("id", id);
  revalidatePath("/finance");
}

export async function lockPeriod(periodId: number) {
  const staff = await requireStaff();
  requireFinanceEdit(staff);
  const supabase = await createClient();

  const { error } = await supabase
    .from("fin_periods")
    .update({
      status: "locked",
      locked_at: new Date().toISOString(),
      locked_by: staff.id,
    })
    .eq("id", periodId);
  if (error) throw new Error(error.message);
  revalidatePath("/finance");
}

export async function unlockPeriod(periodId: number) {
  const staff = await requireStaff();
  if (!staff.isOwner) throw new Error("Chỉ chủ studio mới mở lại kỳ đã chốt");
  const supabase = await createClient();

  const { error } = await supabase
    .from("fin_periods")
    .update({ status: "open", locked_at: null, locked_by: null })
    .eq("id", periodId);
  if (error) throw new Error(error.message);
  revalidatePath("/finance");
}
