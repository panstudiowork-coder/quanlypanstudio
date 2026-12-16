"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { saveReview } from "@/app/(manage)/albums/actions";
import type { AlbumState } from "@/app/(manage)/albums/actions";
import { formatDate } from "@/lib/format";
import { Card } from "@/components/ui";

export type ReviewRow = {
  rating: number;
  comment: string | null;
  reviewedOn: string;
};

const EMPTY: AlbumState = { error: null, ok: false };

function Stars({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={`size-4 ${n <= value ? "fill-warn text-warn" : "text-border-strong"}`}
        />
      ))}
    </span>
  );
}

export function ReviewPanel({
  orderId,
  review,
  canWrite,
}: {
  orderId: number;
  review: ReviewRow | null;
  canWrite: boolean;
}) {
  const [state, action, pending] = useActionState(saveReview, EMPTY);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(review?.rating ?? 0);

  return (
    <Card title="Khách đánh giá">
      {review && !open ? (
        <div className="space-y-2 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Stars value={review.rating} />
            <span className="text-sm text-ink">{review.rating}/5</span>
            <span className="text-xs text-ink-muted">
              ghi ngày {formatDate(review.reviewedOn)}
            </span>
          </div>
          {review.comment && <p className="text-sm text-ink-soft">{review.comment}</p>}
          {canWrite && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-xs text-brand transition hover:text-brand-hover"
            >
              Sửa đánh giá
            </button>
          )}
        </div>
      ) : !canWrite ? (
        <p className="px-5 py-6 text-center text-sm text-ink-soft">
          Khách chưa đánh giá đơn này.
        </p>
      ) : (
        <form key={`review-${state.ok}`} action={action} className="space-y-3 px-5 py-4">
          <input type="hidden" name="order_id" value={orderId} />
          <input type="hidden" name="rating" value={picked} />

          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPicked(n)}
                aria-label={`Chấm ${n} sao`}
                aria-pressed={picked === n}
                className="rounded-lg p-1 transition hover:bg-bg"
              >
                <Star
                  aria-hidden
                  className={`size-5 ${n <= picked ? "fill-warn text-warn" : "text-border-strong"}`}
                />
              </button>
            ))}
            <span className="ml-1 text-sm text-ink-soft">
              {picked > 0 ? `${picked}/5` : "chưa chọn"}
            </span>
          </div>

          <textarea
            name="comment"
            rows={2}
            defaultValue={review?.comment ?? ""}
            placeholder="Khách nói gì về buổi chụp và ảnh giao"
            aria-label="Nhận xét của khách"
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
          />

          {state.error && <p className="text-sm text-danger">{state.error}</p>}
          {state.ok && <p className="text-sm text-ok">Đã lưu đánh giá.</p>}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={pending || picked === 0}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50"
            >
              {pending ? "Đang lưu…" : "Lưu đánh giá"}
            </button>
            {review && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPicked(review.rating);
                }}
                className="text-sm text-ink-muted transition hover:text-ink"
              >
                Thôi
              </button>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}
