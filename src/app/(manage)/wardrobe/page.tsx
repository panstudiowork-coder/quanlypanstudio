import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey } from "@/lib/format";
import { PageHeader, StatTile } from "@/components/ui";
import { WardrobeManager } from "./wardrobe-manager";
import type { Item } from "./wardrobe-manager";

type StatusRow = {
  item_id: number;
  code: string;
  name: string;
  category_id: number | null;
  size: string | null;
  color: string | null;
  rental_price: number | string;
  is_active: boolean;
  rental_id: number | null;
  taken_on: string | null;
  due_on: string | null;
  customer_name: string | null;
};

export default async function WardrobePage() {
  const me = await requireStaff();
  const supabase = await createClient();

  const [{ data: rows }, { data: cats }, { data: detail }, { data: customers }] =
    await Promise.all([
      supabase
        .from("wardrobe_status")
        .select(
          `item_id, code, name, category_id, size, color, rental_price, is_active,
           rental_id, taken_on, due_on, customer_name`,
        )
        .order("code"),
      supabase.from("wardrobe_categories").select("id, name").order("sort_order"),
      // View không trả giá mua và ghi chú vì danh sách không cần, nhưng form
      // sửa thì cần, nên lấy thêm từ bảng gốc.
      supabase.from("wardrobe_items").select("id, buy_price, note"),
      supabase.from("customers").select("id, full_name, code").order("full_name"),
    ]);

  const extra = new Map<number, { buy: number; note: string | null }>();
  (detail as { id: number; buy_price: number | string; note: string | null }[] | null)?.forEach(
    (d) => extra.set(d.id, { buy: Number(d.buy_price), note: d.note }),
  );

  const catName = new Map<number, string>();
  (cats as { id: number; name: string }[] | null)?.forEach((c) => catName.set(c.id, c.name));

  const items: Item[] = ((rows ?? []) as StatusRow[]).map((r) => ({
    id: r.item_id,
    code: r.code,
    name: r.name,
    categoryId: r.category_id,
    categoryName: r.category_id ? (catName.get(r.category_id) ?? null) : null,
    size: r.size,
    color: r.color,
    buyPrice: extra.get(r.item_id)?.buy ?? 0,
    rentalPrice: Number(r.rental_price),
    isActive: r.is_active,
    note: extra.get(r.item_id)?.note ?? null,
    rentalId: r.rental_id,
    takenOn: r.taken_on,
    dueOn: r.due_on,
    customerName: r.customer_name,
  }));

  // Ngày hôm nay theo giờ Việt Nam, không theo múi giờ của máy chạy server.
  const today = dateKey(new Date());
  const booked = items.filter((i) => i.rentalId !== null);
  const outNow = booked.filter((i) => i.takenOn !== null && i.takenOn <= today);
  const overdue = outNow.filter((i) => i.dueOn !== null && i.dueOn < today);
  const usable = items.filter((i) => i.isActive);

  return (
    <>
      <PageHeader title="Trang phục" description="Tủ đồ cho thuê và lịch mượn trả" />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Bộ đang dùng" value={String(usable.length)} />
        <StatTile label="Khách đang giữ" value={String(outNow.length)} />
        <StatTile label="Quá hạn chưa trả" value={String(overdue.length)} />
      </div>

      <WardrobeManager
        items={items}
        categories={(cats ?? []) as { id: number; name: string }[]}
        customers={(
          (customers ?? []) as { id: number; full_name: string; code: string }[]
        ).map((c) => ({ id: c.id, name: `${c.full_name} (${c.code})` }))}
        canEdit={can(me, "wardrobe.edit")}
        canRent={can(me, "wardrobe.rent")}
        today={today}
      />
    </>
  );
}
