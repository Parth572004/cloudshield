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

function buildForm(settings, user) {
  return {
    fullName: user?.name || "",
    email: user?.email || "",
    autoHealEnabled: settings?.autoHealEnabled ?? true,
    realTimeAlerting: settings?.realTimeAlerting ?? true,
    extendedAuditLogs: settings?.extendedAuditLogs ?? false,
    compactView: false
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
        const nextForm = buildForm(response.data.settings, user);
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

    if (saveButton) {
      saveButton.textContent = saving ? "Saving..." : "Save Parameters";
    }
  }, [form, saving]);

  async function saveSettings() {
    setSaving(true);

    try {
      await apiClient.put("/settings", {
        autoHealEnabled: formRef.current.autoHealEnabled,
        realTimeAlerting: formRef.current.realTimeAlerting,
        extendedAuditLogs: formRef.current.extendedAuditLogs
      });

      setSession({
        token,
        user: {
          ...user,
          name: formRef.current.fullName,
          email: formRef.current.email
        }
      });
      setSavedForm(formRef.current);
      window.alert("Settings saved.");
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

    const bindInput = (input, key, valueKey = "value") => {
      if (!input) {
        return;
      }

      const listener = (event) => {
        setForm((current) => ({
          ...current,
          [key]: event.target[valueKey]
        }));
      };

      const eventName = valueKey === "checked" ? "change" : "input";
      input.addEventListener(eventName, listener);
      cleanups.push(() => input.removeEventListener(eventName, listener));
    };

    bindInput(nameInput, "fullName");
    bindInput(emailInput, "email");
    bindInput(checkboxes[0], "autoHealEnabled", "checked");
    bindInput(checkboxes[1], "realTimeAlerting", "checked");
    bindInput(checkboxes[2], "extendedAuditLogs", "checked");
    bindInput(checkboxes[3], "compactView", "checked");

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