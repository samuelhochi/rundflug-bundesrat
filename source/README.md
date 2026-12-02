# App-Hülle (Quellcode)

React · TypeScript · Vite · Tailwind CSS · Lucide · Dexie (IndexedDB) · Vitest

```bash
npm install
npm test          # 16 Unit- und Komponententests
npm run build     # → ../app/shell.js, ../app/shell.css, ../sw.js
```

E2E-Smoke-Test (Python + Playwright, iPhone-Format): Projektordner mit `python3 -m http.server 8123` bereitstellen, dann `python3 tests/e2e/smoke_iphone.py`.

Siehe `../docs/ARCHITEKTUR.md`.
