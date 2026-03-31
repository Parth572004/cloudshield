import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { renderTerminalLogs } from "../utils/renderers";
import {
  applyUserIdentity,
  bindClick,
  bindNavigation,
  extractErrorMessage,
  formatNumber,
  syncInputValue
} from "../utils/ui";
import logsTemplate from "../../../CloudShield frontend/auto_heal_logs/code.html?raw";

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function LogsPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const filteredLogsRef = useRef([]);
  const [logs, setLogs] = useState([]);
  const [session, setSession] = useState(null);
  const [filter, setFilter] = useState("");
  const [paused, setPaused] = useState(false);
  const sessionRunning = session?.status === "running";

  const displayLogs = [...logs]
    .filter((log) => `${log.message} ${log.category} ${log.level}`.toLowerCase().includes(filter.toLowerCase()))
    .sort((left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime());

  useEffect(() => {
    filteredLogsRef.current = displayLogs;
  }, [displayLogs]);

  async function loadStreamData() {
    const [logsResponse, sessionResponse] = await Promise.all([
      apiClient.get("/logs?limit=120"),
      apiClient.get("/scans/session")
    ]);

    setLogs(logsResponse.data.logs || []);
    setSession(sessionResponse.data.session || null);
  }

  useEffect(() => {
    loadStreamData().catch((error) => {
      window.alert(extractErrorMessage(error));
    });
  }, []);

  useEffect(() => {
    if (paused) {
      return undefined;
    }

    const intervalMs = sessionRunning ? 1000 : 15000;
    const timer = window.setInterval(() => {
      loadStreamData().catch(() => {});
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [paused, sessionRunning]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyUserIdentity(container, user);
    syncInputValue(container.querySelector('input[placeholder*="Filter logs"]'), filter);

    const healLogs = logs.filter((log) => log.category === "heal" && log.level === "success");
    const errorLogs = logs.filter((log) => log.level === "error").length;
    const successRate = logs.length ? (((logs.length - errorLogs) / logs.length) * 100).toFixed(2) : "100.00";

    const headlineStat = container.querySelector("h3.text-5xl");

    if (headlineStat) {
      headlineStat.textContent = formatNumber(logs.length);
    }

    const headerDescription = Array.from(container.querySelectorAll("p.text-on-surface-variant")).find((node) =>
      node.textContent.includes("Observing real-time corrective actions")
    );

    if (headerDescription) {
      headerDescription.textContent = sessionRunning
        ? session?.progress?.message || "Live demo scan is streaming detections, escalations, and auto-heal output."
        : "Observing real-time corrective actions and autonomous infrastructure stabilization protocols across your global cluster.";
    }

    const systemStatus = Array.from(container.querySelectorAll("span")).find((node) =>
      node.textContent.includes("System Status:")
    );

    if (systemStatus) {
      systemStatus.textContent = sessionRunning ? "System Status: Live Demo Running" : "System Status: Operational";
    }

    const statValues = container.querySelectorAll(".grid.grid-cols-2.gap-8.text-right p.text-xl");

    if (statValues[0]) {
      statValues[0].textContent = String(healLogs.length);
    }

    if (statValues[1]) {
      statValues[1].textContent = `${successRate}%`;
    }

    if (statValues[2]) {
      statValues[2].textContent = sessionRunning ? "live" : `${healLogs.length ? "1.2" : "0.8"}s`;
    }

    if (statValues[3]) {
      statValues[3].textContent = `$${(healLogs.length * 0.3).toFixed(1)}k`;
    }

    const targetTitle = Array.from(container.querySelectorAll("h4.text-xl")).find((node) =>
      node.textContent.includes("Kubernetes Ingress")
    );
    const targetMeta = Array.from(container.querySelectorAll("p.text-xs")).find((node) =>
      node.textContent.includes("AWS-US-EAST-1 Cluster")
    );

    if (targetTitle) {
      targetTitle.textContent = sessionRunning ? "Live Demo Session" : "Kubernetes Ingress";
    }

    if (targetMeta) {
      targetMeta.textContent = sessionRunning
        ? `${session?.progress?.phase || "streaming"} • ${session?.status || "running"}`
        : "AWS-US-EAST-1 Cluster";
    }

    const terminalFilename = Array.from(container.querySelectorAll("span.text-xs.font-mono")).find((node) =>
      node.textContent.includes("auto_heal_daemon_v4.2.0.log")
    );

    if (terminalFilename) {
      terminalFilename.textContent = sessionRunning ? "demo_scan_session.live" : "auto_heal_daemon_v4.2.0.log";
    }

    const terminalStatusBadge = Array.from(container.querySelectorAll("span.font-mono")).find((node) =>
      node.textContent.includes("UTC -05:00")
    );

    if (terminalStatusBadge) {
      terminalStatusBadge.textContent = sessionRunning ? "LIVE SESSION" : "ARCHIVE";
    }

    const terminalBody = Array.from(container.querySelectorAll("div.flex-1")).find((node) =>
      node.classList.contains("p-8") && node.classList.contains("font-mono")
    );

    if (terminalBody) {
      if (displayLogs.length === 0) {
        terminalBody.innerHTML = `
          <div class="flex gap-4 group opacity-50">
            <span class="text-on-surface-variant/40 shrink-0 select-none">[${new Date().toLocaleTimeString()}]</span>
            <span class="text-primary font-bold tracking-tight">SYSTEM:</span>
            <span class="text-on-surface/90 italic">Waiting for log stream to initialize...</span>
          </div>
        `;
      } else {
        terminalBody.innerHTML = renderTerminalLogs(displayLogs);
      }

      if (!paused) {
        terminalBody.scrollTop = terminalBody.scrollHeight;
      }
    }

    const lineCountValue = Array.from(container.querySelectorAll("span.text-xs.font-mono")).find((node) =>
      node.textContent.includes("14,892")
    );

    if (lineCountValue) {
      lineCountValue.textContent = formatNumber(displayLogs.length);
    }

    const dataRateValue = Array.from(container.querySelectorAll("span.text-xs.font-mono.text-secondary")).find((node) =>
      node.textContent.includes("4.2 KB/s")
    );

    if (dataRateValue) {
      dataRateValue.textContent = sessionRunning
        ? `${Math.max(3, Math.round(displayLogs.length / 4))}.0 KB/s`
        : `${Math.max(1, Math.round(displayLogs.length / 10))}.0 KB/s`;
    }

    const pauseButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Pause Stream") || button.textContent.includes("Resume Stream")
    );

    if (pauseButton) {
      pauseButton.innerHTML = paused
        ? '<span class="material-symbols-outlined text-lg">play_arrow</span>Resume Stream'
        : '<span class="material-symbols-outlined text-lg">pause</span>Pause Stream';
    }
  }, [displayLogs, filter, logs, paused, session, sessionRunning, user]);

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

    const exportButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Export Archive")
    );
    const pauseButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Pause Stream")
    );
    const filterInput = container.querySelector('input[placeholder*="Filter logs"]');

    const filterListener = (event) => {
      setFilter(event.target.value);
    };

    filterInput?.addEventListener("input", filterListener);
    cleanups.push(() => filterInput?.removeEventListener("input", filterListener));
    cleanups.push(
      bindClick(exportButton, () => downloadJson("cloudshield-logs.json", filteredLogsRef.current))
    );
    cleanups.push(
      bindClick(pauseButton, () => {
        setPaused((current) => !current);
      })
    );

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={logsTemplate} onMount={mountPage} />;
}
