import { Wallet, Landmark, Banknote } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { TransactionForm } from "./transaction-form";
import { TransactionRow, type Tx } from "./transaction-row";
import { TX_KINDS, KIND_PERMISSION } from "./kinds";

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function BalanceCard({
  name,
  cash,
  transfer,
  total,
  icon,
}: {
  name: string;
  cash: number;
  transfer: number;
  total: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-ink-soft">
        {icon}
        <span className="truncate text-sm font-medium">{name}</span>
      </div>
      <p className="tabular mt-2 text-xl font-semibold text-ink">
        {formatMoney(total)}
      </p>
      <p className="tabular mt-1 text-xs text-ink-muted">
        Mặt {formatMoney(cash)} · CK {formatMoney(transfer)}
      </p>
    </div>
  );
}

export default async function WalletPage() {
  const staff = await requireStaff();
  const supabase = await createClient();

  const seesEverything =
    staff.isOwner ||
    can(staff, "wallet.staff_wallets") ||
    can(staff, "wallet.company");

  const [
    { data: accountBalances },
    { data: staffBalances },
    { data: rows },
    { data: accounts },
    { data: staffList },
  ] = await Promise.all([
    supabase.from("wallet_account_balances").select("*").order("name"),
    supabase.from("staff_wallet_balances").select("*").order("full_name"),
    supabase
      .from("wallet_transactions")
      // Bảng này có bốn khoá ngoại trỏ sang staff và hai sang wallet_accounts,
      // nên phải gọi đích danh tên ràng buộc, không thì PostgREST không đoán được.
      .select(
        `id, kind, amount, status, delivery_method, occurred_on, note, reject_reason,
         order_payment_id, created_by, from_staff_id, from_account_id,
         from_staff:staff!wallet_transactions_from_staff_id_fkey ( full_name ),
         to_staff:staff!wallet_transactions_to_staff_id_fkey ( full_name ),
         creator:staff!wallet_transactions_created_by_fkey ( full_name ),
         from_account:wallet_accounts!wallet_transactions_from_account_id_fkey ( name ),
         to_account:wallet_accounts!wallet_transactions_to_account_id_fkey ( name )`,
      )
      .order("occurred_on", { ascending: false })
      .order("id", { ascending: false })
      .limit(100),
    supabase
      .from("wallet_accounts")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("staff_directory")
      .select("id, full_name, code")
      .eq("is_active", true)
      .order("full_name"),
  ]);

  const transactions: Tx[] = (rows ?? []).map((t) => {
    const fromStaff = one(t.from_staff)?.full_name;
    const toStaff = one(t.to_staff)?.full_name;
    const fromAccount = one(t.from_account)?.name;
    const toAccount = one(t.to_account)?.name;

    return {
      id: t.id,
      kind: t.kind,
      amount: t.amount,
      status: t.status,
      method: t.delivery_method,
      occurred_on: t.occurred_on,
      note: t.note,
      rejectReason: t.reject_reason,
      // Lệnh thu từ đơn không có đầu gửi: tiền đến từ khách hàng.
      fromLabel: fromStaff ?? fromAccount ?? (t.order_payment_id ? "Khách hàng" : "—"),
      toLabel: toStaff ?? toAccount ?? "—",
      createdByName: one(t.creator)?.full_name ?? null,
      createdById: t.created_by,
      fromStaffId: t.from_staff_id,
    };
  });

  const pending = transactions.filter((t) => t.status === "pending");
  const mayApproveAtAll =
    staff.isOwner ||
    can(staff, "wallet.company.approve") ||
    can(staff, "wallet.approve");

  // Không ai duyệt khoản mình tạo hoặc mình gửi. Chủ studio là ngoại lệ vì
  // studio một người thì không còn ai khác để duyệt.
  const canApproveTx = (t: Tx) =>
    mayApproveAtAll &&
    (staff.isOwner ||
      (t.createdById !== staff.id && t.fromStaffId !== staff.id));

  const myKinds = TX_KINDS.filter((k) => can(staff, KIND_PERMISSION[k]));

  // Số dư khả dụng của chính mình, tính đúng như trigger ở database: số đã
  // duyệt trừ các khoản mình đang chờ duyệt. Hiện lên form để người dùng
  // biết trước, thay vì bấm xong mới nhận lỗi.
  const myBalance = (staffBalances ?? []).find((b) => b.staff_id === staff.id);
  const pendingOut = (method: "cash" | "transfer") =>
    transactions
      .filter(
        (t) =>
          t.status === "pending" &&
          t.fromStaffId === staff.id &&
          t.method === method,
      )
      .reduce((sum, t) => sum + Number(t.amount), 0);

  const available = {
    cash: Number(myBalance?.cash_balance ?? 0) - pendingOut("cash"),
    transfer: Number(myBalance?.transfer_balance ?? 0) - pendingOut("transfer"),
  };

  // Cùng công thức cho quỹ, để con số trên form khớp với trigger.
  const accountPendingOut = (accountId: number, method: "cash" | "transfer") =>
    (rows ?? [])
      .filter(
        (t) =>
          t.status === "pending" &&
          t.from_account_id === accountId &&
          t.delivery_method === method,
      )
      .reduce((sum, t) => sum + Number(t.amount), 0);

  const accountAvailable: Record<number, { cash: number; transfer: number }> =
    Object.fromEntries(
      (accountBalances ?? []).map((a) => [
        a.account_id,
        {
          cash: Number(a.cash_balance) - accountPendingOut(a.account_id, "cash"),
          transfer:
            Number(a.transfer_balance) -
            accountPendingOut(a.account_id, "transfer"),
        },
      ]),
    );

  // Nhân viên thường chỉ thấy ví của chính mình.
  const visibleStaffBalances = seesEverything
    ? (staffBalances ?? [])
    : (staffBalances ?? []).filter((b) => b.staff_id === staff.id);

  return (
    <>
      <PageHeader
        title="Ví"
        description="Tiền mặt và chuyển khoản đang nằm ở đâu"
      />

      <div className="space-y-5">
        {(staff.isOwner || can(staff, "wallet.company")) &&
          (accountBalances?.length ?? 0) > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-medium tracking-wide text-ink-muted uppercase">
                Quỹ cửa hàng
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {accountBalances?.map((a) => (
                  <BalanceCard
                    key={a.account_id}
                    name={a.name}
                    cash={Number(a.cash_balance)}
                    transfer={Number(a.transfer_balance)}
                    total={Number(a.balance)}
                    icon={
                      a.kind === "bank" ? (
                        <Landmark className="size-4" />
                      ) : (
                        <Banknote className="size-4" />
                      )
                    }
                  />
                ))}
              </div>
            </section>
          )}

        {visibleStaffBalances.length > 0 && (
          <section>
            <h2 className="mb-2 text-xs font-medium tracking-wide text-ink-muted uppercase">
              {seesEverything ? "Ví nhân viên" : "Ví của tôi"}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleStaffBalances.map((b) => (
                <BalanceCard
                  key={b.staff_id}
                  name={`${b.full_name} (${b.code})`}
                  cash={Number(b.cash_balance)}
                  transfer={Number(b.transfer_balance)}
                  total={Number(b.balance)}
                  icon={<Wallet className="size-4" />}
                />
              ))}
            </div>
          </section>
        )}

        {/*
          Dọn form bằng cách cho nó mount lại, chứ không gọi form.reset().
          reset() chỉ xoá DOM; các ô do React giữ state vẫn nguyên giá trị cũ,
          nên nhãn hiển thị một đằng mà giá trị gửi đi một nẻo, và ô bắt buộc
          thì rỗng khiến bấm nút không ra gì. Đổi key thì state và DOM cùng
          về mặc định. Id giao dịch mới nhất chỉ đổi khi ghi thành công, nên
          lần gửi lỗi vẫn giữ nguyên những gì đã nhập.
        */}
        <TransactionForm
          key={`tx-form-${rows?.[0]?.id ?? 0}`}
          kinds={myKinds}
          accounts={accounts ?? []}
          staffList={(staffList ?? []).filter((s) => s.id !== staff.id)}
          available={available}
          accountAvailable={accountAvailable}
        />

        {pending.length > 0 && (
          <Card title={`Chờ duyệt (${pending.length})`}>
            <ul className="divide-y divide-border">
              {pending.map((t) => (
                <TransactionRow key={t.id} tx={t} canApprove={canApproveTx(t)} />
              ))}
            </ul>
          </Card>
        )}

        <Card title="Lịch sử giao dịch">
          {transactions.length > 0 ? (
            <ul className="divide-y divide-border">
              {transactions.map((t) => (
                <TransactionRow key={t.id} tx={t} canApprove={false} />
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-ink-soft">
              Chưa có giao dịch nào.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
