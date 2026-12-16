"use client";

import { useActionState, useState } from "react";
import { Plus, X, Pencil, Trash2, ExternalLink, Check, Undo2 } from "lucide-react";
import {
  saveAlbum,
  setAlbumDelivered,
  removeAlbum,
} from "@/app/(manage)/albums/actions";
import type { AlbumState } from "@/app/(manage)/albums/actions";
import { formatDate, formatDateTime } from "@/lib/format";
import { Card } from "@/components/ui";

export type AlbumRow = {
  id: number;
  code: string;
  name: string;
  kind: "online" | "print";
  link: string | null;
  accessCode: string | null;
  photoCount: number | null;
  deliveredAt: string | null;
  expiresOn: string | null;
  note: string | null;
};

const EMPTY: AlbumState = { error: null, ok: false };

const KIND_LABEL = { online: "Ảnh online", print: "Album in" } as const;

function DeliverButton({
  album,
  orderId,
}: {
  album: AlbumRow;
  orderId: number;
}) {
  const [state, action, pending] = useActionState(setAlbumDelivered, EMPTY);
  const delivered = album.deliveredAt !== null;
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="album_id" value={album.id} />
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="delivered" value={delivered ? "no" : "yes"} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
          delivered
            ? "bg-bg text-ink-muted hover:text-ink"
            : "bg-ok-soft text-ok hover:brightness-95"
        }`}
      >
        {delivered ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
        {delivered ? "Bỏ đánh dấu" : "Đã giao"}
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

function DeleteAlbum({ id, orderId }: { id: number; orderId: number }) {
  const [state, action, pending] = useActionState(removeAlbum, EMPTY);
  return (
    <form action={action}>
      <input type="hidden" name="album_id" value={id} />
      <input type="hidden" name="order_id" value={orderId} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Xoá album"
        title={state.error ?? "Xoá album"}
        className={`rounded-lg p-1.5 transition disabled:opacity-50 ${
          state.error ? "text-danger" : "text-ink-muted hover:bg-danger-soft hover:text-danger"
        }`}
      >
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}

export function AlbumPanel({
  orderId,
  albums,
  canWrite,
}: {
  orderId: number;
  albums: AlbumRow[];
  canWrite: boolean;
}) {
  const [state, action, pending] = useActionState(saveAlbum, EMPTY);
  const [editing, setEditing] = useState<AlbumRow | null>(null);
  const [open, setOpen] = useState(false);
  const showForm = canWrite && (open || editing !== null);

  return (
    <Card title="Album giao ảnh">
      {albums.length === 0 && !showForm ? (
        <p className="px-5 py-6 text-center text-sm text-ink-soft">
          Chưa có album nào cho đơn này.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {albums.map((a) => (
            <li key={a.id} className="px-5 py-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink">{a.name}</span>
                    <span className="tabular text-xs text-ink-muted">{a.code}</span>
                    <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink-soft">
                      {KIND_LABEL[a.kind]}
                    </span>
                    {a.deliveredAt ? (
                      <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">
                        Đã giao {formatDateTime(a.deliveredAt)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">
                        Chưa giao
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {a.photoCount !== null && `${a.photoCount} ảnh`}
                    {a.photoCount !== null && a.expiresOn && " · "}
                    {a.expiresOn && `hạn tải ${formatDate(a.expiresOn)}`}
                    {a.accessCode && ` · mã ${a.accessCode}`}
                  </p>
                  {a.link && (
                    <a
                      href={a.link}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                    >
                      <ExternalLink className="size-3" />
                      Mở link album
                    </a>
                  )}
                  {a.note && <p className="mt-0.5 text-xs text-ink-soft">{a.note}</p>}
                </div>

                {canWrite && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <DeliverButton album={a} orderId={orderId} />
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(a);
                        setOpen(true);
                      }}
                      aria-label={`Sửa ${a.name}`}
                      className="rounded-lg p-1.5 text-ink-muted transition hover:bg-bg hover:text-ink"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <DeleteAlbum id={a.id} orderId={orderId} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canWrite && (
        <div className="border-t border-border px-5 py-4">
          {!showForm ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm text-brand transition hover:text-brand-hover"
            >
              <Plus className="size-4" />
              Thêm album
            </button>
          ) : (
            <form
              key={`album-${editing?.id ?? "new"}-${state.ok}`}
              action={action}
              className="space-y-3"
            >
              <input type="hidden" name="order_id" value={orderId} />
              {editing && <input type="hidden" name="id" value={editing.id} />}

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  {editing ? editing.code : "Album mới"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setOpen(false);
                  }}
                  aria-label="Đóng biểu mẫu album"
                  className="rounded-lg p-1 text-ink-muted transition hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  name="name"
                  required
                  defaultValue={editing?.name ?? ""}
                  placeholder="Ảnh gốc buổi chụp ngoại cảnh"
                  aria-label="Tên album"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />
                <select
                  name="kind"
                  defaultValue={editing?.kind ?? "online"}
                  aria-label="Loại album"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                >
                  <option value="online">Ảnh online</option>
                  <option value="print">Album in</option>
                </select>
              </div>

              <input
                name="link"
                type="url"
                defaultValue={editing?.link ?? ""}
                placeholder="https://drive.google.com/..."
                aria-label="Link album"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
              />

              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  name="access_code"
                  defaultValue={editing?.accessCode ?? ""}
                  placeholder="Mã truy cập"
                  aria-label="Mã truy cập"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />
                <input
                  name="photo_count"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={editing?.photoCount ?? ""}
                  placeholder="Số ảnh"
                  aria-label="Số ảnh"
                  className="tabular w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />
                <label className="text-xs text-ink-soft">
                  Hạn tải
                  <input
                    name="expires_on"
                    type="date"
                    defaultValue={editing?.expiresOn ?? ""}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                  />
                </label>
              </div>

              <input
                name="note"
                defaultValue={editing?.note ?? ""}
                placeholder="Ghi chú"
                aria-label="Ghi chú album"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
              />

              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && <p className="text-sm text-ok">Đã lưu.</p>}

              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
              >
                {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm album"}
              </button>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
