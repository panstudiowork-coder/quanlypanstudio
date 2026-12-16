/**
 * Hằng số dùng chung cho ví.
 *
 * Phải nằm riêng khỏi actions.ts vì file "use server" chỉ được export hàm
 * async — export một mảng hay object ở đó là lỗi build.
 */

export const TX_KINDS = [
  "staff_to_account",
  "staff_to_staff",
  "account_to_staff",
  "account_deposit",
  "profit_withdraw",
] as const;

export type TxKind = (typeof TX_KINDS)[number];

export const KIND_LABEL: Record<TxKind, string> = {
  staff_to_account: "Nộp tiền vào quỹ",
  staff_to_staff: "Chuyển cho nhân viên khác",
  account_to_staff: "Quỹ chi cho nhân viên",
  account_deposit: "Nạp tiền vào quỹ",
  profit_withdraw: "Rút lợi nhuận",
};

/** Quyền cần có để tạo từng loại, khớp với policy wallet_tx_insert. */
export const KIND_PERMISSION: Record<TxKind, string> = {
  staff_to_account: "wallet",
  staff_to_staff: "wallet",
  account_to_staff: "wallet.company.withdraw",
  account_deposit: "wallet.company.deposit",
  profit_withdraw: "wallet.company.profit_withdraw",
};

/**
 * Nhãn để hiển thị, gồm cả các loại không tạo tay được vì do luồng khác sinh
 * ra: thu tiền đơn hàng và duyệt chi phí. Chúng không có trong form nên không
 * nằm ở TX_KINDS, nhưng vẫn phải đọc được trong lịch sử.
 *
 * Thêm giá trị mới vào enum wallet_tx_kind thì nhớ thêm nhãn ở đây, không thì
 * lịch sử ví hiện ra tên thô như 'expense_payout'.
 */
export const ALL_KIND_LABEL: Record<string, string> = {
  ...KIND_LABEL,
  order_collection: "Thu tiền đơn hàng",
  expense_payout: "Chi phí",
};
