-- Các mốc giờ và thông tin dịch vụ ngày cưới.
-- Dùng timestamptz để khớp với các cột ngày hiện có (shoot_at, deliver_at…).
alter table public.orders
  add column if not exists makeup_at      timestamptz,
  add column if not exists ceremony_at    timestamptz,
  add column if not exists wedding_outfit text,
  add column if not exists wedding_note   text;
