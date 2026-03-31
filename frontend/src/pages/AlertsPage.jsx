import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { renderAlerts } from "../utils/renderers";
import {
  applyUserIdentity,
  bindClick,
  bindNavigation,
  extractErrorMessage,
  formatNumber
} from "../utils/ui";
import alertsTemplate from "../../../CloudShield frontend/alerts_incidents/code.html?raw";

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function AlertsPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const alertsRef = useRef([]);
  const [alerts, setAlerts] = useState([]);
  const [session, setSession] = useState(null);
  const sessionRunning = session?.status === "running";

  async function loadAlertsData() {
    const [alertsResponse, sessionResponse] = await Promise.all([
      apiClient.get("/scans/alerts"),
      apiClient.get("/scans/session")
    ]);

    setAlerts(alertsResponse.data.alerts || []);
    setSession(sessionResponse.data.session || null);
  }

  useEffect(() => {
    loadAlertsData().catch((error) => {
      window.alert(extractErrorMessage(error));
    });
  }, []);

  useEffect(() => {
    if (!sessionRunning) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      loadAlertsData().catch(() => {});
    }, 1200);

    return () => window.clearInterval(timer);
  }, [sessionRunning]);

  useEffect(() => {
    alertsRef.current = alerts;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyUserIdentity(container, user);

    const unresolvedCriticalCount = alerts.filter(
      (alert) => alert.severity === "critical" && alert.status !== "resolved"
    ).length;
    const unresolvedWarningCount = alerts.filter(
      (alert) => alert.severity !== "critical" && alert.status !== "resolved"
    ).length;
    const resolvedCount = alerts.filter((alert) => alert.autoHealed || alert.status === "resolved").length;

    const totalThreats = container.querySelector("h3.text-6xl");

    if (totalThreats) {
      totalThreats.textContent = formatNumber(alerts.length);
    }

    const statValues = container.querySelectorAll("p.text-2xl.font-bold");

    if (statValues[0]) {
      statValues[0].textContent = String(unresolvedCriticalCount).padStart(2, "0");
    }

    if (statValues[1]) {
      statValues[1].textContent = String(unresolvedWarningCount).padStart(2, "0");
    }

    if (statValues[2]) {
      statValues[2].textContent = String(resolvedCount).padStart(2, "0");
    }

    const timeline = Array.from(container.querySelectorAll("div.space-y-0")).find((node) =>
      node.textContent.includes("DDoS Mitigation Protocol Engaged")
    );

    if (timeline) {
      if (alerts.length === 0 && !sessionRunning) {
        timeline.innerHTML = `
          <div class="p-12 text-center rounded-2xl bg-surface-container-low border border-dashed border-on-surface-variant/20">
            <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-4">shield_check</span>
            <p class="text-on-surface font-bold">No active threats detected</p>
            <p class="text-xs text-on-surface-variant/60 max-w-xs mx-auto mt-2">
              Your infrastructure is currently showing no policy violations. Run a scan to re-evaluate your security posture.
            </p>
          </div>
        `;
      } else {
        timeline.innerHTML = renderAlerts(alerts);
      }
    }

    const aiNote = Array.from(container.querySelectorAll("p.text-on-surface-variant.leading-relaxed")).find((node) =>
      node.textContent.includes("CloudShield AI has successfully auto-remediated")
    );

    if (aiNote) {
      if (sessionRunning) {
        aiNote.textContent =
          session?.progress?.message ||
          "Live demo scan is still processing. Critical findings will move into resolved as auto-heal completes.";
      } else {
        const remediationRate = alerts.length ? Math.round((resolvedCount / alerts.length) * 100) : 100;
        aiNote.textContent = `CloudShield AI has successfully auto-remediated ${remediationRate}% of recent incidents, keeping your team focused on the highest-risk events.`;
      }
    }

    const olderButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Show older incidents") || button.textContent.includes("Refresh Live Incidents")
    );

    if (olderButton) {
      olderButton.textContent = sessionRunning ? "Refresh Live Incidents" : "Show older incidents";
    }
  }, [alerts, session, sessionRunning, user]);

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

    const filterButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Filter View")
    );
    const exportButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Export Report")
    );
    const olderButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Show older incidents")
    );

    cleanups.push(
      bindClick(filterButton, () => {
        window.alert(`Currently displaying ${alertsRef.current.length} alerts from the latest scan.`);
      })
    );
    cleanups.push(
      bindClick(exportButton, () => downloadJson("cloudshield-alerts.json", alertsRef.current))
    );
    cleanups.push(bindClick(olderButton, loadAlertsData));

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={alertsTemplate} onMount={mountPage} />;
}
