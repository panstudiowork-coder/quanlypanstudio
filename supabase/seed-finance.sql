-- Import dữ liệu tài chính T8-T11/2026
-- Chạy sau khi migration 0035 đã push

-- Tạo 4 kỳ
INSERT INTO fin_periods (month, year, status) VALUES
  (8, 2026, 'locked'),
  (9, 2026, 'locked'),
  (10, 2026, 'locked'),
  (11, 2026, 'locked');

-- ===================== T8/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_staff'::fin_expense_group, 1, 'Lương NV cửa hàng', 41324657
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_freelancer'::fin_expense_group, 1, 'Lương NV thuê ngoài', 2850000
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'fixed'::fin_expense_group, 1, 'Chi phí cố định', 14886500
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'variable'::fin_expense_group, 1, 'Chi phí khác', 9801500
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'investment'::fin_expense_group, 1, 'Chi phí mua sắm, đầu tư', 39074000
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'repair'::fin_expense_group, 1, 'Chi phí sửa chữa', 960000
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice'::fin_revenue_channel, 111050000
FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 8 AND p.year = 2026;

-- ===================== T9/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_freelancer'::fin_expense_group, 1, 'Lương NV thuê ngoài', 3350000
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'fixed'::fin_expense_group, 1, 'Chi phí cố định', 14886500
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'variable'::fin_expense_group, 1, 'Chi phí khác', 9926000
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'investment'::fin_expense_group, 1, 'Chi phí mua sắm, đầu tư', 41951350
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'repair'::fin_expense_group, 1, 'Chi phí sửa chữa', 7259694
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice'::fin_revenue_channel, 238410000
FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 9 AND p.year = 2026;

-- ===================== T10/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_staff'::fin_expense_group, 1, 'Lương NV cửa hàng', 97153802
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_freelancer'::fin_expense_group, 1, 'Lương NV thuê ngoài', 18814000
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'fixed'::fin_expense_group, 1, 'Chi phí cố định', 13189500
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'variable'::fin_expense_group, 1, 'Chi phí khác', 32002444
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'investment'::fin_expense_group, 1, 'Chi phí mua sắm, đầu tư', 71294000
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice'::fin_revenue_channel, 250654801
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_receivables (period_id, seq, customer_name, total_debt, total_paid)
SELECT p.id, 1, 'Tổng công nợ khách hàng T10', 253420000, 0
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_payables (period_id, category, supplier_name, amount)
SELECT p.id, 'repair'::fin_supplier_category, 'Tổng NCC T10', 30656444
FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 10 AND p.year = 2026;

-- ===================== T11/2026 =====================
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_staff'::fin_expense_group, 1, 'Lương NV cửa hàng', 80617334
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'salary_freelancer'::fin_expense_group, 1, 'Lương NV thuê ngoài', 18750000
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'fixed'::fin_expense_group, 1, 'Chi phí cố định', 12986500
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'variable'::fin_expense_group, 1, 'Chi phí khác', 51691000
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_expense_entries (period_id, expense_group, seq, description, amount)
SELECT p.id, 'investment'::fin_expense_group, 1, 'Chi phí mua sắm, đầu tư', 34946000
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_revenue_entries (period_id, service_type, channel, amount)
SELECT p.id, 'Tổng hợp', 'transfer_no_invoice'::fin_revenue_channel, 264922776
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_receivables (period_id, seq, customer_name, total_debt, total_paid)
SELECT p.id, 1, 'Tổng công nợ khách hàng T11', 288485000, 0
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_payables (period_id, category, supplier_name, amount)
SELECT p.id, 'repair'::fin_supplier_category, 'Tổng NCC T11', 31195000
FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;

INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'cash'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_868'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
INSERT INTO fin_cash_accounts (period_id, account_type, opening_balance, total_in, total_out)
SELECT p.id, 'bank_979'::fin_account_type, 0, 0, 0 FROM fin_periods p WHERE p.month = 11 AND p.year = 2026;
