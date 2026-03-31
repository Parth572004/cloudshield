import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { bindClick, extractErrorMessage, findByText, syncInputValue } from "../utils/ui";
import loginTemplate from "../../../CloudShield frontend/login/code.html?raw";

export default function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const containerRef = useRef(null);
  const submittingRef = useRef(false);
  const formRef = useRef({
    email: "",
    password: ""
  });
  const [form, setForm] = useState({
    email: "",
    password: ""
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    formRef.current = form;
    submittingRef.current = submitting;

    const container = containerRef.current;

    if (!container) {
      return;
    }

    syncInputValue(container.querySelector("#email"), form.email);
    syncInputValue(container.querySelector("#password"), form.password);

    const submitLabel = container.querySelector('button[type="submit"] span');

    if (submitLabel) {
      submitLabel.textContent = submitting ? "Logging In..." : "Login to Workspace";
    }
  }, [form, submitting]);

  async function handleSubmit() {
    setSubmitting(true);

    try {
      const response = await apiClient.post("/auth/login", formRef.current);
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
    const emailInput = container.querySelector("#email");
    const passwordInput = container.querySelector("#password");
    const formNode = container.querySelector("form");
    const registerLink = findByText(container, "a", "Sign up");

    const demoHint = document.createElement("div");
    demoHint.className = "mt-8 p-4 rounded-xl bg-primary-container/10 border border-primary/20 text-center";
    demoHint.innerHTML = `
      <p class="text-xs text-on-surface-variant mb-2">Demo Credentials</p>
      <div class="flex flex-col gap-2">
        <button class="text-xs font-bold text-primary hover:underline" data-email="demo@cloudshield.local" data-pass="CloudShieldDemo123!">USE DEMO ACCOUNT</button>
        <button class="text-xs font-bold text-primary hover:underline" data-email="parth572004@gmail.com" data-pass="Kan#03091976">USE STANDARD ACCOUNT</button>
      </div>
    `;

    const formFooter = container.querySelector(".mt-10");
    if (formFooter) {
      formFooter.appendChild(demoHint);
    }

    const handleDemoClick = (event) => {
      const btn = event.target.closest("button[data-email]");
      if (btn) {
        setForm({
          email: btn.dataset.email,
          password: btn.dataset.pass
        });
      }
    };

    demoHint.addEventListener("click", handleDemoClick);
    cleanups.push(() => demoHint.removeEventListener("click", handleDemoClick));

    const handleEmailInput = (event) => {
      setForm((current) => ({
        ...current,
        email: event.target.value
      }));
    };

    const handlePasswordInput = (event) => {
      setForm((current) => ({
        ...current,
        password: event.target.value
      }));
    };

    const handleFormSubmit = (event) => {
      event.preventDefault();

      if (!submittingRef.current) {
        handleSubmit();
      }
    };

    emailInput?.addEventListener("input", handleEmailInput);
    passwordInput?.addEventListener("input", handlePasswordInput);
    formNode?.addEventListener("submit", handleFormSubmit);

    cleanups.push(() => emailInput?.removeEventListener("input", handleEmailInput));
    cleanups.push(() => passwordInput?.removeEventListener("input", handlePasswordInput));
    cleanups.push(() => formNode?.removeEventListener("submit", handleFormSubmit));
    cleanups.push(bindClick(registerLink, () => navigate("/register")));

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={loginTemplate} onMount={mountPage} />;
}
