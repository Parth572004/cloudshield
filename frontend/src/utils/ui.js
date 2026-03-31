export function normalizeText(value = "") {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

export function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatNumber(value = 0) {
  return new Intl.NumberFormat().format(Number(value) || 0);
}

export function formatTime(value) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function formatDateTime(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function formatRelativeTime(value) {
  const timestamp = new Date(value).getTime();
  const delta = Date.now() - timestamp;
  const minutes = Math.floor(delta / 60000);

  if (minutes <= 0) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function capitalize(value = "") {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

export function findByText(container, selector, expectedText) {
  const target = normalizeText(expectedText);

  return Array.from(container.querySelectorAll(selector)).find(
    (node) => normalizeText(node.textContent).includes(target)
  );
}

export function bindClick(element, handler) {
  if (!element) {
    return () => {};
  }

  const listener = (event) => {
    event.preventDefault();
    handler(event);
  };

  element.addEventListener("click", listener);

  return () => {
    element.removeEventListener("click", listener);
  };
}

export function extractErrorMessage(error) {
  return error?.response?.data?.message || error?.message || "Something went wrong.";
}

export function bindNavigation(container, navigate, logout) {
  const routes = [
    ["Dashboard", "/dashboard"],
    ["Resources", "/resources"],
    ["Policies", "/policies"],
    ["Alerts", "/alerts"],
    ["Auto-Heal Logs", "/logs"],
    ["Settings", "/settings"],
    ["Profile", "/settings"]
  ];

  const cleanups = routes
    .map(([label, path]) => {
      const element = findByText(container, "a", label);
      return bindClick(element, () => navigate(path));
    })
    .filter(Boolean);

  const logoutLink = findByText(container, "a", "Logout");
  cleanups.push(bindClick(logoutLink, logout));

  return () => {
    cleanups.forEach((cleanup) => cleanup());
  };
}

export function syncInputValue(input, value) {
  if (!input || document.activeElement === input) {
    return;
  }

  input.value = value ?? "";
}

export function syncCheckboxValue(input, value) {
  if (!input) {
    return;
  }

  input.checked = Boolean(value);
}

export function applyUserIdentity(container, user) {
  if (!container || !user) {
    return;
  }

  container.querySelectorAll("p, span").forEach((node) => {
    const text = normalizeText(node.textContent);

    if (text === "alex chen" || text === "alex rivera") {
      node.textContent = user.name;
    }

    if (text === "alex.chen@cloudshield.io") {
      node.textContent = user.email;
    }
  });

  container.querySelectorAll('input[type="text"], input[type="email"]').forEach((input) => {
    const currentValue = normalizeText(input.value);

    if (currentValue === "alex chen") {
      input.value = user.name;
    }

    if (currentValue === "alex.chen@cloudshield.io") {
      input.value = user.email;
    }
  });
}
