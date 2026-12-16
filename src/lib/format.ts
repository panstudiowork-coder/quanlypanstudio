/**
 * Mọi thứ liên quan tới ngày giờ phải neo vào múi giờ Việt Nam.
 *
 * Intl không đặt timeZone thì nó lấy múi giờ của máy đang chạy. Trên máy ở
 * Việt Nam thì trông vẫn đúng, nhưng server dựng trang thường chạy UTC, và
 * khi đó một buổi chụp lúc 0h30 ngày 15 sẽ hiện thành ngày 14.
 */
export const TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Tiền trong CSDL lưu bằng bigint, đơn vị đồng. */
export function formatMoney(amount: number | null | undefined): string {
  if (amount == null) return "—";
  return new Intl.NumberFormat("vi-VN").format(amount) + "đ";
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

/** Chỉ giờ và phút, cho các dòng đã biết rõ ngày. */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/**
 * YYYY-MM-DD theo giờ Việt Nam, dùng làm khoá gom nhóm theo ngày.
 * en-CA vì locale này cho ra sẵn đúng dạng năm-tháng-ngày.
 */
export function dateKey(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
