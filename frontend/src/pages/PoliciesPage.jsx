import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { renderPolicyCards } from "../utils/renderers";
import {
  applyUserIdentity,
  bindClick,
  bindNavigation,
  extractErrorMessage
} from "../utils/ui";
import policiesTemplate from "../../../CloudShield frontend/policy_management/code.html?raw";

function toPolicyPreview(policy) {
  return JSON.stringify(
    {
      policy_name: policy.policyName,
      resource: policy.resource,
      condition: policy.condition,
      action: policy.action,
      severity: policy.severity
    },
    null,
    2
  );
}

export default function PoliciesPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const fileInputRef = useRef(null);
  const policiesRef = useRef([]);
  const previewRef = useRef("");
  const [policies, setPolicies] = useState([]);
  const [overview, setOverview] = useState(null);
  const [previewText, setPreviewText] = useState("");
  const [uploading, setUploading] = useState(false);

  async function loadData() {
    const [policyResponse, dashboardResponse] = await Promise.all([
      apiClient.get("/policies"),
      apiClient.get("/dashboard/overview")
    ]);
    const nextPolicies = policyResponse.data.policies || [];
    setPolicies(nextPolicies);
    setOverview(dashboardResponse.data.overview);
    setPreviewText((current) => current || (nextPolicies[0] ? toPolicyPreview(nextPolicies[0]) : ""));
  }

  useEffect(() => {
    loadData().catch((error) => {
      window.alert(extractErrorMessage(error));
    });
  }, []);

  useEffect(() => {
    policiesRef.current = policies;
    previewRef.current = previewText;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyUserIdentity(container, user);

    const policyList = Array.from(container.querySelectorAll("div.space-y-4")).find((node) =>
      node.textContent.includes("IAM-Least-Privilege-V2")
    );

    if (policyList) {
      policyList.innerHTML = renderPolicyCards(policies);
    }

    const enforcedLabel = Array.from(container.querySelectorAll("p.text-sm.text-on-surface-variant")).find((node) =>
      node.textContent.includes("enforced in production cluster")
    );

    if (enforcedLabel) {
      enforcedLabel.textContent = `${policies.length} enforced in production cluster`;
    }

    const scoreRow = Array.from(container.querySelectorAll("div.flex.justify-between.text-xs")).find((node) =>
      node.textContent.includes("Global Compliance Score")
    );

    if (scoreRow && overview) {
      const scoreValue = scoreRow.querySelector("span.text-on-surface.font-bold");
      const scoreBar = scoreRow.nextElementSibling?.querySelector("div");

      if (scoreValue) {
        scoreValue.textContent = `${overview.complianceScore}%`;
      }

      if (scoreBar) {
        scoreBar.style.width = `${overview.complianceScore}%`;
      }
    }

    const summaryCards = container.querySelectorAll(
      "div.p-4.bg-surface-container-lowest.rounded-xl.text-center p.text-2xl"
    );

    if (summaryCards[0] && overview) {
      summaryCards[0].textContent = String(overview.resourcesScanned);
    }

    if (summaryCards[1] && overview) {
      summaryCards[1].textContent = String(overview.criticalThreats);
    }

    const previewBlock = container.querySelector("pre");

    if (previewBlock) {
      previewBlock.textContent = previewText;
    }

    const uploadButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Upload Policy")
    );

    if (uploadButton) {
      uploadButton.innerHTML = uploading
        ? '<span class="material-symbols-outlined" style="font-variation-settings: \'FILL\' 1;">upload_file</span>Uploading...'
        : '<span class="material-symbols-outlined" style="font-variation-settings: \'FILL\' 1;">upload_file</span>Upload Policy';
    }
  }, [overview, policies, previewText, uploading, user]);

  async function uploadPolicy(payload) {
    setUploading(true);

    try {
      await apiClient.post("/policies", payload);
      setPreviewText(JSON.stringify(payload, null, 2));
      await loadData();
      window.alert("Policy uploaded successfully.");
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setUploading(false);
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

    const uploadButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Upload Policy")
    );
    const copyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.querySelector(".material-symbols-outlined")?.textContent.trim() === "content_copy"
    );
    const revertButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("REVERT")
    );
    const promptButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Launch Prompt")
    );

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,application/json,.md,text/markdown";
    fileInput.style.display = "none";

    const fileListener = async (event) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      try {
        const text = await file.text();
        if (file.name.endsWith(".md")) {
          await uploadPolicy({
            policyName: file.name,
            content: text,
            isMarkdown: true
          });
        } else {
          const parsed = JSON.parse(text);
          await uploadPolicy(Array.isArray(parsed) ? parsed[0] : parsed);
        }
      } catch (error) {
        window.alert(`Invalid policy file. ${extractErrorMessage(error)}`);
      } finally {
        fileInput.value = "";
      }
    };

    fileInput.addEventListener("change", fileListener);
    document.body.appendChild(fileInput);
    fileInputRef.current = fileInput;

    cleanups.push(bindClick(uploadButton, () => fileInput.click()));
    cleanups.push(
      bindClick(copyButton, async () => {
        await navigator.clipboard.writeText(previewRef.current);
      })
    );
    cleanups.push(
      bindClick(revertButton, () => {
        if (policiesRef.current[0]) {
          setPreviewText(toPolicyPreview(policiesRef.current[0]));
        }
      })
    );
    cleanups.push(
      bindClick(promptButton, () => {
        window.alert("AI policy generation is not enabled in this demo.");
      })
    );

    cleanups.push(() => {
      fileInput.removeEventListener("change", fileListener);
      fileInput.remove();
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
      fileInputRef.current = null;
    };
  }

  return <PageTemplate rawHtml={policiesTemplate} onMount={mountPage} />;
}
