import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { StaffManager, type StaffRow } from "./staff-manager";

function one<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function StaffPage() {
  const me = await requireStaff();

  // RLS vẫn chặn ở tầng dưới, nhưng nếu để chạy tiếp thì người không có
  // quyền sẽ thấy một bảng chỉ có đúng dòng của mình mà không hiểu vì sao.
  if (!can(me, "staff.view")) {
    return (
      <>
        <PageHeader title="Nhân viên" description="Hồ sơ, nhóm quyền và cấp bậc" />
        <EmptyState
          title="Bạn không có quyền xem danh sách nhân viên"
          description="Hỏi chủ studio nếu bạn cần quyền này."
        />
      </>
    );
  }

  const supabase = await createClient();

  const [{ data: rows }, { data: roles }, { data: branches }, { data: departments }, { data: levels }] =
    await Promise.all([
      supabase
        .from("staff")
        .select(
          `id, code, full_name, email, phone, user_id, base_salary, hired_on,
           is_owner, is_active, branch_id, department_id, role_id, level_id,
           roles ( name ), branches ( name ), staff_levels ( name )`,
        )
        .order("is_active", { ascending: false })
        .order("code"),
      supabase.from("roles").select("id, name").order("name"),
      supabase.from("branches").select("id, name").eq("is_active", true).order("name"),
      supabase.from("departments").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("staff_levels").select("id, name").eq("is_active", true).order("sort_order"),
    ]);

  const staffList: StaffRow[] = (rows ?? []).map((s) => ({
    id: s.id,
    code: s.code,
    full_name: s.full_name,
    email: s.email,
    phone: s.phone,
    branch_id: s.branch_id,
    department_id: s.department_id,
    role_id: s.role_id,
    level_id: s.level_id,
    base_salary: s.base_salary,
    hired_on: s.hired_on,
    is_owner: s.is_owner,
    is_active: s.is_active,
    // Chưa có user_id nghĩa là người này chưa tự đăng ký tài khoản.
    hasAccount: Boolean(s.user_id),
    roleName: one(s.roles)?.name ?? null,
    branchName: one(s.branches)?.name ?? null,
    levelName: one(s.staff_levels)?.name ?? null,
  }));

  const waiting = staffList.filter((s) => !s.hasAccount && s.is_active);

  return (
    <>
      <PageHeader
        title="Nhân viên"
        description="Hồ sơ, nhóm quyền và cấp bậc"
      />

      {waiting.length > 0 && (
        <Card className="mb-5">
          <div className="px-5 py-4">
            <p className="text-sm font-medium text-ink">
              {waiting.length} người chưa có tài khoản
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              Bấm{" "}
              <span className="font-medium text-ink">Tạo tài khoản</span> ở cột
              Tài khoản để đặt mật khẩu cho họ, rồi nhắn mật khẩu đó cho người
              ta. Hoặc để họ tự vào{" "}
              <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-xs text-ink">
                /dang-ky
              </span>{" "}
              đăng ký bằng đúng email đã khai ở đây.
            </p>
          </div>
        </Card>
      )}

      <StaffManager
        staffList={staffList}
        roles={roles ?? []}
        branches={branches ?? []}
        departments={departments ?? []}
        levels={levels ?? []}
        myId={me.id}
        canCreate={can(me, "staff.create")}
        canEdit={can(me, "staff.edit")}
      />
    </>
  );
}
