import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { DocManager } from "./doc-manager";
import type { Doc } from "./doc-manager";

export default async function DocumentsPage() {
  const me = await requireStaff();

  if (!can(me, "documents.view")) {
    return (
      <>
        <PageHeader title="Tài liệu" />
        <Card title="Tài liệu">
          <EmptyState
            title="Bạn chưa được cấp quyền xem tài liệu chung"
            description="Nhờ chủ studio bật quyền Xem tài liệu cho vai trò của bạn."
          />
        </Card>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: docRows, error }, { data: cats }] = await Promise.all([
    supabase
      .from("documents")
      .select("id, name, category_id, link, signed_on, note")
      .is("order_id", null)
      .order("id", { ascending: false }),
    supabase
      .from("document_categories")
      .select("id, name")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  if (error) {
    console.error("documents: không đọc được danh sách", error);
  }

  const catName = new Map<number, string>();
  (cats as { id: number; name: string }[] | null)?.forEach((c) => catName.set(c.id, c.name));

  const docs: Doc[] = (
    (docRows ?? []) as {
      id: number;
      name: string;
      category_id: number | null;
      link: string | null;
      signed_on: string | null;
      note: string | null;
    }[]
  ).map((d) => ({
    id: d.id,
    name: d.name,
    categoryId: d.category_id,
    categoryName: d.category_id ? (catName.get(d.category_id) ?? null) : null,
    link: d.link,
    signedOn: d.signed_on,
    note: d.note,
  }));

  return (
    <>
      <PageHeader title="Tài liệu" description="Mẫu hợp đồng, bảng giá và quy trình nội bộ" />
      <DocManager
        docs={docs}
        categories={(cats ?? []) as { id: number; name: string }[]}
        canEdit={can(me, "documents.edit")}
      />
    </>
  );
}
