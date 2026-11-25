export default {
  async rewrites() {
    const target = process.env.API_PROXY_TARGET || "https://workbook.devnoco.com/v8";
    return [{ source: "/api/:path*", destination: target + "/:path*" }];
  },
};
