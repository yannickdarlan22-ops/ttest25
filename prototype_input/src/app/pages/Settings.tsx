/**
 * Settings — fully live, connected to lb-server
 *
 * Sections:
 *  1. Admin account — change password
 *  2. Worker tokens — generate, list, revoke
 *  3. Heartbeat config — visual only (saved to server in real impl)
 *  4. Alert thresholds — visual only
 *  5. About / version
 */

import { useState, useEffect, useCallback } from "react";
import {
  Shield, Activity, Bell, Key, RefreshCw, Eye, EyeOff,
  Plus, Trash2, Copy, Check, Lock, Server,
} from "lucide-react";
import {
  getAdminMe,
  changeAdminPassword,
  getTokens,
  createToken,
  revokeToken,
  getConfig,
  updateConfig,
  EMPTY_LB_CONFIG,
  ApiError,
} from "../data/liveApi";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function scorePassword(p: string) {
  let s = 0;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p)) s++;
  if (/[a-z]/.test(p)) s++;
  if (/[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

function StrengthBar({ score }: { score: number }) {
  return (
    <div className="flex gap-1 mt-1">
      {[1,2,3,4,5].map(i => (
        <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
          i <= score
            ? score >= 4 ? "bg-[#16A34A]" : score >= 3 ? "bg-[#D97706]" : "bg-[#DC2626]"
            : "bg-[#E5E7EB]"
        }`} />
      ))}
    </div>
  );
}

function SectionCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-lg border border-[#E5E7EB] p-6 ${className}`}>
      {children}
    </div>
  );
}

function SectionHeader({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <Icon className="w-5 h-5 text-[#2563EB]" />
      <h2 className="text-lg text-[#111827]">{title}</h2>
    </div>
  );
}

function Toast({ msg, ok }: { msg: string; ok: boolean }) {
  if (!msg) return null;
  return (
    <div className={`text-xs mt-2 px-3 py-2 rounded-lg ${
      ok ? "bg-[#DCFCE7] text-[#16A34A]" : "bg-[#FEE2E2] text-[#DC2626]"
    }`}>{msg}</div>
  );
}

// ─── Admin Account Section ────────────────────────────────────────────────────

function AdminAccountSection() {
  const [me, setMe]               = useState<{ username: string; created_at: string } | null>(null);
  const [current, setCurrent]     = useState("");
  const [next, setNext]           = useState("");
  const [confirm, setConfirm]     = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [msg, setMsg]             = useState("");
  const [ok, setOk]               = useState(false);

  useEffect(() => {
    getAdminMe().then(setMe).catch(() => {});
  }, []);

  const handleChange = async () => {
    setMsg(""); setOk(false);
    if (!current) { setMsg("Mot de passe actuel requis"); return; }
    if (next !== confirm) { setMsg("Les nouveaux mots de passe ne correspondent pas"); return; }
    if (scorePassword(next) < 3) { setMsg("Nouveau mot de passe trop faible (min 3/5)"); return; }
    setLoading(true);
    try {
      await changeAdminPassword(current, next);
      setMsg("Mot de passe modifié avec succès");
      setOk(true);
      setCurrent(""); setNext(""); setConfirm("");
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Erreur réseau");
    } finally { setLoading(false); }
  };

  const inp = "w-full px-3 py-2 border border-[#D1D5DB] rounded-lg text-sm text-[#111827] focus:outline-none focus:border-[#2563EB] bg-white";

  return (
    <SectionCard>
      <SectionHeader icon={Lock} title="Compte administrateur" />

      {me && (
        <div className="mb-5 p-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
          <div className="text-sm text-[#111827]">
            Connecté en tant que <span className="font-mono text-[#2563EB]">{me.username}</span>
          </div>
          <div className="text-xs text-[#6B7280] mt-0.5">
            Compte créé le {new Date(me.created_at).toLocaleDateString("fr-FR", { dateStyle: "long" })}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Mot de passe actuel</label>
          <div className="relative">
            <input className={inp} type={showCurrent ? "text" : "password"}
              placeholder="••••••••••" value={current}
              onChange={e => setCurrent(e.target.value)} disabled={loading} />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]"
              onClick={() => setShowCurrent(v => !v)}>
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Nouveau mot de passe</label>
          <div className="relative">
            <input className={inp} type={showNext ? "text" : "password"}
              placeholder="••••••••••" value={next}
              onChange={e => setNext(e.target.value)} disabled={loading} />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]"
              onClick={() => setShowNext(v => !v)}>
              {showNext ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {next && <StrengthBar score={scorePassword(next)} />}
        </div>
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Confirmer le nouveau mot de passe</label>
          <input className={inp} type="password"
            placeholder="••••••••••" value={confirm}
            onChange={e => setConfirm(e.target.value)} disabled={loading} />
        </div>
      </div>

      <button
        onClick={handleChange} disabled={loading}
        className={`mt-4 px-4 py-2 rounded-lg text-sm text-white transition-colors ${
          loading ? "bg-[#93C5FD] cursor-not-allowed" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
        }`}
      >
        {loading ? "Modification…" : "Modifier le mot de passe"}
      </button>
      <Toast msg={msg} ok={ok} />
    </SectionCard>
  );
}

// ─── Worker Tokens Section ────────────────────────────────────────────────────

function WorkerTokensSection() {
  const [tokens, setTokens]     = useState<any[]>([]);
  const [label, setLabel]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<{ id: string; token: string; hint: string; label: string; connection_string: string } | null>(null);
  const [copied, setCopied]     = useState(false);
  const [msg, setMsg]           = useState("");
  const [msgOk, setMsgOk]       = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setTokens(await getTokens()); } catch { /* silent */ } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!label.trim()) { setMsg("Label requis"); setMsgOk(false); return; }
    setCreating(true); setMsg("");
    try {
      const res = await createToken(label.trim());
      setNewToken({ ...res, label: label.trim() });
      setLabel("");
      await load();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Erreur réseau"); setMsgOk(false);
    } finally { setCreating(false); }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm("Révoquer ce token ? Les workers qui l'utilisent seront déconnectés.")) return;
    try {
      await revokeToken(id);
      setTokens(t => t.filter(x => x.id !== id));
      setMsg("Token révoqué"); setMsgOk(true);
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Erreur réseau"); setMsgOk(false);
    }
  };

  const handleCopy = () => {
    if (!newToken) return;
    // Copy the connection_string (URL+token encoded) — this is what the worker pastes
    const toCopy = newToken.connection_string || newToken.token;
    navigator.clipboard.writeText(toCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <SectionCard>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <Key className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-lg text-[#111827]">Worker Tokens</h2>
        </div>
        <button onClick={load} disabled={loading}
          className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F8FAFC] rounded-lg transition-colors">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* New token banner — shown immediately after creation */}
      {newToken && (
        <div className="mb-5 p-4 bg-[#FEF3C7] border border-[#D97706]/40 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-[#D97706]" />
            <span className="text-sm text-[#D97706] font-medium">
              Code de connexion pour « {newToken.label} »
            </span>
          </div>
          <p className="text-xs text-[#92400E] mb-3">
            Copiez ce code et donnez-le à l'opérateur du worker. Il suffit de le coller une seule fois dans l'agent — URL et token sont inclus. Ne sera plus affiché !
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 bg-white border border-[#D97706]/30 rounded-lg font-mono text-xs text-[#111827] break-all select-all">
              {newToken.connection_string || newToken.token}
            </code>
            <button onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#D97706] text-white rounded-lg text-sm hover:bg-[#B45309] transition-colors shrink-0">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copié !" : "Copier"}
            </button>
          </div>
          <button onClick={() => setNewToken(null)}
            className="mt-2 text-xs text-[#D97706] hover:underline">
            J'ai copié le code, fermer
          </button>
        </div>
      )}

      {/* Create form */}
      <div className="flex gap-3 mb-5">
        <input
          className="flex-1 px-3 py-2 border border-[#D1D5DB] rounded-lg text-sm text-[#111827] focus:outline-none focus:border-[#2563EB] bg-white"
          placeholder="Label du worker (ex: worker-win-01)"
          value={label}
          onChange={e => setLabel(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleCreate()}
          disabled={creating}
        />
        <button onClick={handleCreate} disabled={creating}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white transition-colors ${
            creating ? "bg-[#93C5FD] cursor-not-allowed" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}>
          <Plus className="w-4 h-4" />
          {creating ? "Création…" : "Générer"}
        </button>
      </div>

      {/* Token list */}
      {tokens.length === 0 && !loading ? (
        <div className="text-sm text-[#6B7280] text-center py-8">
          Aucun token worker. Générez-en un pour permettre à un worker de s'enregistrer.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_6rem_6rem_2.5rem] gap-3 px-3 py-2 text-xs text-[#6B7280]">
            <div>Label</div>
            <div>Hint</div>
            <div>Statut</div>
            <div />
          </div>
          {tokens.map(t => (
            <div key={t.id}
              className="grid grid-cols-[1fr_6rem_6rem_2.5rem] gap-3 items-center px-3 py-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
              <div className="text-sm text-[#111827] truncate">{t.label || "—"}</div>
              <div className="font-mono text-xs text-[#6B7280]">{t.hint}…</div>
              <div>
                <span className={`px-2 py-0.5 text-xs rounded-full ${
                  t.revoked
                    ? "bg-[#FEE2E2] text-[#DC2626]"
                    : "bg-[#DCFCE7] text-[#16A34A]"
                }`}>
                  {t.revoked ? "Révoqué" : "Actif"}
                </span>
              </div>
              <button onClick={() => handleRevoke(t.id)} disabled={t.revoked}
                className="p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Toast msg={msg} ok={msgOk} />
    </SectionCard>
  );
}

// ─── Heartbeat Config Section ─────────────────────────────────────────────────

function HeartbeatSection() {
  const [interval,  setInterval_] = useState(EMPTY_LB_CONFIG.heartbeat_interval_sec);
  const [threshold, setThreshold] = useState(EMPTY_LB_CONFIG.missed_hb_threshold);
  const [loading,   setLoading]   = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [err,       setErr]       = useState("");

  useEffect(() => {
    getConfig().then(cfg => {
      setInterval_(cfg.heartbeat_interval_sec);
      setThreshold(cfg.missed_hb_threshold);
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    setLoading(true); setErr("");
    try {
      await updateConfig({ heartbeat_interval_sec: interval, missed_hb_threshold: threshold });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setErr("Erreur lors de la sauvegarde");
    } finally { setLoading(false); }
  };

  const inp = "w-full px-3 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-sm text-[#111827] focus:outline-none focus:border-[#2563EB]";

  return (
    <SectionCard>
      <SectionHeader icon={Activity} title="Heartbeat Config" />
      <div className="space-y-4">
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Intervalle heartbeat (secondes)</label>
          <input type="number" min={1} max={60} value={interval}
            onChange={e => setInterval_(Number(e.target.value))} className={inp} disabled={loading} />
        </div>
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Heartbeats manqués avant alerte</label>
          <input type="number" min={1} max={10} value={threshold}
            onChange={e => setThreshold(Number(e.target.value))} className={inp} disabled={loading} />
        </div>
        <button onClick={handleSave} disabled={loading}
          className={`w-full px-4 py-2 rounded-lg text-sm text-white transition-colors ${
            loading ? "bg-[#93C5FD] cursor-not-allowed" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}>
          {saved ? "✓ Sauvegardé" : loading ? "Sauvegarde…" : "Sauvegarder"}
        </button>
        <Toast msg={err} ok={false} />
      </div>
    </SectionCard>
  );
}

// ─── Alert Thresholds Section ─────────────────────────────────────────────────

function AlertThresholdsSection() {
  const [cpu,     setCpu]     = useState(EMPTY_LB_CONFIG.cpu_alert_threshold);
  const [gpu,     setGpu]     = useState(EMPTY_LB_CONFIG.gpu_temp_threshold);
  const [ram,     setRam]     = useState(EMPTY_LB_CONFIG.ram_alert_threshold);
  const [loading, setLoading] = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [err,     setErr]     = useState("");

  useEffect(() => {
    getConfig().then(cfg => {
      setCpu(cfg.cpu_alert_threshold);
      setGpu(cfg.gpu_temp_threshold);
      setRam(cfg.ram_alert_threshold);
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    setLoading(true); setErr("");
    try {
      await updateConfig({ cpu_alert_threshold: cpu, gpu_temp_threshold: gpu, ram_alert_threshold: ram });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setErr("Erreur lors de la sauvegarde");
    } finally { setLoading(false); }
  };

  const inp = "w-full px-3 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-sm text-[#111827] focus:outline-none focus:border-[#2563EB]";

  return (
    <SectionCard>
      <SectionHeader icon={Bell} title="Seuils d'alerte" />
      <div className="space-y-4">
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">CPU critique (%)</label>
          <input type="number" min={50} max={100} value={cpu}
            onChange={e => setCpu(Number(e.target.value))} className={inp} disabled={loading} />
        </div>
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">Température GPU critique (°C)</label>
          <input type="number" min={50} max={110} value={gpu}
            onChange={e => setGpu(Number(e.target.value))} className={inp} disabled={loading} />
        </div>
        <div>
          <label className="block text-xs text-[#6B7280] mb-1">RAM critique (%)</label>
          <input type="number" min={50} max={100} value={ram}
            onChange={e => setRam(Number(e.target.value))} className={inp} disabled={loading} />
        </div>
        <button onClick={handleSave} disabled={loading}
          className={`w-full px-4 py-2 rounded-lg text-sm text-white transition-colors ${
            loading ? "bg-[#93C5FD] cursor-not-allowed" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}>
          {saved ? "✓ Sauvegardé" : loading ? "Sauvegarde…" : "Sauvegarder"}
        </button>
        <Toast msg={err} ok={false} />
      </div>
    </SectionCard>
  );
}

// ─── About Section ────────────────────────────────────────────────────────────

function AboutSection() {
  return (
    <SectionCard>
      <SectionHeader icon={Server} title="À propos" />
      <div className="space-y-2 text-sm text-[#6B7280]">
        <div className="flex justify-between">
          <span>Application</span>
          <span className="text-[#111827] font-mono">AI Fleet Control</span>
        </div>
        <div className="flex justify-between">
          <span>Version frontend</span>
          <span className="text-[#111827] font-mono">1.0.0</span>
        </div>
        <div className="flex justify-between">
          <span>Backend</span>
          <span className="text-[#111827] font-mono">lb-server v1.0.0</span>
        </div>
        <div className="flex justify-between">
          <span>Port LB</span>
          <span className="text-[#111827] font-mono">8090</span>
        </div>
        <div className="flex justify-between">
          <span>Port Worker</span>
          <span className="text-[#111827] font-mono">8091</span>
        </div>
      </div>
    </SectionCard>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function Settings() {
  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl text-[#111827] mb-1">Settings</h1>
        <p className="text-sm text-[#6B7280]">Configuration système et administration</p>
      </div>

      {/* Top row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminAccountSection />
        <WorkerTokensSection />
      </div>

      {/* Middle row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HeartbeatSection />
        <AlertThresholdsSection />
      </div>

      {/* Bottom */}
      <AboutSection />
    </div>
  );
}
