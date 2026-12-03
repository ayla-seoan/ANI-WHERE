import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// 공개 웹(web/lib)의 순수 규칙(팝업 상태 · 지역 · 물어보기)을 그대로 가져다 쓴다 — 규칙을 두 벌로 두지 않는다
const webLib = fileURLToPath(new URL("../web/lib", import.meta.url));
const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@web": webLib }, dedupe: ["react", "react-dom"] },
  server: { fs: { allow: [root] } },
  build: { outDir: "dist", target: "es2020", chunkSizeWarningLimit: 900 },
});
