import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next 16 đổi tên middleware thành proxy. File phải nằm cùng cấp với thư mục
// app (ở đây là src/), Next không nhận ở chỗ khác và cũng không báo lỗi.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
