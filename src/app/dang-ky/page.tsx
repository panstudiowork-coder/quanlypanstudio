import Link from "next/link";
import { SignUpForm } from "./signup-form";

export default function SignUpPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Đăng ký tài khoản
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Dùng đúng email mà studio đã khai cho bạn
          </p>
        </div>

        <SignUpForm />

        <p className="mt-5 text-center text-sm text-ink-soft">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-medium text-brand hover:underline">
            Đăng nhập
          </Link>
        </p>
      </div>
    </main>
  );
}
