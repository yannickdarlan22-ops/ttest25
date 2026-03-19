# CONVENTIONS.md

## Language & Runtime

- **Frontend**: TypeScript (strict), React 18, ESM modules (`"type": "module"` in package.json)
- **Backend**: JavaScript (CommonJS, `"use strict"`), Node.js 22+
- **Desktop shell**: Rust (stable)
- **No linter/formatter configured**: No ESLint, Prettier, or Biome. Code quality is manual.

---

## Code Style

### TypeScript (Frontend)

**Types**: Inline types preferred over separate files. All types co-located with usage in `liveApi.ts`.

```typescript
// ✅ Exported type alongside usage
export type LbConfig = {
  tier_weights: { vip: number; premium: number; free: number };
  ...
};
```

**`any` usage**: Common for raw API data and component props (no strict API typing):
```typescript
// Common pattern in pages and normalizers
function normalizeUser(u: any) { ... }
const [pendingWorkers, setPendingWorkers] = useState<any[]>([]);
```

**Exports**: Named exports only. No default exports for components:
```typescript
// ✅ Named export
export function Layout() { ... }
export function WorkerCard({ worker, ... }: WorkerCardProps) { ... }
```

**Hooks usage**:
- `useState` + `useEffect` for local state and side effects
- `useCallback` for stable callbacks (used in polling patterns)
- `useRef` used occasionally for mutable values without re-render

---

### JavaScript (Backend — server.js)

**Module system**: CommonJS (`require`/`module.exports`). No ES modules.

**Function style**: Function declarations for top-level utilities, arrow functions for short callbacks:
```javascript
// Top-level utility
function scoreWorker(w) { ... }
function selectBestWorker(model) { ... }

// Inline callback
workers.filter(w => {
  try { return JSON.parse(w.ollama_models || "[]").some(m => ...) }
  catch { return false; }
});
```

**Async**: `async/await` for all async operations (bcrypt, JWT, HTTP proxy). No callback chains.

**Section comments**: Long horizontal separator comments to delineate sections:
```javascript
// ─────────────────────────────────────────────────────────────────────────────
// SECTION NAME
// ─────────────────────────────────────────────────────────────────────────────
```

---

## Error Handling

### Frontend
Silent failure is the norm for polling operations — errors are swallowed and empty states returned:
```typescript
// Standard pattern in liveApi.ts
export async function getWorkers() {
  try {
    const data = await getJson(`${API}/workers`);
    return Array.isArray(data) ? data.map(normalizeWorker) : EMPTY_WORKERS;
  } catch {
    return EMPTY_WORKERS;  // Silent fallback — no user notification
  }
}
```

API state is tracked globally (`_apiState: "ok" | "auth" | "down"`) and 401/403 triggers `lb_auth_invalid` custom event.

For mutations (approve, reject, etc.) errors are NOT caught — they propagate to the caller. No toast notifications on mutation failure in most pages.

### Backend
Empty catch blocks are common for non-critical paths:
```javascript
// Migrations — silently ignore if column already exists
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run(); } catch {}

// Alert dedup — ignore creation failures
try { db.prepare("INSERT INTO alerts...").run(...) } catch { ... }
```

Fastify route handlers return structured error responses:
```javascript
return reply.status(401).send({ error: "Invalid credentials" });
return reply.status(400).send({ error: "Missing required field" });
```

---

## React Patterns

### Polling
Each page manages its own polling interval — no shared subscription mechanism:
```typescript
useEffect(() => {
  const load = async () => { /* fetch data */ };
  load();
  const t = setInterval(load, 3_000);
  return () => clearInterval(t);
}, []);
```

### Auth state
`AuthGate.tsx` wraps the entire app. Listens to `lb_auth_invalid` DOM event to force logout.

### Empty/loading states
Pages use EMPTY_* constants from `liveApi.ts` as initial state — no loading spinners in most cases.

### Component props
Props typed inline as object type, not separate interface:
```typescript
function WorkerCard({ worker, onCommand }: {
  worker: ReturnType<typeof normalizeWorker>;
  onCommand?: (id: string, cmd: string) => void;
}) { ... }
```

---

## UI / Styling

- **Framework**: Tailwind CSS v4 (`@tailwindcss/vite` plugin)
- **Component library**: Shadcn/UI (Radix UI primitives, 40+ components in `src/app/components/ui/`)
- **Colors**: Hardcoded hex values in JSX (e.g., `bg-[#2563EB]`, `text-[#6B7280]`) — no token system
- **Theming**: Dark mode via `dark` class on `<html>`, persisted in `localStorage("lb_theme")`
- **Icons**: Lucide React (`lucide-react` package)
- **Charts**: Recharts

```tsx
// Typical Tailwind styling — hardcoded hex, conditional classes
className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors ${
  isActive ? "bg-[#2563EB] text-white" : "text-[#6B7280] hover:bg-[#EFF6FF]"
}`}
```

---

## Database Conventions (SQLite)

- **ORM**: None — raw `node:sqlite` prepared statements
- **Column names**: snake_case
- **Primary keys**: `TEXT` UUIDs (via `uuid` package) or deterministic hashes
- **Timestamps**: Unix epoch integers (`unixepoch()`)
- **Booleans**: `INTEGER` (0/1)
- **JSON arrays**: Stored as `TEXT` (e.g., `ollama_models TEXT DEFAULT '[]'`)
- **Migrations**: Additive only — `ALTER TABLE ADD COLUMN` wrapped in `try/catch {}`

---

## Security Conventions

- Passwords: bcrypt with 12 rounds
- JWT: 8h expiry, secret generated once and persisted at `~/.lb-server/.jwt_secret` (mode 0o600)
- Worker tokens: 64-char hex, hashed with bcrypt before DB storage
- SQL: Always parameterized (`db.prepare(...).run(params)`) — no string concatenation
- Worker ID: Deterministic SHA256(mac:hostname:token) — binds token to machine identity
