import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card } from "@/components/ui";
import { OrderForm } from "./order-form";

export default async function NewOrderPage() {
  const staff = await requireStaff();

  if (!can(staff, "orders.create")) {
    return (
      <>
        <PageHeader title="Tạo đơn hàng" />
        <Card>
          <p className="px-6 py-10 text-center text-sm text-ink-soft">
            Bạn không có quyền tạo đơn hàng.
          </p>
        </Card>
      </>
    );
  }

  const supabase = await createClient();

  const [
    branches,
    statuses,
    categories,
    channels,
    sources,
    campaigns,
    products,
    staffList,
    customers,
  ] = await Promise.all([
    supabase.from("branches").select("id, name").eq("is_active", true).order("name"),
    supabase.from("order_statuses").select("id, name, color").eq("is_active", true).order("sort_order"),
    supabase.from("order_categories").select("id, name").eq("is_active", true).order("sort_order"),
    supabase.from("channels").select("id, name").eq("is_active", true).order("sort_order"),
    supabase.from("customer_sources").select("id, name").eq("is_active", true).order("sort_order"),
    supabase.from("campaigns").select("id, name").eq("is_active", true).order("name"),
    supabase.from("products").select("id, code, name, price").eq("is_active", true).order("name"),
    supabase.from("staff_directory").select("id, full_name, code").eq("is_active", true).order("full_name"),
    supabase.from("customers").select("id, code, full_name, phone").order("created_at", { ascending: false }).limit(300),
  ]);

  return (
    <>
      <PageHeader
        title="Tạo đơn hàng"
        description="Điền các phần bên dưới rồi bấm Lưu đơn hàng"
        action={
          <Link
            href="/orders"
            className="rounded-lg border border-border px-3.5 py-2 text-sm text-ink-soft transition hover:bg-surface hover:text-ink"
          >
            Huỷ
          </Link>
        }
      />
      <OrderForm
        defaultBranchId={staff.branchId}
        branches={branches.data ?? []}
        statuses={statuses.data ?? []}
        categories={categories.data ?? []}
        channels={channels.data ?? []}
        sources={sources.data ?? []}
        campaigns={campaigns.data ?? []}
        products={products.data ?? []}
        staffList={staffList.data ?? []}
        customers={customers.data ?? []}
      />
    </>
  );
}
