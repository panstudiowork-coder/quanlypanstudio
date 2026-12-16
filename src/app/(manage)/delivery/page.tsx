import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey, formatDate, formatDateTime } from "@/lib/format";
import { PageHeader, Card, StatTile, EmptyState } from "@/components/ui";

type Raw = {
  id: number;
  code: string;
  name: string;
  kind: "online" | "print";
  link: string | null;
  photo_count: number | null;
  delivered_at: string | null;
  expires_on: string | null;
  order_id: number;
  orders: { code: string; deliver_at: string | null } | { code: string; deliver_at: string | null }[] | null;
};

function one<T>(v: T | T[] | null): T | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

const KIND_LABEL = { online: "Ảnh online", print: "Album in" } as const;

export default async function DeliveryPage() {
  await requireStaff();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("albums")
    .select(
      `id, code, name, kind, link, photo_count, delivered_at, expires_on,
       order_id, orders ( code, deliver_at )`,
    )
    .order("delivered_at", { nullsFirst: true })
    .order("id", { ascending: false })
    .limit(200);

  if (error) {
    // Hỏng truy vấn mà im lặng thì trang trông y như chưa có album nào.
    console.error("delivery: không đọc được danh sách album", error);
  }

  const rows = ((data ?? []) as Raw[]).map((a) => ({
    ...a,
    orderCode: one(a.orders)?.code ?? "",
    orderDeliverAt: one(a.orders)?.deliver_at ?? null,
  }));

  const today = dateKey(new Date());
  const pending = rows.filter((a) => a.delivered_at === null);
  const done = rows.filter((a) => a.delivered_at !== null);
  const late = pending.filter(
    (a) => a.orderDeliverAt !== null && a.orderDeliverAt.slice(0, 10) < today,
  );
  const expiring = done.filter(
    (a) => a.expires_on !== null && a.expires_on >= today,
  );

  const row = (a: (typeof rows)[number]) => (
    <li key={a.id} className="px-5 py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink">{a.name}</span>
            <span className="tabular text-xs text-ink-muted">{a.code}</span>
            <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-soft">
              {KIND_LABEL[a.kind]}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            <Link href={`/orders/${a.order_id}`} className="text-brand hover:underline">
              {a.orderCode}
            </Link>
            {a.orderDeliverAt && ` · hẹn giao ${formatDateTime(a.orderDeliverAt)}`}
            {a.photo_count !== null && ` · ${a.photo_count} ảnh`}
            {a.expires_on && ` · hạn tải ${formatDate(a.expires_on)}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {a.delivered_at && (
            <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">
              Đã giao {formatDateTime(a.delivered_at)}
            </span>
          )}
          {a.link && (
            <a
              href={a.link}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
            >
              <ExternalLink className="size-3" />
              Link
            </a>
          )}
        </div>
      </div>
    </li>
  );

  return (
    <>
      <PageHeader title="Giao ảnh" description="Album của tất cả các đơn, xếp theo việc cần làm" />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Chưa giao" value={String(pending.length)} />
        <StatTile label="Trễ hẹn giao" value={String(late.length)} />
        <StatTile label="Link còn hạn tải" value={String(expiring.length)} />
      </div>

      <div className="space-y-5">
        <Card title={`Chưa giao (${pending.length})`}>
          {pending.length === 0 ? (
            <EmptyState
              title="Không còn album nào chờ giao"
              description="Album thêm vào đơn sẽ hiện ở đây cho tới khi đánh dấu đã giao."
            />
          ) : (
            <ul className="divide-y divide-border">{pending.map(row)}</ul>
          )}
        </Card>

        {done.length > 0 && (
          <Card title={`Đã giao (${done.length})`}>
            <ul className="divide-y divide-border">{done.map(row)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
