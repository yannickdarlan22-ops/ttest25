import { useEffect, useState } from "react";
import { SetupWizard } from "./components/SetupWizard";
import { Dashboard } from "./components/Dashboard";

export type WorkerConfig = {
  lb_url: string;
  worker_token: string;
  worker_id: string;
  hostname: string;
  mac: string;
};

const STORAGE_KEY = "worker_config_v1";

function isWorkerConfig(value: unknown): value is WorkerConfig {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.lb_url === "string" &&
    typeof v.worker_token === "string" &&
    typeof v.worker_id === "string" &&
    typeof v.hostname === "string" &&
    typeof v.mac === "string"
  );
}

export default function App() {
  const [config, setConfig] = useState<WorkerConfig | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (isWorkerConfig(parsed)) setConfig(parsed);
    } catch {
      // ignore invalid persisted config
    }
  }, []);

  function handleSetupComplete(next: WorkerConfig) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setConfig(next);
  }

  function handleReset() {
    localStorage.removeItem(STORAGE_KEY);
    setConfig(null);
  }

  if (!config) {
    return <SetupWizard onComplete={handleSetupComplete} />;
  }

  return <Dashboard config={config} onReset={handleReset} />;
}
