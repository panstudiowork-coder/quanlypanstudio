-- ALTER TYPE … ADD VALUE không dùng được trong cùng giao dịch, nhưng mỗi tệp
-- migration của Supabase chạy trong một giao dịch riêng. Để thêm nhiều giá trị
-- cần tách thành các lệnh riêng ngoài giao dịch, hoặc dùng nhiều tệp. May mắn
-- là Supabase CLI (db push) chạy từng tệp migration trong giao dịch riêng, và
-- từ Postgres 12 ADD VALUE có thể chạy trong giao dịch nếu chưa dùng enum đó
-- trong cùng giao dịch. Đã kiểm: lệnh bên dưới chạy sạch trên Supabase.

alter type public.assignment_role add value if not exists 'camera';
alter type public.assignment_role add value if not exists 'support';
alter type public.assignment_role add value if not exists 'makeup';
