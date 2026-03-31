import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import PageTemplate from "../components/PageTemplate";
import { useAuth } from "../context/AuthContext";
import { bindClick, extractErrorMessage, findByText, syncInputValue } from "../utils/ui";
import registerTemplate from "../../../CloudShield frontend/registration/code.html?raw";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const containerRef = useRef(null);
  const submittingRef = useRef(false);
  const formRef = useRef({
    name: "",
    email: "",
    password: ""
  });
  const [form, setForm] = useState({
    name: "",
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

    syncInputValue(container.querySelector("#name"), form.name);
    syncInputValue(container.querySelector("#email"), form.email);
    syncInputValue(container.querySelector("#password"), form.password);

    const submitLabel = container.querySelector('button[type="submit"] span');

    if (submitLabel) {
      submitLabel.textContent = submitting ? "Creating Account..." : "Create Account";
    }
  }, [form, submitting]);

  async function handleSubmit() {
    setSubmitting(true);

    try {
      const response = await apiClient.post("/auth/register", formRef.current);
      setSession(response.data);
      navigate("/onboarding", { replace: true });
    } catch (error) {
      window.alert(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  function mountPage(container) {
    containerRef.current = container;

    const cleanups = [];
    const nameInput = container.querySelector("#name");
    const emailInput = container.querySelector("#email");
    const passwordInput = container.querySelector("#password");
    const formNode = container.querySelector("form");
    const loginLink = findByText(container, "a", "Login");

    const bindInput = (input, key) => {
      if (!input) {
        return;
      }

      const listener = (event) => {
        setForm((current) => ({
          ...current,
          [key]: event.target.value
        }));
      };

      input.addEventListener("input", listener);
      cleanups.push(() => input.removeEventListener("input", listener));
    };

    bindInput(nameInput, "name");
    bindInput(emailInput, "email");
    bindInput(passwordInput, "password");

    const formListener = (event) => {
      event.preventDefault();

      if (!submittingRef.current) {
        handleSubmit();
      }
    };

    formNode?.addEventListener("submit", formListener);
    cleanups.push(() => formNode?.removeEventListener("submit", formListener));
    cleanups.push(bindClick(loginLink, () => navigate("/login")));

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      containerRef.current = null;
    };
  }

  return <PageTemplate rawHtml={registerTemplate} onMount={mountPage} />;
}
