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

/**
 * Giá trị của <input type="datetime-local"> là "2026-12-20T16:00", không kèm
 * múi giờ. Nếu đưa thẳng cho `new Date()` thì Node hiểu theo múi giờ của máy
 * đang chạy — mà máy chủ Netlify chạy UTC, nên "4h chiều" người dùng gõ sẽ
 * thành 16:00 UTC, tức 23:00 giờ Việt Nam. Người dùng gõ giờ Việt Nam, nên
 * phải ghim +07:00 vào trước khi đổi sang ISO.
 *
 * Việt Nam không đổi giờ theo mùa nên hằng số +07:00 là đủ và luôn đúng.
 */
export function localInputToIso(value: string): string | null {
  const s = value.trim();
  if (s === "") return null;
  // Chấp nhận cả dạng có giây mà một vài trình duyệt gửi lên.
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?$/.exec(s);
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}${m[3] ?? ":00"}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Chiều ngược lại: đổ một timestamptz vào ô datetime-local để sửa.
 * Phải ra đúng "YYYY-MM-DDTHH:mm" theo giờ Việt Nam, nếu không ô sẽ trống.
 */
export function isoToLocalInput(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // hourCycle h23 vẫn có thể trả "24" cho nửa đêm ở một số runtime.
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}
