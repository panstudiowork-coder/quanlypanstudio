"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignUpState = { error: string | null; done: boolean; needsConfirm: boolean };

export async function signUp(
  _prev: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!email || !password) {
    return { error: "Nhập đủ email và mật khẩu.", done: false, needsConfirm: false };
  }
  if (password.length < 8) {
    return { error: "Mật khẩu phải từ 8 ký tự trở lên.", done: false, needsConfirm: false };
  }
  if (password !== confirm) {
    return { error: "Hai lần nhập mật khẩu không khớp.", done: false, needsConfirm: false };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message, done: false, needsConfirm: false };
  }

  // Có session ngay nghĩa là dự án không bắt xác nhận email, vào thẳng được.
  // redirect ném lỗi để dừng render nên phải gọi ngoài try/catch.
  if (data.session) redirect("/");

  return { error: null, done: true, needsConfirm: true };
}
