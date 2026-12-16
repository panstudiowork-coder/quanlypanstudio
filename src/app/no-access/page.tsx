import { signOut } from "@/app/login/actions";

/**
 * Đăng nhập được vào Auth nhưng chưa có hồ sơ nhân viên trong hệ thống.
 * Trang này nằm ngoài nhóm (manage) nên không đòi hồ sơ, nhờ đó phá được
 * vòng lặp chuyển hướng giữa proxy và layout.
 */
export default function NoAccessPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-ink">
          Tài khoản chưa được cấp quyền
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Bạn đăng nhập thành công, nhưng chưa có hồ sơ nhân viên nào gắn với
          email này. Hãy nhờ chủ studio tạo hồ sơ cho bạn, sau đó đăng nhập lại.
        </p>
        <form action={signOut} className="mt-5">
          <button
            type="submit"
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-bg hover:text-ink"
          >
            Đăng xuất
          </button>
        </form>
      </div>
    </main>
  );
}
