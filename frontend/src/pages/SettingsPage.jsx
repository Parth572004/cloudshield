import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import {
  applyUserIdentity,
  bindClick,
  bindNavigation,
  extractErrorMessage,
  syncCheckboxValue,
  syncInputValue
} from "../utils/ui";
import settingsTemplate from "../../../CloudShield frontend/settings/code.html?raw";

function describeCloudConnection(user) {
  if (!user?.cloudConnected || !user?.cloudProvider) {
    return "No cloud connected yet.";
  }

  if (user.cloudProvider === "aws") {
    return `Connected to AWS${user.cloudConfigSummary?.region ? ` in ${user.cloudConfigSummary.region}` : ""}.`;
  }

  if (user.cloudProvider === "gcp") {
    return `Connected to GCP${user.cloudConfigSummary?.projectId ? ` project ${user.cloudConfigSummary.projectId}` : ""}.`;
  }

  return `Connected to Azure${user.cloudConfigSummary?.subscriptionId ? ` subscription ${user.cloudConfigSummary.subscriptionId}` : ""}.`;
}

function buildForm(settings, user) {
  return {
    fullName: user?.name || "",
    email: user?.email || "",
    autoHealEnabled: settings?.autoHealEnabled ?? true,
    realTimeAlerting: settings?.realTimeAlerting ?? true,
    extendedAuditLogs: settings?.extendedAuditLogs ?? false,
    compactView: false,
    cloudProvider: user?.cloudProvider || settings?.selectedCloudProvider || "gcp",
    cloudConnected: Boolean(user?.cloudConnected),
    cloudStatusText: describeCloudConnection(user),
    awsAccessKey: "",
    awsSecretKey: "",
    awsRegion: "",
    gcpServiceAccountJson: "",
    gcpFileName: "",
    azureTenantId: "",
    azureClientId: "",
    azureClientSecret: "",
    azureSubscriptionId: ""
  };
}

function syncTextareaValue(input, value) {
  if (!input || document.activeElement === input) {
    return;
  }

  input.value = value ?? "";
}

function syncSelectValue(input, value) {
  if (!input || document.activeElement === input) {
    return;
  }

  input.value = value ?? "";
}

function toggleProviderPanels(container, provider) {
  container.querySelectorAll("[data-settings-provider-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.getAttribute("data-settings-provider-panel") !== provider);
  });
}

function buildCloudUpdatePayload(form) {
  const hasValue = (value) => String(value || "").trim().length > 0;

  if (form.cloudProvider === "aws") {
    if (!hasValue(form.awsAccessKey) && !hasValue(form.awsSecretKey) && !hasValue(form.awsRegion)) {
      return null;
    }

    return {
      cloudProvider: "aws",
      cloudConfig: {
        accessKey: form.awsAccessKey,
        secretKey: form.awsSecretKey,
        region: form.awsRegion
      }
    };
  }

  if (form.cloudProvider === "gcp") {
    if (!hasValue(form.gcpServiceAccountJson)) {
      return null;
    }

    let serviceAccountJson = null;

    try {
      serviceAccountJson = JSON.parse(form.gcpServiceAccountJson);
    } catch (error) {
      throw new Error("Service Account JSON must be valid JSON.");
    }

    return {
      cloudProvider: "gcp",
      cloudConfig: {
        serviceAccountJson
      }
    };
  }

  if (
    !hasValue(form.azureTenantId) &&
    !hasValue(form.azureClientId) &&
    !hasValue(form.azureClientSecret) &&
    !hasValue(form.azureSubscriptionId)
  ) {
    return null;
  }

  return {
    cloudProvider: "azure",
    cloudConfig: {
      tenantId: form.azureTenantId,
      clientId: form.azureClientId,
      clientSecret: form.azureClientSecret,
      subscriptionId: form.azureSubscriptionId
    }
  };
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { logout, setSession, token, user } = useAuth();
  const containerRef = useRef(null);
  const formRef = useRef(buildForm(null, user));
  const savedFormRef = useRef(buildForm(null, user));
  const savingRef = useRef(false);
  const [form, setForm] = useState(buildForm(null, user));
  const [savedForm, setSavedForm] = useState(buildForm(null, user));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get("/settings")
      .then((response) => {
        const nextForm = buildForm(response.data.settings, response.data.user || user);
        setForm(nextForm);
        setSavedForm(nextForm);
      })
      .catch((error) => {
        window.alert(extractErrorMessage(error));
      });
  }, [user]);

  useEffect(() => {
    formRef.current = form;
    savedFormRef.current = savedForm;
    savingRef.current = saving;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyUserIdentity(container, {
      name: form.fullName,
      email: form.email
    });

    const editableTextInputs = container.querySelectorAll('input[type="text"], input[type="email"]');
    const nameInput = editableTextInputs[0];
    const emailInput = editableTextInputs[1];
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    const saveButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Save Parameters") || button.textContent.includes("Saving...")
    );

    syncInputValue(nameInput, form.fullName);
    syncInputValue(emailInput, form.email);
    syncCheckboxValue(checkboxes[0], form.autoHealEnabled);
    syncCheckboxValue(checkboxes[1], form.realTimeAlerting);
    syncCheckboxValue(checkboxes[2], form.extendedAuditLogs);
    syncCheckboxValue(checkboxes[3], form.compactView);
    syncSelectValue(container.querySelector("#settingsCloudProvider"), form.cloudProvider);
    syncInputValue(container.querySelector("#settingsAwsAccessKey"), form.awsAccessKey);
    syncInputValue(container.querySelector("#settingsAwsSecretKey"), form.awsSecretKey);
    syncInputValue(container.querySelector("#settingsAwsRegion"), form.awsRegion);
    syncTextareaValue(container.querySelector("#settingsGcpServiceAccountJson"), form.gcpServiceAccountJson);
    syncInputValue(container.querySelector("#settingsGcpFileName"), form.gcpFileName);
    syncInputValue(container.querySelector("#settingsAzureTenantId"), form.azureTenantId);
    syncInputValue(container.querySelector("#settingsAzureClientId"), form.azureClientId);
    syncInputValue(container.querySelector("#settingsAzureClientSecret"), form.azureClientSecret);
    syncInputValue(container.querySelector("#settingsAzureSubscriptionId"), form.azureSubscriptionId);
    toggleProviderPanels(container, form.cloudProvider);

    const cloudStatus = container.querySelector("#cloudSettingsStatus");

    if (cloudStatus) {
      cloudStatus.textContent = form.cloudStatusText;
    }

    if (saveButton) {
      saveButton.textContent = saving ? "Saving..." : "Save Parameters";
    }
  }, [form, savedForm, saving]);

  async function saveSettings() {
    setSaving(true);

    try {
      const payload = {
        autoHealEnabled: formRef.current.autoHealEnabled,
        realTimeAlerting: formRef.current.realTimeAlerting,
        extendedAuditLogs: formRef.current.extendedAuditLogs
      };
      const cloudUpdate = buildCloudUpdatePayload(formRef.current);
      const providerChanged = formRef.current.cloudProvider !== savedFormRef.current.cloudProvider;

      if (providerChanged && !cloudUpdate) {
        throw new Error("Enter credentials for the selected provider before saving.");
      }

      if (cloudUpdate) {
        Object.assign(payload, cloudUpdate);
      }

      const response = await apiClient.put("/settings", payload);
      const nextUser = response.data.user
        ? {
            ...response.data.user,
            name: formRef.current.fullName,
            email: formRef.current.email
          }
        : {
            ...user,
            name: formRef.current.fullName,
            email: formRef.current.email
          };

      setSession({
        token,
        user: nextUser
      });

      const nextForm = buildForm(response.data.settings, nextUser);
      setForm(nextForm);
      setSavedForm(nextForm);
      window.alert(cloudUpdate ? "Settings and cloud credentials updated." : "Settings saved.");
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setSaving(false);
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

    const editableTextInputs = container.querySelectorAll('input[type="text"], input[type="email"]');
    const nameInput = editableTextInputs[0];
    const emailInput = editableTextInputs[1];
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    const discardButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Discard Changes")
    );
    const saveButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Save Parameters")
    );
    const subscriptionButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Manage Subscription")
    );
    const deleteButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Delete Account")
    );
    const lightModeButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Light")
    );
    const gcpUploadButton = container.querySelector("#settingsGcpUploadButton");
    const gcpFileInput = container.querySelector("#settingsGcpServiceAccountFile");

    const bindInput = (selectorOrElement, key, valueKey = "value") => {
      const input =
        typeof selectorOrElement === "string" ? container.querySelector(selectorOrElement) : selectorOrElement;

      if (!input) {
        return;
      }

      const listener = (event) => {
        setForm((current) => ({
          ...current,
          [key]: event.target[valueKey]
        }));
      };

      const eventName = valueKey === "checked" ? "change" : input.tagName === "SELECT" ? "change" : "input";
      input.addEventListener(eventName, listener);
      cleanups.push(() => input.removeEventListener(eventName, listener));
    };

    bindInput(nameInput, "fullName");
    bindInput(emailInput, "email");
    bindInput(checkboxes[0], "autoHealEnabled", "checked");
    bindInput(checkboxes[1], "realTimeAlerting", "checked");
    bindInput(checkboxes[2], "extendedAuditLogs", "checked");
    bindInput(checkboxes[3], "compactView", "checked");
    bindInput("#settingsCloudProvider", "cloudProvider");
    bindInput("#settingsAwsAccessKey", "awsAccessKey");
    bindInput("#settingsAwsSecretKey", "awsSecretKey");
    bindInput("#settingsAwsRegion", "awsRegion");
    bindInput("#settingsGcpServiceAccountJson", "gcpServiceAccountJson");
    bindInput("#settingsAzureTenantId", "azureTenantId");
    bindInput("#settingsAzureClientId", "azureClientId");
    bindInput("#settingsAzureClientSecret", "azureClientSecret");
    bindInput("#settingsAzureSubscriptionId", "azureSubscriptionId");

    const gcpFileListener = async (event) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      const text = await file.text();
      setForm((current) => ({
        ...current,
        gcpFileName: file.name,
        gcpServiceAccountJson: text
      }));
      event.target.value = "";
    };

    gcpFileInput?.addEventListener("change", gcpFileListener);
    cleanups.push(() => gcpFileInput?.removeEventListener("change", gcpFileListener));

    cleanups.push(
      bindClick(discardButton, () => {
        setForm(savedFormRef.current);
      })
    );
    cleanups.push(
      bindClick(saveButton, () => {
        if (!savingRef.current) {
          saveSettings();
        }
      })
    );
    cleanups.push(bindClick(gcpUploadButton, () => gcpFileInput?.click()));
    cleanups.push(
      bindClick(subscriptionButton, () => {
        window.alert("Subscription management is not part of this demo.");
      })
    );
    cleanups.push(
      bindClick(deleteButton, () => {
        window.alert("Account deletion is disabled in the demo environment.");
      })
    );
    cleanups.push(
      bindClick(lightModeButton, () => {
        window.alert("Light mode is not enabled for this preserved UI demo.");
      })
    );

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={settingsTemplate} onMount={mountPage} />;
}
