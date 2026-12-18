-- Import dữ liệu tài chính T8-T11/2026
-- Chạy sau khi migration 0035 đã push

-- Tạo 4 kỳ
INSERT INTO fin_periods (month, year, status) VALUES
  (8, 2026, 'locked'),
  (9, 2026, 'locked'),
  (10, 2026, 'locked'),
  (11, 2026, 'locked');

-- ===================== T8/2026 =====================
-- Chi phí
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount, staff_name, staff_role)
SELECT p.id, e.grp, e.seq, e.description, e.amount, e.staff_name, e.staff_role
FROM fin_periods p,
(VALUES
  ('salary_staff', 1, 'Lương NV cửa hàng', 41324657, NULL, NULL),
  ('salary_freelancer', 1, 'Lương NV thuê ngoài', 2850000, NULL, NULL),
  ('fixed', 1, 'Chi phí cố định', 14886500, NULL, NULL),
  ('variable', 1, 'Chi phí khác', 9801500, NULL, NULL),
  ('investment', 1, 'Chi phí mua sắm, đầu tư', 39074000, NULL, NULL),
  ('repair', 1, 'Chi phí sửa chữa', 960000, NULL, NULL)
) AS e(grp, seq, description, amount, staff_name, staff_role)
WHERE p.month = 8 AND p.year = 2026;

-- Doanh thu tổng (đưa vào kênh transfer_no_invoice tạm, kế toán sẽ phân bổ lại)
INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice', 111050000
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;

-- Quỹ tiền T8: tồn cuối 139,641,530
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash', 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868', 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979', 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;

-- ===================== T9/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount, staff_name, staff_role)
SELECT p.id, e.grp, e.seq, e.description, e.amount, e.staff_name, e.staff_role
FROM fin_periods p,
(VALUES
  ('salary_freelancer', 1, 'Lương NV thuê ngoài', 3350000, NULL, NULL),
  ('fixed', 1, 'Chi phí cố định', 14886500, NULL, NULL),
  ('variable', 1, 'Chi phí khác', 9926000, NULL, NULL),
  ('investment', 1, 'Chi phí mua sắm, đầu tư', 41951350, NULL, NULL),
  ('repair', 1, 'Chi phí sửa chữa', 7259694, NULL, NULL)
) AS e(grp, seq, description, amount, staff_name, staff_role)
WHERE p.month = 9 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice', 238410000
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash', 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868', 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979', 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;

-- ===================== T10/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount, staff_name, staff_role)
SELECT p.id, e.grp, e.seq, e.description, e.amount, e.staff_name, e.staff_role
FROM fin_periods p,
(VALUES
  ('salary_staff', 1, 'Lương NV cửa hàng', 97153802, NULL, NULL),
  ('salary_freelancer', 1, 'Lương NV thuê ngoài', 18814000, NULL, NULL),
  ('fixed', 1, 'Chi phí cố định', 13189500, NULL, NULL),
  ('variable', 1, 'Chi phí khác', 32002444, NULL, NULL),
  ('investment', 1, 'Chi phí mua sắm, đầu tư', 71294000, NULL, NULL)
) AS e(grp, seq, description, amount, staff_name, staff_role)
WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice', 250654801
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

-- Công nợ KH T10
INSERT INTO fin_receivables (period_id, seq, customer_name, total_debt, total_paid)
SELECT p.id, 1, 'Tổng công nợ khách hàng T10', 253420000, 0
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

-- Công nợ NCC T10
INSERT INTO fin_payables (period_id, category, supplier_name, amount)
SELECT p.id, 'repair', 'Tổng NCC T10', 30656444
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash', 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868', 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979', 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

-- ===================== T11/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount, staff_name, staff_role)
SELECT p.id, e.grp, e.seq, e.description, e.amount, e.staff_name, e.staff_role
FROM fin_periods p,
(VALUES
  ('salary_staff', 1, 'Lương NV cửa hàng', 80617334, NULL, NULL),
  ('salary_freelancer', 1, 'Lương NV thuê ngoài', 18750000, NULL, NULL),
  ('fixed', 1, 'Chi phí cố định', 12986500, NULL, NULL),
  ('variable', 1, 'Chi phí khác', 51691000, NULL, NULL),
  ('investment', 1, 'Chi phí mua sắm, đầu tư', 34946000, NULL, NULL)
) AS e(grp, seq, description, amount, staff_name, staff_role)
WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice', 264922776
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

-- Công nợ KH T11
INSERT INTO fin_receivables (period_id, seq, customer_name, total_debt, total_paid)
SELECT p.id, 1, 'Tổng công nợ khách hàng T11', 288485000, 0
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

-- Công nợ NCC T11
INSERT INTO fin_payables (period_id, category, supplier_name, amount)
SELECT p.id, 'repair', 'Tổng NCC T11', 31195000
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash', 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868', 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979', 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
