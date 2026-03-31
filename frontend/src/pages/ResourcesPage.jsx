import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { renderResourceRows } from "../utils/renderers";
import {
  applyUserIdentity,
  bindClick,
  bindNavigation,
  escapeHtml,
  extractErrorMessage,
  formatNumber,
  syncInputValue
} from "../utils/ui";
import resourcesTemplate from "../../../CloudShield frontend/resource_monitoring/code.html?raw";

export default function ResourcesPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const filteredResourcesRef = useRef([]);
  const [resources, setResources] = useState([]);
  const [session, setSession] = useState(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionRunning = session?.status === "running";

  const filteredResources = resources.filter((resource) =>
    [resource.name, resource.region, resource.activityLabel]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  useEffect(() => {
    filteredResourcesRef.current = filteredResources;
  }, [filteredResources]);

  async function loadResourcesData() {
    const [resourcesResponse, sessionResponse] = await Promise.all([
      apiClient.get("/scans/resources"),
      apiClient.get("/scans/session")
    ]);

    setResources(resourcesResponse.data.resources || []);
    setSession(sessionResponse.data.session || null);
  }

  useEffect(() => {
    loadResourcesData().catch((error) => {
      window.alert(extractErrorMessage(error));
    });
  }, []);

  useEffect(() => {
    if (!sessionRunning) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      loadResourcesData().catch(() => {});
    }, 1200);

    return () => window.clearInterval(timer);
  }, [sessionRunning]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyUserIdentity(container, user);
    syncInputValue(container.querySelector('input[placeholder*="Search resources"]'), query);

    const secureCount = filteredResources.filter((resource) => resource.status === "secure").length;
    const warningCount = filteredResources.filter((resource) => resource.status === "warning").length;
    const criticalCount = filteredResources.filter((resource) => resource.status === "critical").length;
    const compliance = filteredResources.length
      ? `${Math.round((secureCount / filteredResources.length) * 100)}%`
      : "100%";

    const summaryValues = Array.from(container.querySelectorAll(".grid.grid-cols-3 .text-4xl, .grid.grid-cols-3 .text-error"));

    if (summaryValues[0]) {
      summaryValues[0].textContent = compliance;
    }

    if (summaryValues[1]) {
      summaryValues[1].textContent = String(warningCount);
    }

    if (summaryValues[2]) {
      summaryValues[2].textContent = String(criticalCount);
    }

    const distributionNote = Array.from(container.querySelectorAll("p.text-sm")).find((node) =>
      node.textContent.includes("predominantly hosted")
    );

    if (distributionNote) {
      distributionNote.textContent = sessionRunning
        ? session?.progress?.message || "Live demo scan is updating the resource inventory."
        : `Your infrastructure is predominantly hosted on GCP (${filteredResources.length ? 100 : 0}%).`;
    }

    const rowsContainer = Array.from(container.querySelectorAll("div.space-y-4")).find((node) =>
      node.textContent.includes("prod-db-cluster-01")
    );

    if (rowsContainer) {
      if (filteredResources.length === 0 && !sessionRunning) {
        rowsContainer.innerHTML = `
          <div class="p-12 text-center rounded-2xl bg-surface-container-low border border-dashed border-on-surface-variant/20">
            <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-4">cloud_off</span>
            <p class="text-on-surface font-bold">No resources connected</p>
            <p class="text-xs text-on-surface-variant/60 max-w-xs mx-auto mt-2">
              Connect your Google Cloud project to begin monitoring your storage buckets and identifying security risks.
            </p>
            <button class="mt-6 px-6 py-2 bg-primary text-on-primary rounded-full text-xs font-bold hover:opacity-90 transition-all" data-action="onboard">CONNECT CLOUD</button>
          </div>
        `;
        const connectBtn = rowsContainer.querySelector('button[data-action="onboard"]');
        if (connectBtn) {
          connectBtn.onclick = () => navigate("/onboarding");
        }
      } else {
        rowsContainer.innerHTML = renderResourceRows(filteredResources);
      }
    }

    const footerHint = Array.from(container.querySelectorAll("p.text-on-surface-variant\\/40")).find((node) =>
      node.textContent.includes("End of results")
    );

    if (footerHint) {
      footerHint.textContent = `End of results • Showing ${formatNumber(filteredResources.length)} of ${formatNumber(resources.length)} Resources`;
    }

    const provisionButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Provision Resource") || button.textContent.includes("Running Scan")
    );

    if (provisionButton) {
      const provisionLabel = provisionButton.querySelector("span:last-child");
      if (provisionLabel) {
        provisionLabel.textContent = loading || sessionRunning ? "Running Scan..." : "Provision Resource";
      }
      provisionButton.title = sessionRunning ? "Open live demo logs" : "Start live resource scan";
    }
  }, [filteredResources, loading, query, resources.length, session, sessionRunning, user]);

  async function refreshResources() {
    if (sessionRunning) {
      navigate("/logs");
      return;
    }

    setLoading(true);

    try {
      const response = await apiClient.post("/scans/simulate");
      setSession(response.data.session || null);

      if (response.data.session?.status === "running") {
        navigate("/logs");
        return;
      }

      await loadResourcesData();
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setLoading(false);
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

    const searchInput = container.querySelector('input[placeholder*="Search resources"]');
    const provisionButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Provision Resource")
    );
    const filtersButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Filters")
    );

    const searchListener = (event) => {
      setQuery(event.target.value);
    };

    searchInput?.addEventListener("input", searchListener);
    cleanups.push(() => searchInput?.removeEventListener("input", searchListener));
    cleanups.push(bindClick(provisionButton, refreshResources));
    cleanups.push(
      bindClick(filtersButton, () => {
        window.alert(
          `Showing ${escapeHtml(String(filteredResourcesRef.current.length))} matching resources.`
        );
      })
    );

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={resourcesTemplate} onMount={mountPage} />;
}
