import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { LOOKUPS } from "./config";
import type { LookupTable } from "./config";
import { LookupEditor } from "./lookup-editor";
import type { LookupItem } from "./lookup-editor";
import { RoleEditor } from "./role-editor";
import type { RoleRow } from "./role-editor";

type RawRow = {
  id: number;
  name: string;
  sort_order?: number | null;
  is_active?: boolean | null;
  commission_multiplier?: number | string | null;
  group_id?: number | null;
  description?: string | null;
};

const TABLES = Object.keys(LOOKUPS) as LookupTable[];

export default async function SettingsPage({
  searchParams,
}: PageProps<"/settings">) {
  const me = await requireStaff();

  if (!can(me, "settings.edit") && !me.isOwner) {
    return (
      <>
        <PageHeader title="Cài đặt" description="Danh mục, vai trò và quyền" />
        <Card>
          <EmptyState
            title="Bạn không có quyền vào phần cài đặt"
            description="Nhờ chủ studio cấp quyền nếu bạn cần sửa danh mục."
          />
        </Card>
      </>
    );
  }

  const params = await searchParams;
  const tab = params?.tab === "roles" ? "roles" : "lookups";

  const supabase = await createClient();

  // Mỗi bảng có bộ cột riêng nên không gộp chung một câu select được.
  const lookupResults = await Promise.all(
    TABLES.map(async (t) => {
      const spec = LOOKUPS[t];
      const extra = "extra" in spec ? spec.extra : undefined;
      const cols = [
        "id",
        "name",
        spec.sort ? "sort_order" : null,
        spec.active ? "is_active" : null,
        extra === "multiplier" ? "commission_multiplier" : null,
        extra === "group" ? "group_id" : null,
        extra === "description" ? "description" : null,
      ]
        .filter(Boolean)
        .join(", ");

      let q = supabase.from(t).select(cols);
      if (extra === "group") q = q.order("group_id");
      if (spec.sort) q = q.order("sort_order");
      q = q.order("name");

      const { data, error } = await q;
      if (error) console.error(`Không đọc được danh mục ${t}:`, error);

      const items: LookupItem[] = ((data ?? []) as unknown as RawRow[]).map((r) => ({
        id: r.id,
        name: r.name,
        sortOrder: r.sort_order ?? 0,
        isActive: r.is_active ?? true,
        multiplier:
          r.commission_multiplier == null ? null : Number(r.commission_multiplier),
        groupId: r.group_id ?? null,
        description: r.description ?? null,
      }));
      return [t, items] as const;
    }),
  );

  const byTable = new Map(lookupResults);
  const expenseGroups = (byTable.get("expense_groups") ?? []).map((g) => ({
    id: g.id,
    name: g.name,
  }));

  const { data: rawRoles } = await supabase
    .from("roles")
    .select("id, name, description, permissions, is_system")
    .order("name");

  // Chỉ chủ studio mới chắc chắn thấy đủ bảng nhân viên; người khác đếm ra
  // con số thiếu, thà không hiện còn hơn hiện sai.
  let countByRole: Map<number, number> | null = null;
  if (me.isOwner) {
    const { data: staffRows } = await supabase.from("staff").select("role_id");
    countByRole = new Map();
    (staffRows as { role_id: number | null }[] | null)?.forEach((s) => {
      if (s.role_id != null) {
        countByRole!.set(s.role_id, (countByRole!.get(s.role_id) ?? 0) + 1);
      }
    });
  }

  const roles: RoleRow[] = (
    (rawRoles ?? []) as {
      id: number;
      name: string;
      description: string | null;
      permissions: string[] | null;
      is_system: boolean;
    }[]
  ).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    permissions: r.permissions ?? [],
    isSystem: r.is_system,
    staffCount: countByRole ? (countByRole.get(r.id) ?? 0) : null,
  }));

  const canEditLookups = can(me, "settings.edit") || me.isOwner;

  return (
    <>
      <PageHeader title="Cài đặt" description="Danh mục, vai trò và quyền" />

      <div className="mb-5 flex gap-1 border-b border-border">
        {([
          ["lookups", "Danh mục"],
          ["roles", "Vai trò và quyền"],
        ] as const).map(([key, label]) => (
          <Link
            key={key}
            href={key === "lookups" ? "/settings" : "/settings?tab=roles"}
            aria-current={tab === key ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm transition ${
              tab === key
                ? "border-brand font-medium text-brand"
                : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {tab === "roles" ? (
        <RoleEditor roles={roles} isOwner={me.isOwner} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {TABLES.map((t) => (
            <LookupEditor
              key={t}
              table={t}
              items={byTable.get(t) ?? []}
              groups={expenseGroups}
              canEdit={canEditLookups}
            />
          ))}
        </div>
      )}
    </>
  );
}
