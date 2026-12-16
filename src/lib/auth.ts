import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CurrentStaff = {
  id: number;
  code: string;
  fullName: string;
  email: string | null;
  isOwner: boolean;
  branchId: number | null;
  branchName: string | null;
  roleName: string | null;
  permissions: string[];
};

/**
 * Hồ sơ nhân viên của người đang đăng nhập, hoặc null.
 *
 * Dùng getClaims() chứ không phải getSession(): getSession() chỉ đọc cookie nên
 * ai cũng giả mạo được, còn getClaims() xác thực chữ ký của token.
 *
 * cache() gom các lần gọi trong cùng một request về một truy vấn duy nhất.
 */
export const getCurrentStaff = cache(async (): Promise<CurrentStaff | null> => {
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) return null;

  const { data, error } = await supabase
    .from("staff")
    .select(
      `id, code, full_name, email, is_owner, branch_id,
       branches ( name ),
       roles ( name, permissions )`,
    )
    .eq("user_id", claimsData.claims.sub)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) return null;

  const branch = Array.isArray(data.branches) ? data.branches[0] : data.branches;
  const role = Array.isArray(data.roles) ? data.roles[0] : data.roles;

  return {
    id: data.id,
    code: data.code,
    fullName: data.full_name,
    email: data.email,
    isOwner: data.is_owner,
    branchId: data.branch_id,
    branchName: branch?.name ?? null,
    roleName: role?.name ?? null,
    permissions: role?.permissions ?? [],
  };
});

/** Đã đăng nhập Auth hay chưa — tách khỏi việc có hồ sơ nhân viên hay không. */
export const isAuthenticated = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims);
});

/**
 * Bắt buộc có hồ sơ nhân viên.
 *
 * Phải tách hai trường hợp, nếu không sẽ lặp chuyển hướng vô hạn: proxy thấy
 * token hợp lệ nên đẩy khỏi /login, còn trang lại đẩy về /login vì chưa có hồ
 * sơ. Người đăng nhập được nhưng chưa được cấp hồ sơ sẽ thấy trang /no-access.
 */
export async function requireStaff(): Promise<CurrentStaff> {
  const staff = await getCurrentStaff();
  if (staff) return staff;
  redirect((await isAuthenticated()) ? "/no-access" : "/login");
}

/**
 * Kiểm tra quyền ở tầng giao diện — chỉ để ẩn/hiện menu và nút.
 * Chốt chặn thật nằm ở RLS trong database; đây không phải hàng rào bảo mật.
 */
export function can(staff: CurrentStaff | null, permission: string): boolean {
  if (!staff) return false;
  if (staff.isOwner) return true;
  return staff.permissions.includes(permission);
}

/** Dùng đầu mỗi Server Action: chặn gọi thẳng qua POST mà không có quyền. */
export async function requirePermission(permission: string): Promise<CurrentStaff> {
  const staff = await requireStaff();
  if (!can(staff, permission)) {
    throw new Error(`Bạn không có quyền thực hiện thao tác này (${permission}).`);
  }
  return staff;
}
