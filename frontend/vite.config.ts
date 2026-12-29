import { seoPages } from './seoPages'
import path from "path"
import { existsSync } from "node:fs"
import { spawn, type ChildProcess } from "node:child_process"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { inspectAttr } from "kimi-plugin-inspect-react"

function backendDevServer(): Plugin {
  let backend: ChildProcess | null = null

  const stopBackend = () => {
    if (backend && backend.exitCode === null) backend.kill("SIGTERM")
    backend = null
  }

  return {
    name: "compick-local-backend",
    async configureServer(server) {
      const isReady = async () => {
        try {
          const response = await fetch("http://127.0.0.1:8000/health", {
            signal: AbortSignal.timeout(500),
          })
          return response.ok
        } catch {
          return false
        }
      }

      if (!(await isReady())) {
        const projectPython = path.resolve(__dirname, "../backend/.venv/bin/python")
        const managedPython = process.env.HOME
          ? path.join(
              process.env.HOME,
              "Library/Application Support/kimi-desktop/daimon-share/daimon/runtime/python/.venv/bin/python3",
            )
          : null
        const python = [process.env.PYTHON, projectPython, managedPython].find(
          (candidate): candidate is string => Boolean(candidate && existsSync(candidate)),
        ) || "python3"

        backend = spawn(
          python,
          ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
          {
            cwd: path.resolve(__dirname, "../backend"),
            stdio: "inherit",
          },
        )
        backend.on("error", (error) => {
          console.error("[ComPick] Не удалось запустить backend:", error)
        })

        for (let attempt = 0; attempt < 40 && !(await isReady()); attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 250))
        }
      }

      const cleanup = () => {
        stopBackend()
        process.off("SIGINT", stopBackend)
        process.off("SIGTERM", stopBackend)
      }
      process.once("SIGINT", stopBackend)
      process.once("SIGTERM", stopBackend)
      server.httpServer?.once("close", cleanup)
    },
  }
}

export default defineConfig({
  // При перезагрузке вложенных страниц на Vercel ресурсы нужны от корня сайта.
  base: process.env.VERCEL ? "/" : "./",
  plugins: [backendDevServer(), inspectAttr(), react(), seoPages()],
  server: {
    port: 3000,
    proxy: {
      "/api": "http://localhost:8000",
      "/health": "http://localhost:8000",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
