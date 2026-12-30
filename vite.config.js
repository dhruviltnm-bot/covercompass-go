import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
// Cover Compass Go runs on the in-browser mock API (src/config/env.ts), so there is no dev proxy.
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    server: {
        port: 5173,
    },
});
