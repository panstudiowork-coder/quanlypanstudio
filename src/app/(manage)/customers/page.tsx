import { Search } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { CustomerManager, type CustomerRow } from "./customer-manager";

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function CustomersPage({
  searchParams,
}: PageProps<"/customers">) {
  const me = await requireStaff();
  const params = await searchParams;
  const raw = typeof params?.q === "string" ? params.q.trim() : "";

  // PostgREST dùng dấu phẩy và ngoặc làm cú pháp cho bộ lọc .or(), nên để
  // nguyên những ký tự này trong chuỗi người dùng gõ sẽ làm vỡ câu truy vấn.
  // Dấu % và _ là ký tự đại diện của ilike, cũng bỏ luôn cho khỏi khó hiểu.
  const q = raw.replace(/[,()%_*]/g, " ").trim().slice(0, 60);

  const supabase = await createClient();

  let query = supabase
    .from("customers")
    .select(
      `id, code, full_name, phone, email, address, birthday, note, created_at,
       channel_id, source_id, referrer_id,
       customer_sources ( name )`,
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,phone.ilike.%${q}%,code.ilike.%${q}%`,
    );
  }

  const [{ data: rows }, { data: channels }, { data: sources }] =
    await Promise.all([
      query,
      supabase.from("channels").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("customer_sources").select("id, name").eq("is_active", true).order("sort_order"),
    ]);

  const ids = (rows ?? []).map((c) => c.id);

  // Gộp số đơn và số tiền đã thu ở phía ứng dụng: PostgREST không có hàm gộp
  // cho quan hệ lồng, mà thêm một view nữa chỉ để đếm thì chưa đáng.
  const { data: orderRows } = ids.length
    ? await supabase
        .from("orders")
        .select("customer_id, paid_amount")
        .in("customer_id", ids)
    : { data: [] };

  const stats = new Map<number, { count: number; paid: number }>();
  (orderRows ?? []).forEach((o) => {
    if (o.customer_id === null) return;
    const cur = stats.get(o.customer_id) ?? { count: 0, paid: 0 };
    cur.count += 1;
    cur.paid += Number(o.paid_amount ?? 0);
    stats.set(o.customer_id, cur);
  });

  const customers: CustomerRow[] = (rows ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    full_name: c.full_name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    birthday: c.birthday,
    channel_id: c.channel_id,
    source_id: c.source_id,
    referrer_id: c.referrer_id,
    note: c.note,
    created_at: c.created_at,
    orderCount: stats.get(c.id)?.count ?? 0,
    totalSpent: stats.get(c.id)?.paid ?? 0,
    sourceName: one(c.customer_sources)?.name ?? null,
  }));

  return (
    <>
      <PageHeader title="Khách hàng" description="Hồ sơ và lịch sử giao dịch" />

      <form method="get" className="mb-5 flex max-w-md items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            name="q"
            defaultValue={raw}
            placeholder="Tìm theo tên, số điện thoại hoặc mã khách"
            aria-label="Tìm khách hàng"
            className="w-full rounded-lg border border-border bg-surface py-2 pe-3 ps-9 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
        >
          Tìm
        </button>
      </form>

      {/*
        Luôn dựng CustomerManager, kể cả khi danh sách rỗng: nút "Thêm khách"
        nằm trong đó, nếu thay cả khối bằng EmptyState thì lúc chưa có khách
        nào sẽ không có đường nào thêm khách đầu tiên.
      */}
      <CustomerManager
        customers={customers}
        channels={channels ?? []}
        sources={sources ?? []}
        referrers={customers.map((c) => ({
          id: c.id,
          name: `${c.full_name} (${c.code})`,
        }))}
        canCreate={can(me, "customers.create")}
        canEdit={can(me, "customers.edit")}
        canDelete={can(me, "customers.delete")}
        emptyTitle={q ? `Không có khách nào khớp "${raw}"` : "Chưa có khách nào"}
        emptyDescription={
          q
            ? "Thử bỏ bớt ký tự, hoặc tìm bằng số điện thoại."
            : "Khách được tạo tự động khi bạn mở đơn, hoặc thêm tay ở đây."
        }
      />
    </>
  );
}
