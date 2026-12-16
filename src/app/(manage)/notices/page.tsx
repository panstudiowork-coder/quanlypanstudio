import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatTile } from "@/components/ui";
import { NoticeBoard } from "./notice-board";
import type { Notice } from "./notice-board";

type Raw = {
  id: number;
  title: string;
  body: string | null;
  is_pinned: boolean;
  created_at: string;
  staff: { full_name: string } | { full_name: string }[] | null;
};

function one<T>(v: T | T[] | null): T | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

export default async function NoticesPage() {
  const me = await requireStaff();
  const supabase = await createClient();

  const [{ data: rows, error }, { data: reads }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, is_pinned, created_at, staff ( full_name )")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    // Policy announcement_reads_select đã lọc sẵn theo người đang đăng nhập,
    // nên không cần lọc lại staff_id ở đây.
    supabase.from("announcement_reads").select("announcement_id"),
  ]);

  if (error) {
    console.error("notices: không đọc được bảng tin", error);
  }

  const readIds = new Set(
    ((reads ?? []) as { announcement_id: number }[]).map((r) => r.announcement_id),
  );

  const notices: Notice[] = ((rows ?? []) as Raw[]).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    isPinned: n.is_pinned,
    createdAt: n.created_at,
    authorName: one(n.staff)?.full_name ?? null,
    readByMe: readIds.has(n.id),
  }));

  const unread = notices.filter((n) => !n.readByMe).length;

  return (
    <>
      <PageHeader title="Thông báo" description="Bảng tin chung của studio" />

      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <StatTile label="Chưa đọc" value={String(unread)} />
        <StatTile label="Tổng thông báo" value={String(notices.length)} />
      </div>

      <NoticeBoard notices={notices} canEdit={can(me, "announcements.edit")} />
    </>
  );
}
