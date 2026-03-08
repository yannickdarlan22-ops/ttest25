import { useEffect, useMemo, useState } from "react";
import { resetAdminPasswordLocal } from "../data/liveApi";

const API = "http://127.0.0.1:8090/api";
const KEY_SESSION = "lb_admin_session_jwt_v1";

function scorePassword(p: string) {
  let s = 0;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p)) s++;
  if (/[a-z]/.test(p)) s++;
  if (/[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

async function getAdminStatus() {
  const r = await fetch(`${API}/admin/status`);
  if (!r.ok) throw new Error("admin/status failed");
  return r.json();
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [username, setUsername] = useState("admin");
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [mode, setMode] = useState<"setup" | "login">("login");
  const [ok, setOk] = useState<boolean>(() => !!localStorage.getItem(KEY_SESSION));
  const [msg, setMsg] = useState(" ");
  const [resetKey, setResetKey] = useState("NIKA-LOCAL-RESET");
  const [resetPass, setResetPass] = useState("");

  const strength = useMemo(() => scorePassword(pass), [pass]);

  useEffect(() => {
    if (ok) return;
    getAdminStatus()
      .then((s) => setMode(s.setup_done ? "login" : "setup"))
      .catch(() => setMsg("LB server indisponible (localhost:8090)"));
  }, [ok]);

  useEffect(() => {
    const onInvalid = () => {
      localStorage.removeItem(KEY_SESSION);
      setOk(false);
      setMsg("Session expirée. Reconnecte-toi.");
      setPass("");
    };
    window.addEventListener("lb_auth_invalid", onInvalid as EventListener);
    return () => window.removeEventListener("lb_auth_invalid", onInvalid as EventListener);
  }, []);

  if (ok) return <>{children}</>;

  const card = "max-w-md w-full bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-sm";
  const input = "w-full px-3 py-2 border border-[#D1D5DB] rounded-lg outline-none focus:border-[#6C63FF] text-[#111827] placeholder:text-[#9CA3AF] bg-white";
  const btn = "w-full px-4 py-2 rounded-lg bg-[#111827] text-white hover:bg-black";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className={card}>
        <h1 className="text-2xl mb-2 text-[#111827]">Load Balancer Admin</h1>
        <p className="text-sm text-[#6B7280] mb-5">
          {mode === "setup" ? "Créer le compte administrateur" : "Connexion administrateur"}
        </p>

        <div className="space-y-3">
          <div>
            <label className="text-xs text-[#6B7280]">Nom d'utilisateur</label>
            <input className={input} type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>

          <div>
            <label className="text-xs text-[#6B7280]">Mot de passe</label>
            <input className={input} type={showPass ? "text" : "password"} placeholder="••••••••••" value={pass} onChange={(e) => setPass(e.target.value)} />
          </div>

          {mode === "setup" && (
            <>
              <div>
                <label className="text-xs text-[#6B7280]">Confirmer le mot de passe</label>
                <input className={input} type={showConfirm ? "text" : "password"} placeholder="••••••••••" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              <div className="text-xs text-[#6B7280]">Robustesse mot de passe: {strength}/5</div>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#6B7280] mt-2">
          <label className="inline-flex items-center gap-1"><input type="checkbox" checked={showPass} onChange={(e)=>setShowPass(e.target.checked)} />Afficher mot de passe</label>
          {mode === "setup" && <label className="inline-flex items-center gap-1"><input type="checkbox" checked={showConfirm} onChange={(e)=>setShowConfirm(e.target.checked)} />Afficher confirmation</label>}
        </div>

        <button
          className={`${btn} mt-4`}
          onClick={async () => {
            setMsg(" ");
            if (!username.trim()) return setMsg("Nom utilisateur requis");

            if (mode === "setup") {
              if (pass !== confirm) return setMsg("Les mots de passe ne correspondent pas");
              if (strength < 3) return setMsg("Mot de passe trop faible (min 3/5)");
              const r = await fetch(`${API}/admin/setup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: username.trim(), password: pass }),
              });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) return setMsg(j.error || `Erreur setup ${r.status}`);
              localStorage.setItem(KEY_SESSION, j.token);
              setOk(true);
              return;
            }

            const r = await fetch(`${API}/admin/login`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username: username.trim(), password: pass }),
            });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) return setMsg(j.error || `Erreur login ${r.status}`);
            localStorage.setItem(KEY_SESSION, j.token);
            setOk(true);
          }}
        >
          {mode === "setup" ? "Créer le compte admin" : "Se connecter"}
        </button>

        <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
          <div className="text-xs text-[#6B7280] mb-2">Reset local (si mot de passe perdu)</div>
          <div className="grid grid-cols-1 gap-2">
            <input className={input} type="password" placeholder="Nouveau mot de passe admin" value={resetPass} onChange={(e)=>setResetPass(e.target.value)} />
            <input className={input} type="text" placeholder="reset_key local" value={resetKey} onChange={(e)=>setResetKey(e.target.value)} />
            <button className="w-full px-4 py-2 rounded-lg bg-[#6B7280] text-white hover:bg-[#4B5563]" onClick={async()=>{
              setMsg(" ");
              try {
                await resetAdminPasswordLocal(username.trim(), resetPass, resetKey);
                setMsg("Mot de passe réinitialisé en local. Connecte-toi avec le nouveau mot de passe.");
              } catch (e:any) {
                setMsg(e?.message || "Reset impossible");
              }
            }}>Réinitialiser mot de passe (local)</button>
          </div>
        </div>

        <div className="text-xs text-[#DC2626] mt-3 min-h-[16px]">{msg}</div>
      </div>
    </div>
  );
}
