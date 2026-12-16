import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components bị tắt có chủ đích: đây là app quản lý nội bộ, mọi route
  // đều nằm sau đăng nhập và đọc dữ liệu thay đổi liên tục, nên không có phần
  // nào đáng prerender. Bật lên chỉ buộc phải bọc <Suspense> + "use cache: private"
  // ở khắp nơi mà không đổi lại được gì.
  // partialPrefetching yêu cầu cacheComponents nên cũng phải tắt theo.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
