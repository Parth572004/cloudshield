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
  if (policy?.isMarkdown) {
    return JSON.stringify(
      {
        policyName: policy.policyName,
        sourceType: policy.sourceType,
        autoHealThreshold: policy.autoHealThreshold || null,
        parsedRules: policy.parsedRules || [],
        content: policy.content || ""
      },
      null,
      2
    );
  }

  return JSON.stringify(
    {
      policy_name: policy?.policyName,
      resource: policy?.resource,
      condition: policy?.condition,
      action: policy?.action,
      severity: policy?.severity
    },
    null,
    2
  );
}

function buildParsedPreview(response) {
  return JSON.stringify(
    {
      detectedFormat: response.detectedFormat,
      parsedRules: response.parsedRules || []
    },
    null,
    2
  );
}

function buildUploadPanelMarkup() {
  return `
    <div class="col-span-12 bg-surface-container-low rounded-2xl p-8 border border-outline-variant/10" id="cloudshield-policy-upload-panel">
      <div class="flex items-start justify-between gap-6 mb-8">
        <div>
          <h3 class="text-xl font-headline font-bold text-on-surface mb-1">Policy Upload Flow</h3>
          <p class="text-sm text-on-surface-variant">Drop a markdown or JSON file, or paste raw policy text to parse and attach rules to your account.</p>
        </div>
        <span class="px-3 py-1 bg-surface-container-high text-primary text-[10px] font-bold tracking-widest uppercase rounded-full">USER SCOPED</span>
      </div>
      <div class="grid grid-cols-12 gap-6">
        <div class="col-span-12 lg:col-span-5">
          <button class="w-full h-full min-h-[220px] rounded-2xl border border-dashed border-outline-variant/30 bg-surface-container-lowest text-left p-6 transition-all hover:border-primary/30 hover:bg-surface-container-highest/40" id="policyUploadDropzone" type="button">
            <div class="flex flex-col items-start gap-4">
              <div class="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <span class="material-symbols-outlined text-3xl">upload_file</span>
              </div>
              <div>
                <p class="font-bold text-on-surface text-lg">Drag and drop a policy file</p>
                <p class="text-sm text-on-surface-variant mt-2" id="policyUploadFileLabel">Accepts <code>.md</code> and <code>.json</code>. Click to choose a file instead.</p>
              </div>
            </div>
          </button>
          <input accept=".json,application/json,.md,text/markdown" class="hidden" id="policyUploadFileInput" type="file"/>
        </div>
        <div class="col-span-12 lg:col-span-7 space-y-4">
          <div class="space-y-2">
            <label class="text-[10px] font-label font-bold uppercase tracking-widest text-on-surface-variant">Paste Policy Text</label>
            <textarea class="w-full min-h-[220px] bg-[#11111A] rounded-2xl p-5 border border-outline-variant/20 text-on-surface font-mono text-sm outline-none focus:border-primary/30 resize-y" id="policyUploadTextarea" placeholder='{"policy_name":"No Public Bucket","resource":"storage","condition":{"public":true},"action":"make_private","severity":"critical"}'></textarea>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button class="px-5 py-3 bg-primary-container text-on-primary-container rounded-xl font-headline font-bold text-sm" id="policyUploadSubmit" type="button">Parse &amp; Save Policy</button>
            <button class="px-5 py-3 bg-surface-container-high text-on-surface rounded-xl font-bold text-sm" id="policyUploadClear" type="button">Clear Draft</button>
            <span class="text-xs text-on-surface-variant" id="policyUploadStatus">Waiting for a file or pasted text.</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

export default function PoliciesPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const containerRef = useRef(null);
  const previewRef = useRef("");
  const policiesRef = useRef([]);
  const [policies, setPolicies] = useState([]);
  const [overview, setOverview] = useState(null);
  const [previewText, setPreviewText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftFileName, setDraftFileName] = useState("");
  const [uploadNotice, setUploadNotice] = useState({
    type: "idle",
    text: "Waiting for a file or pasted text."
  });
  const [dragActive, setDragActive] = useState(false);

  async function loadData(nextPreviewText) {
    const [policyResponse, dashboardResponse] = await Promise.all([
      apiClient.get("/policies"),
      apiClient.get("/dashboard/overview")
    ]);
    const nextPolicies = policyResponse.data.policies || [];
    setPolicies(nextPolicies);
    setOverview(dashboardResponse.data.overview);
    setPreviewText((current) => nextPreviewText || current || (nextPolicies[0] ? toPolicyPreview(nextPolicies[0]) : ""));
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
      enforcedLabel.textContent = `${policies.length} attached to your CloudShield account`;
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

    const draftLabel = container.querySelector("#policyUploadFileLabel");
    const draftTextarea = container.querySelector("#policyUploadTextarea");
    const draftStatus = container.querySelector("#policyUploadStatus");
    const draftSubmit = container.querySelector("#policyUploadSubmit");
    const draftDropzone = container.querySelector("#policyUploadDropzone");
    const draftHeader = Array.from(container.querySelectorAll("span.text-xs.font-mono")).find((node) =>
      node.textContent.includes("iam_enforcement.rego")
    );
    const uploadButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Upload Policy") || button.textContent.includes("Uploading...")
    );

    if (draftLabel) {
      draftLabel.innerHTML = draftFileName
        ? `Ready to parse <strong>${draftFileName}</strong>.`
        : "Accepts <code>.md</code> and <code>.json</code>. Click to choose a file instead.";
    }

    if (draftTextarea && document.activeElement !== draftTextarea) {
      draftTextarea.value = draftText;
    }

    if (draftStatus) {
      draftStatus.textContent = uploadNotice.text;
      draftStatus.className = `text-xs ${
        uploadNotice.type === "success"
          ? "text-primary"
          : uploadNotice.type === "error"
            ? "text-error"
            : "text-on-surface-variant"
      }`;
    }

    if (draftSubmit) {
      draftSubmit.textContent = uploading ? "Uploading..." : "Parse & Save Policy";
    }

    if (draftDropzone) {
      draftDropzone.className = `w-full h-full min-h-[220px] rounded-2xl border border-dashed ${
        dragActive ? "border-primary bg-primary/5" : "border-outline-variant/30 bg-surface-container-lowest"
      } text-left p-6 transition-all hover:border-primary/30 hover:bg-surface-container-highest/40`;
    }

    if (draftHeader) {
      draftHeader.textContent = draftFileName || "policy_rules.preview";
    }

    if (uploadButton) {
      uploadButton.innerHTML = uploading
        ? '<span class="material-symbols-outlined" style="font-variation-settings: \'FILL\' 1;">upload_file</span>Uploading...'
        : '<span class="material-symbols-outlined" style="font-variation-settings: \'FILL\' 1;">upload_file</span>Upload Policy';
    }
  }, [draftFileName, draftText, dragActive, overview, policies, previewText, uploadNotice, uploading, user]);

  async function setDraftFromFile(file) {
    const text = await file.text();
    setDraftFileName(file.name);
    setDraftText(text);
    setUploadNotice({
      type: "idle",
      text: `Loaded ${file.name}. Review or edit the parsed source before uploading.`
    });
  }

  async function submitPolicyUpload() {
    if (!draftText.trim()) {
      setUploadNotice({
        type: "error",
        text: "Paste policy text or drop a .md/.json file first."
      });
      return;
    }

    setUploading(true);

    try {
      const payload = draftFileName
        ? {
            fileName: draftFileName,
            fileContent: draftText,
            policyName: draftFileName
          }
        : {
            rawText: draftText,
            policyName: "Pasted Policy"
          };

      const response = await apiClient.post("/policy/upload", payload);
      const parsedPreview = buildParsedPreview(response.data);

      setPreviewText(parsedPreview);
      setUploadNotice({
        type: "success",
        text: response.data.message || "Policy uploaded successfully."
      });
      setDraftFileName("");
      setDraftText("");
      await loadData(parsedPreview);
    } catch (error) {
      setUploadNotice({
        type: "error",
        text: extractErrorMessage(error)
      });
    } finally {
      setUploading(false);
    }
  }

  function mountPage(container) {
    containerRef.current = container;
    applyUserIdentity(container, user);

    const grid = container.querySelector(".grid.grid-cols-12.gap-8");
    const previewBlock = grid
      ? Array.from(grid.children).find((node) => node.className.includes("bg-[#11111A]"))
      : null;

    if (grid && !container.querySelector("#cloudshield-policy-upload-panel")) {
      const uploadPanel = document.createElement("div");
      uploadPanel.innerHTML = buildUploadPanelMarkup();
      grid.insertBefore(uploadPanel.firstElementChild, previewBlock);
    }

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
    const uploadSubmitButton = container.querySelector("#policyUploadSubmit");
    const uploadClearButton = container.querySelector("#policyUploadClear");
    const uploadDropzone = container.querySelector("#policyUploadDropzone");
    const uploadFileInput = container.querySelector("#policyUploadFileInput");
    const uploadTextarea = container.querySelector("#policyUploadTextarea");

    const uploadFileListener = async (event) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      await setDraftFromFile(file);
      event.target.value = "";
    };

    const uploadTextareaListener = (event) => {
      setDraftText(event.target.value);
      setUploadNotice({
        type: "idle",
        text: "Draft updated. Parse and save when ready."
      });
    };

    const dragOverListener = (event) => {
      event.preventDefault();
      setDragActive(true);
    };

    const dragLeaveListener = (event) => {
      event.preventDefault();
      setDragActive(false);
    };

    const dropListener = async (event) => {
      event.preventDefault();
      setDragActive(false);

      const file = event.dataTransfer.files?.[0];

      if (!file) {
        return;
      }

      await setDraftFromFile(file);
    };

    uploadFileInput?.addEventListener("change", uploadFileListener);
    uploadTextarea?.addEventListener("input", uploadTextareaListener);
    uploadDropzone?.addEventListener("dragover", dragOverListener);
    uploadDropzone?.addEventListener("dragleave", dragLeaveListener);
    uploadDropzone?.addEventListener("drop", dropListener);

    cleanups.push(() => uploadFileInput?.removeEventListener("change", uploadFileListener));
    cleanups.push(() => uploadTextarea?.removeEventListener("input", uploadTextareaListener));
    cleanups.push(() => uploadDropzone?.removeEventListener("dragover", dragOverListener));
    cleanups.push(() => uploadDropzone?.removeEventListener("dragleave", dragLeaveListener));
    cleanups.push(() => uploadDropzone?.removeEventListener("drop", dropListener));

    cleanups.push(bindClick(uploadButton, () => uploadFileInput?.click()));
    cleanups.push(bindClick(uploadDropzone, () => uploadFileInput?.click()));
    cleanups.push(bindClick(uploadSubmitButton, submitPolicyUpload));
    cleanups.push(
      bindClick(uploadClearButton, () => {
        setDraftFileName("");
        setDraftText("");
        setUploadNotice({
          type: "idle",
          text: "Draft cleared."
        });
      })
    );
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

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={policiesTemplate} onMount={mountPage} />;
}
