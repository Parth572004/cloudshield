import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { renderRecentActivity } from "../utils/renderers";
import { applyUserIdentity, bindClick, bindNavigation, extractErrorMessage } from "../utils/ui";
import dashboardTemplate from "../../../CloudShield frontend/dashboard/code.html?raw";

function providerBadge(user) {
  if (!user?.cloudConnected || !user?.cloudProvider) {
    return {
      label: "No Cloud Connected",
      className: "bg-error-container/20 text-error border border-error/20"
    };
  }

  if (user.cloudProvider === "aws") {
    return {
      label: "AWS Connected",
      className: "bg-[#FF9900]/10 text-[#FF9900] border border-[#FF9900]/20"
    };
  }

  if (user.cloudProvider === "azure") {
    return {
      label: "Azure Connected",
      className: "bg-[#0078D4]/10 text-[#0078D4] border border-[#0078D4]/20"
    };
  }

  return {
    label: "GCP Connected",
    className: "bg-[#4285F4]/10 text-[#4285F4] border border-[#4285F4]/20"
  };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const [overview, setOverview] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [violations, setViolations] = useState([]);
  const [session, setSession] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);
  const sessionRunning = session?.status === "running";
  const cloudConnected = Boolean(user?.cloudConnected) || user?.accountType === "demo";

  // Request notification permission on mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  async function loadDashboardState() {
    const [overviewResponse, sessionResponse] = await Promise.all([
      apiClient.get("/dashboard/overview"),
      apiClient.get("/scans/session")
    ]);

    const nextOverview = overviewResponse.data.overview;
    const nextSession = sessionResponse.data.session || null;

    // Trigger native notification if a new critical threat is found
    if (
      nextOverview.criticalThreats > (overview?.criticalThreats || 0) &&
      Notification.permission === "granted"
    ) {
      new Notification("🚨 CloudShield Critical Alert", {
        body: `A new critical vulnerability was detected. Auto-heal is engaging.`,
        icon: "/favicon.ico"
      });
    }

    setOverview(nextOverview);
    setRecentLogs(overviewResponse.data.recentLogs || []);
    setViolations(overviewResponse.data.latestViolations || []);
    setSession(nextSession);
  }

  useEffect(() => {
    loadDashboardState().catch((error) => {
      window.alert(extractErrorMessage(error));
    });
  }, []);

  useEffect(() => {
    if (!sessionRunning) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      loadDashboardState().catch(() => {});
    }, 1200);

    return () => window.clearInterval(timer);
  }, [sessionRunning]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container || !overview) {
      return;
    }

    applyUserIdentity(container, user);

    const metrics = Array.from(container.querySelectorAll("section.grid h3"));

    if (metrics[0]) {
      metrics[0].textContent = String(overview.resourcesScanned);
    }

    if (metrics[1]) {
      metrics[1].textContent = String(overview.activeThreats).padStart(2, "0");
    }

    if (metrics[2]) {
      metrics[2].textContent = String(overview.autoHealedActions);
    }

    const statusPill = container.querySelector("section.mb-12 .font-label.text-xs");
    const statusContainer = statusPill?.parentElement;
    const badge = providerBadge(user);

    if (statusContainer) {
      let providerPill = container.querySelector("#dashboard-provider-badge");

      if (!providerPill) {
        providerPill = document.createElement("span");
        providerPill.id = "dashboard-provider-badge";
        statusContainer.appendChild(providerPill);
      }

      providerPill.className = `font-label text-xs uppercase tracking-widest font-bold px-3 py-2 rounded-full inline-flex items-center ${badge.className}`;
      providerPill.textContent = badge.label;
    }

    if (statusPill) {
      statusPill.textContent = !cloudConnected
        ? "SYSTEM STATUS: CONNECT CLOUD"
        : sessionRunning
          ? "SYSTEM STATUS: LIVE DEMO SESSION"
          : `SYSTEM STATUS: ${overview.mode === "demo" ? "DEMO MODE" : overview.systemStatus.toUpperCase()}`;
    }

    const pipelineNote = Array.from(container.querySelectorAll("p.text-xs.text-on-surface-variant")).find((node) =>
      node.textContent.includes("Scanner detected misconfigured")
    );

    if (pipelineNote) {
      pipelineNote.textContent = !cloudConnected
        ? "Connect AWS, GCP, or Azure credentials to start policy-aware scans and auto-heal workflows."
        : sessionRunning
          ? session?.progress?.message || "Demo scanner is profiling resources and streaming alerts."
          : violations[0]
            ? `${violations[0].description}. ${violations[0].autoHealed ? "Auto-heal completed." : "Awaiting manual review."}`
            : "No active policy violations detected in the latest scan.";
    }

    const activityColumn = Array.from(container.querySelectorAll("div.space-y-6")).find((node) =>
      node.textContent.includes("Policy Update Applied")
    );

    if (activityColumn) {
      activityColumn.innerHTML = renderRecentActivity(recentLogs.slice(0, 5));
    }

    const quickScanButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("QUICK SCAN") ||
      button.textContent.includes("SCAN RUNNING") ||
      button.textContent.includes("OPEN SETTINGS")
    );
    const reportButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("GENERATE REPORT") || button.textContent.includes("CONNECT CLOUD")
    );

    if (quickScanButton) {
      quickScanButton.textContent = !cloudConnected
        ? "OPEN SETTINGS"
        : sessionRunning || scanLoading
          ? "SCAN RUNNING..."
          : "QUICK SCAN";
      quickScanButton.title = !cloudConnected
        ? "Connect a cloud provider before scanning"
        : sessionRunning
          ? "Open live demo logs"
          : "Start live demo scan";
    }

    if (reportButton) {
      reportButton.textContent = cloudConnected ? "GENERATE REPORT" : "CONNECT CLOUD";
    }

    const viewLogsButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("VIEW ALL LOGS")
    );

    if (viewLogsButton) {
      viewLogsButton.textContent = sessionRunning ? "WATCH LIVE LOGS" : "VIEW ALL LOGS";
    }
  }, [overview, recentLogs, scanLoading, session, sessionRunning, user, violations]);

  async function runScan() {
    if (!cloudConnected) {
      navigate("/settings");
      return;
    }

    if (sessionRunning) {
      navigate("/logs");
      return;
    }

    setScanLoading(true);

    try {
      const response = await apiClient.post("/scans/simulate");
      setSession(response.data.session || null);

      if (response.data.session?.status === "running") {
        navigate("/logs");
        return;
      }

      await loadDashboardState();
      navigate("/logs");
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setScanLoading(false);
    }
  }

  function mountPage(container) {
    containerRef.current = container;
    applyUserIdentity(container, user);

    const cleanups = [];
    cleanups.push(
      bindNavigation(container, navigate, () => {
        logout();
        navigate("/login", { replace: true });
      })
    );

    const quickScanButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("QUICK SCAN")
    );
    const reportButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("GENERATE REPORT")
    );
    const viewLogsButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("VIEW ALL LOGS")
    );
    const fabButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.querySelector(".material-symbols-outlined")?.textContent === "add"
    );

    cleanups.push(bindClick(quickScanButton, runScan));
    cleanups.push(bindClick(reportButton, () => navigate(cloudConnected ? "/logs" : "/settings")));
    cleanups.push(bindClick(viewLogsButton, () => navigate("/logs")));
    cleanups.push(bindClick(fabButton, () => navigate("/policies")));

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={dashboardTemplate} onMount={mountPage} />;
}
