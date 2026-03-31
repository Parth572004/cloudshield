import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { bindClick, extractErrorMessage } from "../utils/ui";
import onboardingTemplate from "../../../CloudShield frontend/onboarding/code.html?raw";

const providerKeys = ["aws", "gcp", "azure"];

function applyProviderSelection(container, selectedProvider) {
  const providerButtons = container.querySelectorAll(".space-y-4 > button");

  providerButtons.forEach((button, index) => {
    const isSelected = providerKeys[index] === selectedProvider;
    const primaryIcon = button.querySelector(".material-symbols-outlined");
    const title = button.querySelector("p.font-bold");
    const subtitle = button.querySelector("p.text-xs");
    const trailing = button.querySelectorAll(".material-symbols-outlined")[1];

    button.className = isSelected
      ? "w-full flex items-center justify-between p-4 rounded-xl border border-primary/40 bg-primary-container/10 group transition-all"
      : "w-full flex items-center justify-between p-4 rounded-xl border border-transparent bg-surface-container-low hover:bg-surface-container-high transition-all";

    if (primaryIcon) {
      primaryIcon.className = `material-symbols-outlined ${isSelected ? "text-primary" : "text-on-surface-variant"}`;
    }

    if (title) {
      title.className = `font-bold ${isSelected ? "text-on-surface" : "text-on-surface-variant"}`;
    }

    if (subtitle) {
      subtitle.className = `text-xs ${isSelected ? "text-on-surface-variant" : "text-on-surface-variant/60"}`;
    }

    if (trailing) {
      trailing.textContent = isSelected ? "check_circle" : "";
      trailing.className = `material-symbols-outlined ${isSelected ? "text-primary" : "text-transparent"}`;
    }
  });
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const selectedProviderRef = useRef("gcp");
  const savingRef = useRef(false);
  const [selectedProvider, setSelectedProvider] = useState("gcp");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get("/settings")
      .then((response) => {
        if (response.data.settings?.selectedCloudProvider) {
          setSelectedProvider(response.data.settings.selectedCloudProvider);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    selectedProviderRef.current = selectedProvider;
    savingRef.current = saving;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    applyProviderSelection(container, selectedProvider);

    const nextButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Next Step")
    );

    if (nextButton) {
      nextButton.textContent = saving ? "Saving..." : "Next Step";
    }
  }, [selectedProvider, saving]);

  async function handleContinue() {
    setSaving(true);

    try {
      await apiClient.put("/settings", {
        selectedCloudProvider: selectedProviderRef.current,
        onboardingComplete: true
      });
      navigate("/dashboard");
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function mountPage(container) {
    containerRef.current = container;
    const cleanups = [];
    const providerButtons = container.querySelectorAll(".space-y-4 > button");
    const nextButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Next Step")
    );
    const exitButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent.includes("Exit")
    );

    providerButtons.forEach((button, index) => {
      cleanups.push(
        bindClick(button, () => {
          setSelectedProvider(providerKeys[index]);
        })
      );
    });

    cleanups.push(
      bindClick(nextButton, () => {
        if (!savingRef.current) {
          handleContinue();
        }
      })
    );
    cleanups.push(bindClick(exitButton, () => navigate("/dashboard")));

    if (user) {
      const headerLabel = container.querySelector("header .font-headline");

      if (headerLabel) {
        headerLabel.textContent = "CloudShield";
      }
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={onboardingTemplate} onMount={mountPage} />;
}
