# Technology Stack

**Analysis Date:** 2026-03-19

## Languages

**Primary:**
- **TypeScript** 5.4.5 - Frontend UI and configuration (Vite projects)
- **JavaScript** (Node.js 22+) - Backend server and worker agent
- **Rust** 1.77.2 - Desktop application framework via Tauri

**Secondary:**
- **HTML/CSS** - UI markup and styling

## Runtime

**Environment:**
- **Node.js** 22+ (required for built-in `node:sqlite` module without native compilation)
- Compiled to Windows executables via `@yao-pkg/pkg`

**Package Managers:**
- **npm** - Primary for all Node.js projects
- Lockfiles present in lb-server and root package-lock.json

## Frameworks

**Core:**
- **Tauri** 2.10.0 - Desktop application shell (Windows native wrapper)
- **Fastify** 4.27.0 - Backend HTTP server framework
- **React** 18.3.1 - UI component framework (frontend and worker-ui)
- **Vite** 6.3.5 (main), 5.3.1 (worker-ui) - Frontend build tooling

**Security:**
- **@fastify/helmet** 11.1.1 - Security headers middleware
- **@fastify/cors** 9.0.1 - CORS handling
- **@fastify/rate-limit** 9.1.0 - Request rate limiting
- **bcryptjs** 2.4.3 - Password hashing (12 rounds)
- **jsonwebtoken** 9.0.2 - JWT session management

**UI Components:**
- **Radix UI** (comprehensive set: @radix-ui/react-*) - Unstyled accessible components
- **@mui/material** 7.3.5 and @mui/icons-material - Material Design components
- **Lucide React** 0.487.0 - Icon library
- **Recharts** 2.15.2 - React charting library
- **Tailwind CSS** 4.1.12 - Utility-first CSS framework

**State & Forms:**
- **React Hook Form** 7.55.0 - Form state management
- **React DnD** 16.0.1 - Drag and drop functionality
- **Motion** 12.23.24 - Animation library

**Build/Dev:**
- **@vitejs/plugin-react** 4.7.0 - React support in Vite
- **@tailwindcss/vite** 4.1.12 - Tailwind integration
- **pkg** 5.8.1 - Node.js executable bundler
- **tauri-build** 2.5.4 - Tauri build system

## Key Dependencies

**Critical:**
- **node:sqlite** (Node 22+ built-in) - SQLite database (zero native compilation)
- **fastify** 4.27.0 - Why it matters: HTTP server for load balancer backend, handles admin API and worker registration

**Infrastructure:**
- **uuid** 9.0.1 - Unique identifier generation for workers and requests
- **@tauri-apps/api** 2.10.1 - Frontend bridge to Tauri native functionality
- **tauri-plugin-log** 2 - Logging plugin for desktop app
- **tauri-plugin-shell** 2 - Shell command execution from Tauri

**Worker Agent:**
- **Zero npm dependencies** - Uses only Node.js built-in modules (http, https, dgram, crypto, os, fs, path)

## Configuration

**Environment:**
- **LB_PORT** - Load balancer server port (default: 8090, configurable via env var)
- **UDP_ANNOUNCE_PORT** 8888 - UDP broadcast port for worker auto-discovery
- Configuration stored in user home directory:
  - LB Server: `~/.lb-server/lb.db` (SQLite database)
  - LB Server: `~/.lb-server/.jwt_secret` (JWT secret key, mode 0o600)
  - Worker Agent: `~/.lb-worker/config.json` (worker configuration, mode 0o600)
  - Desktop App (Windows): `%LOCALAPPDATA%/ai.nika.loadbalancer/runtime/`

**Build:**
- `vite.config.ts` - Vite bundler configuration with React and Tailwind plugins
- `tauri.conf.json` - Tauri desktop app configuration (window size, bundle settings)
- `postcss.config.mjs` - PostCSS configuration for CSS processing
- `Cargo.toml` - Rust dependencies for Tauri (serde, tauri plugins)

**Database:**
- SQLite 3 (built-in via node:sqlite)
- WAL mode enabled for concurrent access
- Foreign key constraints enabled
- Tables: admin, worker_tokens, workers, api_users, alerts, playbook_rules, inference_requests

## Platform Requirements

**Development:**
- Node.js 22+ (for node:sqlite)
- Rust 1.77.2+ (for Tauri builds)
- Windows 10+ (for desktop compilation)
- Ollama (optional, for inference testing)

**Production:**
- Deployment target: Windows executable
- Desktop: Tauri-built Windows .exe
- Backend: Node.js 22+ executable (bundled via pkg)
- Worker: Node.js 22+ agent executable (bundled via pkg)

---

*Stack analysis: 2026-03-19*
