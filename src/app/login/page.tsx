import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const nextParam = params?.next;
  const next = typeof nextParam === "string" ? nextParam : "/";

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Quản lý Studio
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Đăng nhập để vào hệ thống
          </p>
        </div>

        <div className="rounded-card border border-border bg-surface p-6 shadow-sm">
          <LoginForm next={next} />
        </div>

        <p className="mt-6 text-center text-xs text-ink-muted">
          Chưa có tài khoản? Liên hệ chủ studio để được cấp.
        </p>
      </div>
    </main>
  );
}
