import { useState } from "react";
import { Loader2, CheckCircle2, XCircle, Link2 } from "lucide-react";
import type { WorkerConfig } from "../App";

async function deriveWorkerId(mac: string, hostname: string, token: string): Promise<string> {
  const data = new TextEncoder().encode(`${mac}:${hostname}:${token}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

// Format: AFC-<base64(JSON {url, token})>
function parseConnectionString(raw: string): { url: string; token: string } | null {
  try {
    const s = raw.trim();
    if (!s.startsWith("AFC-")) return null;

    const decoded = atob(s.slice(4));
    const obj = JSON.parse(decoded);

    if (typeof obj.url !== "string" || typeof obj.token !== "string") return null;
    if (!/^[0-9a-f]{64}$/i.test(obj.token)) return null;
    if (!obj.url.startsWith("http://") && !obj.url.startsWith("https://")) return null;

    return { url: obj.url.replace(/\/$/, ""), token: obj.token };
  } catch {
    return null;
  }
}

interface Props {
  onComplete: (cfg: WorkerConfig) => void;
}

export function SetupWizard({ onComplete }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ok, setOk] = useState(false);

  const parsed = parseConnectionString(value);
  const isValid = parsed !== null;

  async function handleConnect() {
    if (!isValid || !parsed) {
      setError("Code de connexion invalide — copiez-le depuis Settings → Worker Tokens dans le dashboard.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${parsed.url}/api/health`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok && res.status !== 401) {
        setError(`Serveur inaccessible (HTTP ${res.status})`);
        setLoading(false);
        return;
      }
    } catch {
      setError("Impossible de joindre le Load Balancer — vérifiez que vous êtes sur le même réseau.");
      setLoading(false);
      return;
    }

    setOk(true);
    await new Promise((r) => setTimeout(r, 600));

    const hostname = window.navigator.userAgent.includes("Win") ? "WIN-WORKER" : "LINUX-WORKER";
    const mac = "auto-detected";
    const id = await deriveWorkerId(mac, hostname, parsed.token);

    onComplete({
      lb_url: parsed.url,
      worker_token: parsed.token,
      worker_id: id,
      hostname,
      mac,
    });
  }

  return (
    <div className="h-full flex items-center justify-center bg-[#F8FAFC] p-8">
      <div className="w-full max-w-[460px]">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-lg">
            W
          </div>
          <div>
            <div className="font-semibold text-[#111827] text-base">Worker Agent</div>
            <div className="text-xs text-[#9CA3AF]">AI Fleet Control — Configuration</div>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <Link2 size={18} className="text-indigo-500" />
            <h2 className="text-lg font-semibold text-[#111827]">Code de connexion</h2>
          </div>
          <p className="text-sm text-[#6B7280] mb-6">
            Générez un code dans le dashboard admin →
            <span className="font-medium text-indigo-600"> Settings → Worker Tokens</span>, puis collez-le ci-dessous.
          </p>

          <label className="block text-sm font-medium text-[#374151] mb-1.5">Coller le code de connexion</label>
          <textarea
            rows={3}
            value={value}
            autoFocus
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
              setOk(false);
            }}
            placeholder="AFC-eyJ1cmwiOiJodHRwOi8v…"
            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono outline-none resize-none transition-all ${
              error
                ? "border-red-400 bg-red-50"
                : ok
                ? "border-emerald-400 bg-emerald-50"
                : isValid
                ? "border-emerald-400 bg-emerald-50"
                : "border-[#D1D5DB] focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            }`}
          />

          {isValid && !error && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
              <CheckCircle2 size={13} className="flex-shrink-0" />
              <span className="font-mono truncate">{parsed.url}</span>
            </div>
          )}
          {error && (
            <div className="mt-2 flex items-start gap-1.5 text-xs text-red-500">
              <XCircle size={13} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleConnect}
            disabled={!isValid || loading || ok}
            className="w-full mt-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg font-semibold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Connexion…
              </>
            ) : ok ? (
              <>
                <CheckCircle2 size={16} /> Connecté !
              </>
            ) : (
              "Connecter le Worker →"
            )}
          </button>
        </div>

        <p className="text-center text-[10px] text-[#9CA3AF] mt-4">
          Le worker sera soumis à approbation admin avant d'accepter des requêtes.
        </p>
      </div>
    </div>
  );
}
