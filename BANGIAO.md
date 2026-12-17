# Bàn giao: App quản lý Pan Studio

Tài liệu cho người (hoặc AI) tiếp nhận dự án. Viết ngày 2026-12-17.

Đọc kỹ phần **Những cái bẫy** trước khi viết dòng mã đầu tiên. Phần lớn
chúng không có trong tài liệu chính thức và đã làm hỏng việc ít nhất một lần.

---

## 1. Dự án là gì

App quản lý nội bộ cho một studio chụp ảnh cưới: đơn hàng, khách hàng, lịch
chụp, nhân viên, trang phục, ví/thanh toán, chi phí, chấm công, bảng lương.

**Không phải SaaS.** Một studio dùng, dữ liệu một chỗ. Tham chiếu tính năng
là StudioBase.vn (chủ studio là khách hàng trả tiền của họ) — chỉ tham chiếu
**tính năng và luồng nghiệp vụ**, tuyệt đối không sao chép mã nguồn, logo,
thương hiệu hay nội dung của họ.

Giao diện và toàn bộ nội dung bằng **tiếng Việt**. Tiền tính bằng VNĐ, lưu
dạng `bigint`, không dùng số thực.

## 2. Công nghệ

| Thành phần | Phiên bản |
|---|---|
| Next.js | 16.5.2 (App Router, Turbopack) |
| React | 19.3.1 |
| Tailwind CSS | 4.3.3 |
| TypeScript | 5 |
| @supabase/ssr | 0.12.7 |
| @supabase/supabase-js | 2.120.1 |
| server-only | 0.0.1 |

Cơ sở dữ liệu: **Supabase** (Postgres), project ref `mvovsqjpmfjymhfobswo`.
31 tệp migration trong `supabase/migrations/`, đã áp hết lên project thật.

## 3. Chạy và triển khai

- Mã nguồn: `https://github.com/panstudiowork-coder/quanlypanstudio`
- Web thật: `https://quanlypanstudio.netlify.app`
- **Đẩy commit lên nhánh `main` là Netlify tự dựng lại.** Muốn dựng lại mà
  không đổi mã thì đẩy một commit rỗng (`git commit --allow-empty`).
- Node 22, ghim trong `netlify.toml`.

Biến môi trường (Netlify → Site configuration → Environment variables, và
`.env.local` khi chạy ở máy):

| Biến | Dùng để | Lưu ý |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | địa chỉ Supabase | công khai |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | khoá công khai | công khai |
| `SUPABASE_SECRET_KEY` | tạo/đặt lại mật khẩu hộ nhân viên | **BÍ MẬT** |

`SUPABASE_SECRET_KEY` **tuyệt đối không được mang tiền tố `NEXT_PUBLIC_`**:
mọi biến `NEXT_PUBLIC_` đều bị Next.js nhúng thẳng vào mã gửi xuống trình
duyệt. Khoá này bỏ qua toàn bộ phân quyền RLS — lộ ra là mất sạch dữ liệu.

Biến `NEXT_PUBLIC_*` được nhúng **lúc dựng**, nên đổi chúng thì phải dựng lại
mới ăn. `SUPABASE_SECRET_KEY` cũng cần dựng lại vì Netlify chốt biến môi
trường vào lúc triển khai.

## 4. Những cái bẫy — đọc phần này trước

### Next.js 16 khác bản cũ

- **`middleware.ts` đã đổi tên thành `proxy.ts`**, xuất ra hàm tên `proxy`.
- **`next lint` bị bỏ.** Dùng `npx eslint src --max-warnings 0`.
- Kiểu dữ liệu của route (`PageProps<"/payroll">`) có `params` và
  `searchParams` là **Promise**, phải `await`.
- **Kiểu route chỉ được sinh lại khi chạy `next build`.** Thêm một trang mới
  xong chạy `tsc` ngay sẽ báo lỗi `Type '"/trang-moi"' does not satisfy the
  constraint 'AppRoutes'`. Chạy `next build` một lần là hết.
- `cacheComponents` và `partialPrefetching` **cố ý tắt** trong
  `next.config.ts`. Đừng bật lại nếu chưa hiểu hậu quả.
- Trong thư mục dự án có tệp `AGENTS.md` do chính `next dev` ghi ra và tự ghi
  lại mỗi lần chạy. Xoá nó khỏi diff chỉ khiến nó hiện ra lại.

### Tệp `"use server"` chỉ được xuất ra hàm async

Xuất một hằng số hay một object từ tệp có `"use server"` là **hỏng lúc
build**, mà `tsc` **không bắt được** — chỉ `next build` mới báo. Lỗi này đã
mắc hai lần trong dự án.

Xuất một `type` thì không sao. Hằng số dùng chung phải để ở tệp riêng, xem
`src/app/(manage)/staff/constants.ts`.

**Hệ quả: `npx tsc --noEmit` chưa đủ. Phải chạy `npx next build` trước khi
tin là xong.**

### Trigger trong Postgres chạy dưới quyền người gọi

Đây là cái bẫy đã sập **bốn lần** trong dự án.

Biểu thức trong policy RLS chạy với quyền của **chủ bảng**, nhưng hàm trigger
thường chạy với quyền của **người đang gọi**. Nên bất cứ trigger nào gọi tới
`private.*` đều **bắt buộc** phải là `SECURITY DEFINER` với
`search_path = ""`, nếu không sẽ lỗi `permission denied for schema private`.

Các hàm `SECURITY DEFINER` phải tự kiểm tra `auth.uid()` bên trong thân hàm,
vì Postgres mặc định cấp `EXECUTE` cho `PUBLIC`.

### Những cái bẫy khác của Postgres

- **`GRANT` không bao giờ thu hẹp quyền.** Muốn giảm thì phải `REVOKE` rồi
  kiểm lại cột `relacl`.
- **Ràng buộc `CHECK` luôn qua khi giá trị là NULL.** Một biểu thức
  `CASE … END` không khớp nhánh nào trả về NULL và lọt qua im lặng.
- **`ALTER TYPE … ADD VALUE` không dùng được trong cùng giao dịch vừa thêm
  nó.** Phải tách sang tệp migration riêng.
- **Trong trigger DELETE viết bằng plpgsql, `NEW` chưa được gán.** Đụng vào
  `new.cot_nao_do` hay `coalesce(new, old)` sẽ lỗi "record new is not assigned
  yet". Phải rẽ nhánh theo `TG_OP`.
- **View bỏ qua RLS theo mặc định.** Phải `WITH (security_invoker = true)`.
- **UPDATE cần cả policy SELECT.** Thiếu nó thì update trả về 0 dòng, không
  báo lỗi gì.
- **Policy UPDATE cần cả `USING` lẫn `WITH CHECK`.** Thiếu `WITH CHECK` thì
  người dùng đổi được `user_id` của dòng sang người khác.
- **PostgREST không giải được embed khoá ngoại tự trỏ vào chính bảng đó theo
  tên ràng buộc** (lỗi PGRST200).
- Dùng `btree_gist` + ràng buộc `EXCLUDE` để chặn trùng lịch, an toàn kể cả
  khi hai người đặt cùng lúc. Xem `wardrobe_rentals_no_overlap`.

### Supabase CLI

- `db push`, `db advisors`, `db query` đều cần cờ **`--remote`**, nếu không
  nó tìm stack chạy ở máy.
- `db query` cần `--read-only` để đọc, `--yes` để ghi.
- **Chuỗi SQL nhiều dòng bắt đầu bằng ký tự xuống dòng sẽ làm CLI lỗi.** Viết
  SQL trên một dòng.

### Múi giờ

Toàn app dùng `Asia/Ho_Chi_Minh`, khai trong `src/lib/format.ts`. Mọi hàm
định dạng ngày giờ đều ghim `timeZone`. Đã từng có lỗi lệch ngày vì quên, phát
hiện bằng cách chạy lại với `TZ=UTC`.

### React

- Gọi `setState` của cha trong lúc con đang render là sai, React sẽ cảnh báo.
- `form.reset()` làm DOM lệch khỏi state của React. Muốn xoá form thì đổi
  `key=` để nó dựng lại.

## 5. Kiến trúc

### Xác thực

`@supabase/ssr` với cookie. Ba tệp trong `src/lib/supabase/`:

- `client.ts` — chạy ở trình duyệt, dùng khoá công khai
- `server.ts` — chạy ở máy chủ, đọc cookie
- `proxy.ts` — làm mới phiên; `PUBLIC_PATHS = ["/login", "/dang-ky", "/auth"]`
- `admin.ts` — **dùng khoá bí mật**, mở đầu bằng `import "server-only"`.
  Đừng gỡ dòng đó: nó làm build hỏng ngay nếu tệp bị import vào mã chạy ở
  trình duyệt, thay vì âm thầm phát tán khoá.

Người đăng nhập được nối với hồ sơ nhân viên qua `staff.user_id`. Trigger
`handle_new_auth_user()` nối hai bên **theo email, đúng vào lúc tài khoản ra
đời**. Hệ quả quan trọng: **phải tạo hồ sơ nhân viên trước, tài khoản sau.**
Làm ngược thì không có gì để nối và sau đó không tự nối lại được.

Đăng nhập mà chưa có hồ sơ nhân viên thì vào `/no-access`.

### Phân quyền

`src/lib/auth.ts`: `getCurrentStaff()`, `requireStaff()`, `can(staff, perm)`,
`requirePermission(perm)`.

Quyền là mảng `text[]` trên bảng `roles`, tổng cộng **52 quyền**, danh mục
hiển thị ở `src/app/(manage)/settings/config.ts`. Danh mục này phải khớp với
cơ sở dữ liệu — đã kiểm 52/52.

**Chủ studio (`staff.is_owner`) có toàn quyền, không phụ thuộc vai trò.**

> **Quyết định ngày 2026-12-16:** đã gỡ `staff.create` và `staff.edit` khỏi
> nhóm **Quản lý** (46 → 44 quyền). Hiện **không nhóm nào còn quyền `staff.*`
> nào** — chỉ chủ studio đụng được vào hồ sơ nhân viên và mật khẩu.
>
> Lý do: nhóm Quản lý có hai quyền đó nhưng **không** có `staff.view`, nên họ
> không thấy trang Nhân viên mà vẫn gọi thẳng được server action nếu biết
> cách. Giấu nút không phải là bảo vệ.
>
> **`0002_seed.sql` vẫn ghi nhóm Quản lý có hai quyền này — tệp seed đã lỗi
> thời, cơ sở dữ liệu thật mới đúng.** Dựng môi trường mới thì nhớ gỡ lại.

### Bảo mật trong mã

Hàm `resetStaffPassword` từ chối khi hồ sơ đích là chủ studio và người thao
tác không phải chính người đó. Thiếu rào này thì ai có `staff.create` chỉ cần
đặt lại mật khẩu chủ studio là chiếm toàn quyền.

> **Rào này chưa bao giờ được chạy thử**, mới chỉ đọc mã. Nếu sau này có nhóm
> nào được cấp lại `staff.create`, phải thử thật trước khi tin.

Mọi kiểm tra đều ở **phía máy chủ** và đọc `is_owner` từ cơ sở dữ liệu, không
tin bất cứ thứ gì trình duyệt gửi lên. Giấu nút chỉ là cho gọn mắt.

### Giao diện

- Token màu khai trong `src/app/globals.css`: `bg, surface, border,
  border-strong, ink, ink-soft, ink-muted, brand, brand-hover, brand-soft, ok,
  ok-soft, warn, warn-soft, danger, danger-soft`, và `--radius-card`.
  **Không có `ink-faint` hay `brand-dark`** — đừng gõ theo thói quen.
- Component dùng chung ở `src/components/ui.tsx`: `PageHeader`, `Card`,
  `StatTile`, `EmptyState`, `StatusPill`. `StatusPill` **không nhận**
  `className`.
- Icon của `lucide-react` **không truyền qua được ranh giới server/client**.
- Không bao giờ hiện tên enum thô ra giao diện (`order_collection`,
  `expense_payout`…). Phải ánh xạ sang tiếng Việt. Lỗi này đã mắc hai lần.

## 6. Đã làm xong

16 trang trong `src/app/(manage)/`:

Trang chủ · Đơn hàng (tạo, thanh toán, đổi trạng thái, khoá đơn, album, đánh
giá) · Khách hàng · Lịch làm việc · Sản phẩm & Dịch vụ · Giao ảnh · Trang phục
(thuê, trả, chặn trùng lịch) · Công việc · Nhân viên (tạo tài khoản, đặt lại
mật khẩu) · Chấm công · Bảng lương (tính tự động, chốt kỳ) · Ví · Chi phí ·
Thông báo · Tài liệu · Cài đặt.

Vài quy tắc nghiệp vụ đáng nhớ:

- **Hệ số hoa hồng được chụp lại (snapshot)** vào lúc phân công đơn. Đổi cấp
  bậc nhân viên chỉ ảnh hưởng các đơn mở sau đó.
- Đơn đã khoá thì chỉ chủ studio sửa được.
- Chuyển ví vượt số dư và chi quỹ vượt số dư đều **bị chặn hẳn** ở cơ sở dữ
  liệu, không phải chỉ cảnh báo.
- Không ai tự duyệt giao dịch ví của chính mình.
- Bảng lương: công tính theo mốc 26 ngày, hoa hồng cộng từ các đơn đã giao
  trong tháng. Chốt kỳ xong thì khoá, và `approved_by` do trigger ghi ở máy
  chủ chứ không nhận từ client.

## 7. Chưa làm

- **Giai đoạn 3** (chủ studio hoãn): chiến dịch quảng cáo / ROAS, báo cáo
  tổng hợp, sổ VAT.
- **Hộp thư Zalo và Facebook: không làm được.** Cần được hai bên đó duyệt tư
  cách doanh nghiệp, nằm ngoài tầm tay.
- Ảnh album chỉ lưu **đường dẫn**, không lưu tệp. Đây là quyết định có chủ ý,
  không phải thiếu sót.

## 8. Việc còn tồn của chủ studio

1. Nhắn mật khẩu cho hai nhân viên mới (`NV003`, `NV004`) và bảo họ đổi lại.
2. **Đổi mật khẩu đăng nhập app của chính mình** bằng nút *Đổi mật khẩu của
   tôi* ở trang Nhân viên. Mật khẩu hiện tại đang dùng chung với mật khẩu cơ
   sở dữ liệu Supabase và đã lộ trong lịch sử trò chuyện.
3. **Đổi mật khẩu cơ sở dữ liệu** trong Supabase → Project Settings → Database.
4. Bật `auth_leaked_password_protection` trong Supabase (đang tắt).
5. Xác nhận **Site URL** và **Redirect URLs** của Supabase trỏ về
   `https://quanlypanstudio.netlify.app`. Nếu còn để `localhost:3000` thì mọi
   đường dẫn xác nhận email gửi cho nhân viên sẽ hỏng. (Hiện chưa dùng tới vì
   chủ studio tạo tài khoản hộ với email xác nhận sẵn, nhưng trang `/dang-ky`
   vẫn còn đó.)

## 9. Quy tắc giữ bí mật — giữ nguyên, đừng nới

- **Không bao giờ in khoá bí mật Supabase ra màn hình, log, hay khung chat.**
  Lấy nó bằng dòng lệnh và ghi thẳng vào tệp, hoặc để chủ studio tự dán.
- Mật khẩu thử để trong `.env.test-accounts.local`, đã bị `.gitignore` chặn
  bởi mẫu `.env*`. **Không viết mật khẩu vào khung chat.**
- Đặt tên tệp chứa bí mật bắt đầu bằng `.env` để `.gitignore` bắt được. Tệp
  tên kiểu `netlify-import.env` **không** bị chặn.
- Trước mỗi lần đẩy mã, quét diff tìm `sb_secret`, `sb_publishable`, và các
  chuỗi mật khẩu.
- Chỉ gõ mật khẩu vào `localhost`, **không gõ vào `quanlypanstudio.netlify.app`**
  — đó là địa chỉ chạy thật, mở cho cả internet.

## 10. Lệnh hay dùng

```
npx tsc --noEmit
npx eslint src --max-warnings 0
npx next build
npx supabase db push --remote
npx supabase db advisors --remote --level warn
npx supabase db query --remote --read-only "<sql mot dong>"
```

Lưu ý: `tsc` sạch **không có nghĩa là build sạch**. Luôn chạy `next build`.
