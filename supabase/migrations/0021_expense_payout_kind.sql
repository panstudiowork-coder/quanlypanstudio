-- Thêm loại giao dịch cho khoản chi.
--
-- Tách riêng một migration vì Postgres không cho dùng giá trị enum mới ngay
-- trong giao dịch vừa thêm nó, mà 0022 có dùng giá trị này trong một CHECK.
alter type public.wallet_tx_kind add value if not exists 'expense_payout';
