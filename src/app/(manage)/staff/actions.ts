"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MIN_PASSWORD } from "./constants";

export type StaffFormState = {
  error: string | null;
  ok: boolean;
  /** Lời nhắn khi việc đã xong nhưng không hẳn như người dùng mong đợi. */
  note?: string | null;
};

/**
 * Tạo tài khoản đăng nhập cho một hồ sơ nhân viên đã có sẵn.
 *
 * Bỏ qua bước xác nhận email vì chủ studio tự giao mật khẩu tận tay —
 * nhân viên đăng nhập được ngay, không phải chờ thư.
 */
async function provisionAccount(
  staffId: number,
  email: string,
  password: string,
): Promise<{ error?: string; note?: string }> {
  // createAdminClient ném lỗi khi thiếu khoá bí mật. Không hứng ở đây thì
  // lỗi bay thẳng ra ngoài và làm vỡ cả trang, thay vì hiện một dòng chữ
  // trong form — mà thiếu khoá lại đúng là tình trạng lúc mới dựng xong.
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Thiếu cấu hình khoá bí mật." };
  }

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  // Trigger handle_new_auth_user tự gắn tài khoản mới vào hồ sơ theo email.
  if (!error) return {};

  if (!/already|registered|exists/i.test(error.message)) {
    return { error: `Không tạo được tài khoản: ${error.message}` };
  }

  // Email đã có tài khoản từ trước. KHÔNG đổi mật khẩu của người ta — chỉ
  // nối tài khoản sẵn có vào hồ sơ, vì trigger chỉ chạy lúc tài khoản được
  // tạo nên tự nó không nối được nữa.
  const { data: list, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) {
    return { error: `Email này đã có tài khoản nhưng không tra được: ${listError.message}` };
  }

  const found = list.users.find((u) => (u.email ?? "").toLowerCase() === email);
  if (!found) {
    return {
      error:
        "Email này đã có tài khoản nhưng không tìm thấy trong danh sách. " +
        "Kiểm tra lại ở Supabase → Authentication → Users.",
    };
  }

  const { error: linkError } = await admin
    .from("staff")
    .update({ user_id: found.id })
    .eq("id", staffId);

  if (linkError) {
    return {
      error:
        linkError.code === "23505"
          ? "Tài khoản của email này đã gắn với một hồ sơ nhân viên khác rồi."
          : `Không gắn được tài khoản: ${linkError.message}`,
    };
  }

  return {
    note:
      "Email này đã có tài khoản từ trước nên mật khẩu cũ được giữ nguyên, " +
      "mật khẩu bạn vừa nhập không được dùng. Hồ sơ đã gắn vào tài khoản đó.",
  };
}

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function refresh() {
  revalidatePath("/staff");
  // Form tạo đơn và ví đều đọc danh sách nhân viên.
  revalidatePath("/orders/new");
  revalidatePath("/wallet");
}

export async function saveStaff(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const id = toNumber(formData.get("id"));
  const staff = await requirePermission(id ? "staff.edit" : "staff.create");
  const supabase = await createClient();

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName) return { error: "Họ tên không được để trống.", ok: false };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!id && !email) {
    return {
      error: "Cần email để nhân viên đăng ký tài khoản và được nhận diện.",
      ok: false,
    };
  }
  if (email && !email.includes("@")) {
    return { error: "Email không hợp lệ.", ok: false };
  }

  // Mật khẩu chỉ có ý nghĩa lúc thêm người mới. Để trống thì hồ sơ vẫn
  // được tạo và nhân viên tự đăng ký như cũ.
  const password = id ? "" : String(formData.get("password") ?? "");
  if (password && password.length < MIN_PASSWORD) {
    return {
      error: `Mật khẩu phải từ ${MIN_PASSWORD} ký tự trở lên.`,
      ok: false,
    };
  }

  const baseSalary = toNumber(formData.get("base_salary")) ?? 0;
  if (baseSalary < 0) return { error: "Lương cứng không được âm.", ok: false };

  const payload = {
    full_name: fullName,
    email: email || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    branch_id: toNumber(formData.get("branch_id")) ?? staff.branchId,
    department_id: toNumber(formData.get("department_id")),
    role_id: toNumber(formData.get("role_id")),
    level_id: toNumber(formData.get("level_id")),
    base_salary: baseSalary,
    hired_on: String(formData.get("hired_on") ?? "").trim() || null,
  };

  if (id) {
    const { error } = await supabase.from("staff").update(payload).eq("id", id);
    if (error) return { error: `Không lưu được: ${error.message}`, ok: false };
  } else {
    // Mã nhân viên do trigger staff_assign_code sinh.
    const { data: created, error } = await supabase
      .from("staff")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      const message = error.message.includes("staff_email")
        ? `Email ${email} đã có hồ sơ nhân viên.`
        : `Không thêm được: ${error.message}`;
      return { error: message, ok: false };
    }

    // Hồ sơ phải có trước, tài khoản tạo sau: trigger nối hai bên lại theo
    // email đúng vào lúc tài khoản ra đời. Làm ngược thứ tự là không nối được.
    if (password) {
      const { error: authError, note } = await provisionAccount(
        (created as { id: number }).id,
        email,
        password,
      );
      refresh();
      if (authError) {
        return {
          error: `Đã lưu hồ sơ nhân viên, nhưng ${authError}`,
          ok: false,
        };
      }
      return { error: null, ok: true, note: note ?? null };
    }
  }

  refresh();
  return { error: null, ok: true };
}

export async function toggleStaffActive(formData: FormData): Promise<void> {
  const me = await requirePermission("staff.edit");
  const supabase = await createClient();

  const id = toNumber(formData.get("id"));
  const active = String(formData.get("active")) === "true";
  if (!id || id === me.id) return; // không tự khoá chính mình

  // Nghỉ việc thì ẩn đi chứ không xoá: đơn hàng, phân công và giao dịch ví cũ
  // đều trỏ tới hồ sơ này.
  await supabase.from("staff").update({ is_active: active }).eq("id", id);
  refresh();
}

/** Tạo tài khoản cho một hồ sơ đã có sẵn và đang ở trạng thái chờ đăng ký. */
export async function createStaffAccount(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  await requirePermission("staff.create");
  const supabase = await createClient();

  const id = toNumber(formData.get("staff_id"));
  if (!id) return { error: "Thiếu hồ sơ nhân viên.", ok: false };

  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) {
    return { error: `Mật khẩu phải từ ${MIN_PASSWORD} ký tự trở lên.`, ok: false };
  }

  const { data: row, error } = await supabase
    .from("staff")
    .select("email, user_id")
    .eq("id", id)
    .single();

  if (error || !row) return { error: "Không đọc được hồ sơ nhân viên.", ok: false };

  const target = row as { email: string | null; user_id: string | null };
  if (target.user_id) {
    return { error: "Hồ sơ này đã có tài khoản rồi.", ok: false };
  }
  if (!target.email) {
    return { error: "Hồ sơ chưa có email nên chưa tạo tài khoản được.", ok: false };
  }

  const { error: authError, note } = await provisionAccount(
    id,
    target.email.toLowerCase(),
    password,
  );

  refresh();
  if (authError) return { error: authError, ok: false };
  return { error: null, ok: true, note: note ?? null };
}

/**
 * Đặt lại mật khẩu cho một nhân viên đã có tài khoản.
 *
 * Đặt lại mật khẩu là chiếm quyền vào tài khoản người khác, nên có hai rào:
 * phải có quyền staff.create (đúng quyền dùng để tạo tài khoản), và không ai
 * đụng được vào mật khẩu chủ studio ngoài chính người đó. Thiếu rào thứ hai
 * thì một Quản lý chỉ cần đặt lại mật khẩu chủ studio là chiếm được toàn quyền.
 */
export async function resetStaffPassword(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const me = await requirePermission("staff.create");
  const supabase = await createClient();

  const id = toNumber(formData.get("staff_id"));
  if (!id) return { error: "Thiếu hồ sơ nhân viên.", ok: false };

  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) {
    return { error: `Mật khẩu phải từ ${MIN_PASSWORD} ký tự trở lên.`, ok: false };
  }

  const { data, error } = await supabase
    .from("staff")
    .select("full_name, user_id, is_owner")
    .eq("id", id)
    .single();

  if (error || !data) return { error: "Không đọc được hồ sơ nhân viên.", ok: false };

  const target = data as {
    full_name: string;
    user_id: string | null;
    is_owner: boolean;
  };

  if (!target.user_id) {
    return { error: "Hồ sơ này chưa có tài khoản để đặt lại.", ok: false };
  }

  if (target.is_owner && id !== me.id) {
    return {
      error:
        "Không đặt lại được mật khẩu của chủ studio từ đây. Chủ studio tự đổi " +
        "trong mục này, hoặc đặt lại ở bảng điều khiển Supabase.",
      ok: false,
    };
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Thiếu cấu hình khoá bí mật.",
      ok: false,
    };
  }

  const { error: authError } = await admin.auth.admin.updateUserById(
    target.user_id,
    { password },
  );

  if (authError) {
    return { error: `Không đặt lại được: ${authError.message}`, ok: false };
  }

  refresh();
  return {
    error: null,
    ok: true,
    note: `Đã đặt mật khẩu mới cho ${target.full_name}. Nhắn lại cho họ và bảo đổi sau lần đăng nhập đầu.`,
  };
}
