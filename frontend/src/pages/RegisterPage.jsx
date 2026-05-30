import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { bindClick, extractErrorMessage, findByText, syncInputValue } from "../utils/ui";
import registerTemplate from "../../../CloudShield frontend/registration/code.html?raw";

function buildCloudConfig(form) {
  if (form.cloudProvider === "aws") {
    return {
      accessKey: form.awsAccessKey,
      secretKey: form.awsSecretKey,
      region: form.awsRegion
    };
  }

  if (form.cloudProvider === "azure") {
    return {
      tenantId: form.azureTenantId,
      clientId: form.azureClientId,
      clientSecret: form.azureClientSecret,
      subscriptionId: form.azureSubscriptionId
    };
  }

  let serviceAccountJson = form.gcpServiceAccountJson;

  try {
    serviceAccountJson = JSON.parse(form.gcpServiceAccountJson || "{}");
  } catch (error) {
    throw new Error("Service Account JSON must be valid JSON.");
  }

  return {
    serviceAccountJson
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
  container.querySelectorAll("[data-provider-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.getAttribute("data-provider-panel") !== provider);
  });
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const containerRef = useRef(null);
  const submittingRef = useRef(false);
  const formRef = useRef({
    name: "",
    email: "",
    password: "",
    cloudProvider: "gcp",
    awsAccessKey: "",
    awsSecretKey: "",
    awsRegion: "",
    gcpServiceAccountJson: "",
    gcpFileName: "",
    azureTenantId: "",
    azureClientId: "",
    azureClientSecret: "",
    azureSubscriptionId: ""
  });
  const [form, setForm] = useState(formRef.current);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    formRef.current = form;
    submittingRef.current = submitting;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    syncInputValue(container.querySelector("#name"), form.name);
    syncInputValue(container.querySelector("#email"), form.email);
    syncInputValue(container.querySelector("#password"), form.password);
    syncSelectValue(container.querySelector("#cloudProvider"), form.cloudProvider);
    syncInputValue(container.querySelector("#awsAccessKey"), form.awsAccessKey);
    syncInputValue(container.querySelector("#awsSecretKey"), form.awsSecretKey);
    syncInputValue(container.querySelector("#awsRegion"), form.awsRegion);
    syncTextareaValue(container.querySelector("#gcpServiceAccountJson"), form.gcpServiceAccountJson);
    syncInputValue(container.querySelector("#gcpFileName"), form.gcpFileName);
    syncInputValue(container.querySelector("#azureTenantId"), form.azureTenantId);
    syncInputValue(container.querySelector("#azureClientId"), form.azureClientId);
    syncInputValue(container.querySelector("#azureClientSecret"), form.azureClientSecret);
    syncInputValue(container.querySelector("#azureSubscriptionId"), form.azureSubscriptionId);
    toggleProviderPanels(container, form.cloudProvider);

    const submitLabel = container.querySelector('button[type="submit"] span');

    if (submitLabel) {
      submitLabel.textContent = submitting ? "Creating Account..." : "Create Account";
    }
  }, [form, submitting]);

  async function handleSubmit() {
    setSubmitting(true);

    try {
      const payload = {
        name: formRef.current.name,
        email: formRef.current.email,
        password: formRef.current.password,
        cloudProvider: formRef.current.cloudProvider,
        cloudConfig: buildCloudConfig(formRef.current)
      };

      const response = await apiClient.post("/auth/register", payload);
      setSession(response.data);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  function mountPage(container) {
    containerRef.current = container;

    const cleanups = [];
    const formNode = container.querySelector("form");
    const loginLink = findByText(container, "a", "Login");
    const gcpUploadButton = container.querySelector("#gcpUploadButton");
    const gcpServiceAccountFile = container.querySelector("#gcpServiceAccountFile");

    const bindInput = (selector, key, eventName = "input", valueKey = "value") => {
      const input = container.querySelector(selector);

      if (!input) {
        return;
      }

      const listener = (event) => {
        setForm((current) => ({
          ...current,
          [key]: event.target[valueKey]
        }));
      };

      input.addEventListener(eventName, listener);
      cleanups.push(() => input.removeEventListener(eventName, listener));
    };

    bindInput("#name", "name");
    bindInput("#email", "email");
    bindInput("#password", "password");
    bindInput("#cloudProvider", "cloudProvider", "change");
    bindInput("#awsAccessKey", "awsAccessKey");
    bindInput("#awsSecretKey", "awsSecretKey");
    bindInput("#awsRegion", "awsRegion");
    bindInput("#gcpServiceAccountJson", "gcpServiceAccountJson");
    bindInput("#azureTenantId", "azureTenantId");
    bindInput("#azureClientId", "azureClientId");
    bindInput("#azureClientSecret", "azureClientSecret");
    bindInput("#azureSubscriptionId", "azureSubscriptionId");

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

    gcpServiceAccountFile?.addEventListener("change", gcpFileListener);
    cleanups.push(() => gcpServiceAccountFile?.removeEventListener("change", gcpFileListener));

    const formListener = (event) => {
      event.preventDefault();

      if (!submittingRef.current) {
        handleSubmit();
      }
    };

    formNode?.addEventListener("submit", formListener);
    cleanups.push(() => formNode?.removeEventListener("submit", formListener));
    cleanups.push(bindClick(loginLink, () => navigate("/login")));
    cleanups.push(bindClick(gcpUploadButton, () => gcpServiceAccountFile?.click()));

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={registerTemplate} onMount={mountPage} />;
}
