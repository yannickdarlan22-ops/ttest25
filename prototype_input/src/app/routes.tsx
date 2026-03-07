import { createHashRouter } from "react-router";
import { Layout } from "./components/Layout";
import { FleetOverview } from "./pages/FleetOverview";
import { WorkerDetail } from "./pages/WorkerDetail";
import { Workers } from "./pages/Workers";
import { LoadBalancer } from "./pages/LoadBalancer";
import { CreditsUsers } from "./pages/CreditsUsers";
import { AlertsHistory } from "./pages/AlertsHistory";
import { Playbook } from "./pages/Playbook";
import { ChaosEngineering } from "./pages/ChaosEngineering";
import { Settings } from "./pages/Settings";

export const router = createHashRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: FleetOverview },
      { path: "workers", Component: Workers },
      { path: "worker/:workerId", Component: WorkerDetail },
      { path: "load-balancer", Component: LoadBalancer },
      { path: "credits-users", Component: CreditsUsers },
      { path: "alerts", Component: AlertsHistory },
      { path: "playbook", Component: Playbook },
      { path: "chaos", Component: ChaosEngineering },
      { path: "settings", Component: Settings },
    ],
  },
]);
