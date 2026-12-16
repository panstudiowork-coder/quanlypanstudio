// Hằng số dùng chung giữa server action và giao diện.
//
// Phải nằm riêng ở đây chứ không để trong actions.ts: tệp mang chỉ thị
// "use server" chỉ được phép xuất ra hàm async, xuất một hằng số là hỏng
// lúc build. tsc không bắt lỗi này, chỉ next build mới báo.

/** Độ dài tối thiểu của mật khẩu, khớp với trang tự đăng ký. */
export const MIN_PASSWORD = 8;
