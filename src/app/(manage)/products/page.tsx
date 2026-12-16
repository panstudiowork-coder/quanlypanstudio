import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { ProductManager, type Product } from "./product-manager";

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function ProductsPage() {
  const staff = await requireStaff();
  const supabase = await createClient();

  const [{ data: rows }, { data: groups }] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, code, name, group_id, price, commission_rate, vat_rate, pit_rate, is_active, product_groups ( name )",
      )
      .order("is_active", { ascending: false })
      .order("name"),
    supabase
      .from("product_groups")
      .select("id, name")
      .order("sort_order")
      .order("name"),
  ]);

  const products: Product[] = (rows ?? []).map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    group_id: p.group_id,
    groupName: one(p.product_groups)?.name ?? null,
    price: p.price,
    commission_rate: Number(p.commission_rate),
    vat_rate: Number(p.vat_rate),
    pit_rate: Number(p.pit_rate),
    is_active: p.is_active,
  }));

  return (
    <>
      <PageHeader
        title="Sản phẩm & Dịch vụ"
        description="Bảng giá dùng chung cho mọi đơn hàng"
      />
      <ProductManager
        products={products}
        groups={groups ?? []}
        canCreate={can(staff, "products.create")}
        canEdit={can(staff, "products.edit")}
        canManageGroups={can(staff, "settings.edit")}
      />
    </>
  );
}
