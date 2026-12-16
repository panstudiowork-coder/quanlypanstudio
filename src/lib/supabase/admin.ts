// =====================================================================
// Kết nối Supabase bằng KHOÁ BÍ MẬT (service_role).
//
// Khoá này bỏ qua toàn bộ phân quyền RLS: cầm nó là đọc ghi được mọi
// bảng của mọi người. Chỉ dùng cho đúng một việc mà khoá công khai không
// làm được — tạo tài khoản đăng nhập hộ nhân viên.
//
// Dòng `import "server-only"` bên dưới không phải cho đẹp: nếu có ai lỡ
// import tệp này vào một component chạy ở trình duyệt, bản dựng sẽ HỎNG
// ngay lúc build thay vì âm thầm nhét khoá bí mật vào mã gửi cho người
// dùng. Đừng bao giờ gỡ nó ra.
//
// Biến môi trường cũng tuyệt đối không được mang tiền tố NEXT_PUBLIC_,
// vì mọi biến NEXT_PUBLIC_ đều bị Next.js nhúng thẳng vào mã trình duyệt.
// =====================================================================
import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    throw new Error(
      "Thiếu SUPABASE_SECRET_KEY nên chưa tạo tài khoản hộ nhân viên được. " +
        "Khai biến này trong Netlify (Site configuration → Environment " +
        "variables) rồi dựng lại, hoặc thêm vào .env.local nếu chạy trên máy.",
    );
  }

  return createClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
