import {
  capitalize,
  escapeHtml,
  formatDateTime,
  formatTime,
  formatRelativeTime
} from "./ui";

function cloudTone(provider = "") {
  const normalized = provider.toLowerCase();

  if (normalized === "gcp") {
    return {
      icon: "cloud",
      label: "GCP",
      className: "bg-[#4285F4]/10 text-[#4285F4]"
    };
  }

  if (normalized === "aws") {
    return {
      icon: "terminal",
      label: "AWS",
      className: "bg-[#FF9900]/10 text-[#FF9900]"
    };
  }

  if (normalized === "azure") {
    return {
      icon: "grid_view",
      label: "Azure",
      className: "bg-[#0078D4]/10 text-[#0078D4]"
    };
  }

  return {
    icon: "dns",
    label: capitalize(provider || "Cloud"),
    className: "bg-primary/10 text-primary"
  };
}

function statusTone(status = "secure") {
  if (status === "critical") {
    return {
      wrapper: "bg-error-container/30 border border-error/20",
      dot: "bg-error",
      text: "text-error",
      label: "Critical"
    };
  }

  if (status === "warning") {
    return {
      wrapper: "bg-secondary-container/30 border border-secondary/20",
      dot: "bg-secondary",
      text: "text-secondary",
      label: "Warning"
    };
  }

  return {
    wrapper: "bg-primary/10 border border-primary/20",
    dot: "bg-primary",
    text: "text-primary",
    label: "Secure"
  };
}

function alertTone(alert = {}) {
  if (alert.autoHealed || alert.status === "resolved") {
    return {
      dot: "bg-primary ring-4 ring-surface shadow-[0_0_15px_rgba(210,187,255,0.35)]",
      pill: "bg-primary/15 text-primary",
      hover: "hover:border-primary/20 hover:bg-surface-container-high",
      title: "group-hover:text-primary",
      badge: "Resolved"
    };
  }

  if (alert.severity === "critical") {
    return {
      dot: "bg-error ring-4 ring-surface shadow-[0_0_15px_rgba(255,180,171,0.6)]",
      pill: "bg-error-container/40 text-error",
      hover: "hover:border-error/20 hover:bg-surface-container-high",
      title: "group-hover:text-error",
      badge: "Critical"
    };
  }

  return {
    dot: "bg-secondary ring-4 ring-surface",
    pill: "bg-secondary-container/40 text-secondary",
    hover: "hover:border-secondary/20 hover:bg-surface-container-high",
    title: "group-hover:text-secondary",
    badge: "High Risk"
  };
}

function logTone(log = {}) {
  const level = log.level || "info";
  const category = log.category || "system";

  if (category === "notification") {
    return {
      accent: "text-secondary",
      background: "py-2 px-4 bg-secondary-container/20 rounded border-l-2 border-secondary",
      label: log.metadata?.channel === "sms" ? "SMS" : "NOTICE"
    };
  }

  if (category === "alert") {
    return {
      accent: "text-error",
      background: "py-2 px-4 bg-error-container/20 rounded border-l-2 border-error",
      label: "ALERT"
    };
  }

  if (category === "heal") {
    return {
      accent: "text-secondary",
      background: "py-2 px-4 bg-primary/5 rounded border-l-2 border-primary",
      label: "HEAL"
    };
  }

  if (level === "critical" || level === "error") {
    return {
      accent: "text-error",
      background: "py-2 px-4 bg-error-container/20 rounded border-l-2 border-error",
      label: level === "error" ? "ERROR" : "ALERT"
    };
  }

  if (level === "success") {
    return {
      accent: "text-secondary",
      background: "",
      label: "SUCCESS"
    };
  }

  if (level === "warning") {
    return {
      accent: "text-secondary",
      background: "py-2 px-4 bg-primary/5 rounded border-l-2 border-primary",
      label: category === "policy" ? "POLICY" : "WARN"
    };
  }

  return {
    accent: "text-primary",
    background: "",
    label: "SYSTEM"
  };
}

export function renderResourceRows(resources = []) {
  return resources
    .map((resource) => {
      const cloud = cloudTone(resource.provider);
      const status = statusTone(resource.status);

      return `
        <div class="grid grid-cols-12 items-center px-8 py-6 bg-surface-container-low rounded-2xl hover:bg-surface-container-high transition-all duration-300 group">
          <div class="col-span-4 flex items-center gap-4">
            <div class="w-12 h-12 rounded-xl bg-surface-container-highest flex items-center justify-center">
              <span class="material-symbols-outlined text-primary">${resource.type === "storage" ? "folder_zip" : "dns"}</span>
            </div>
            <div>
              <p class="font-semibold text-on-surface">${escapeHtml(resource.name)}</p>
              <p class="text-xs text-on-surface-variant">${escapeHtml(resource.type)} • ${escapeHtml(resource.region || "global")}</p>
            </div>
          </div>
          <div class="col-span-2 flex justify-center">
            <div class="flex items-center gap-2 px-3 py-1.5 ${cloud.className} rounded-full text-[10px] font-bold tracking-widest uppercase">
              <span class="material-symbols-outlined text-sm">${cloud.icon}</span>
              ${cloud.label}
            </div>
          </div>
          <div class="col-span-2 flex justify-center">
            <div class="flex items-center gap-2 px-4 py-1.5 ${status.wrapper} rounded-full">
              <span class="w-1.5 h-1.5 rounded-full ${status.dot}"></span>
              <span class="text-[10px] font-bold uppercase tracking-widest ${status.text}">${status.label}</span>
            </div>
          </div>
          <div class="col-span-2">
            <p class="text-sm text-on-surface">${formatRelativeTime(resource.lastActivity)}</p>
            <p class="text-[10px] text-on-surface-variant uppercase tracking-tighter">${escapeHtml(resource.activityLabel || "scan update")}</p>
          </div>
          <div class="col-span-2 text-right">
            <button class="p-2 text-on-surface-variant hover:text-primary transition-colors opacity-0 group-hover:opacity-100">
              <span class="material-symbols-outlined">more_vert</span>
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderPolicyCards(policies = []) {
  return policies
    .slice(0, 6)
    .map((policy) => {
      const isCritical = policy.severity === "critical";
      const ruleCount = Array.isArray(policy.parsedRules) ? policy.parsedRules.length : 0;
      const description = policy.isMarkdown
        ? `Markdown directives${policy.autoHealThreshold ? ` • Auto-heal ${policy.autoHealThreshold}` : ""}${
            ruleCount ? ` • ${ruleCount} executable rule${ruleCount === 1 ? "" : "s"}` : ""
          }`
        : `If ${escapeHtml(JSON.stringify(policy.condition))} then ${escapeHtml(policy.action)}`;

      return `
        <div class="group/item flex items-center justify-between p-5 bg-surface-container-lowest rounded-xl hover:bg-surface-container-high transition-colors cursor-pointer border border-transparent hover:border-outline-variant/10">
          <div class="flex items-center gap-5">
            <div class="w-12 h-12 rounded-lg bg-[#2A292F] flex items-center justify-center ${isCritical ? "text-error" : "text-primary"}">
              <span class="material-symbols-outlined">${policy.isMarkdown ? "description" : isCritical ? "gpp_maybe" : "lock_reset"}</span>
            </div>
            <div>
              <h4 class="font-bold text-on-surface">${escapeHtml(policy.policyName)}</h4>
              <p class="text-xs text-on-surface-variant mt-1">${description}</p>
            </div>
          </div>
          <div class="flex items-center gap-8">
            <div class="text-right">
              <p class="text-xs font-bold ${isCritical ? "text-error" : "text-on-surface"} uppercase tracking-tighter">${policy.isMarkdown ? "Directives" : isCritical ? "Alerting" : "Active"}</p>
              <p class="text-[10px] text-on-surface-variant">${formatRelativeTime(policy.createdAt || new Date())}</p>
            </div>
            <div class="w-2 h-2 rounded-full ${isCritical ? "bg-error" : "bg-primary"} shadow-[0_0_12px_rgba(210,187,255,0.6)]"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderAlerts(alerts = []) {
  return alerts
    .map((alert) => {
      const tone = alertTone(alert);

      return `
        <div class="relative pl-12 pb-12 group">
          <div class="absolute left-[-5px] top-2 w-2.5 h-2.5 rounded-full ${tone.dot}"></div>
          <div class="bg-surface-container-low rounded-2xl p-6 border border-transparent ${tone.hover} transition-all cursor-pointer group-hover:translate-x-2">
            <div class="flex items-start justify-between mb-4">
              <div>
                <div class="flex items-center gap-3 mb-2">
                  <span class="px-3 py-0.5 rounded-full ${tone.pill} text-[10px] font-bold uppercase tracking-widest">${tone.badge}</span>
                  <span class="text-on-surface-variant text-xs">${formatTime(alert.detectedAt)} • ${escapeHtml(alert.provider.toUpperCase())}</span>
                </div>
                <h3 class="text-xl font-bold text-on-surface ${tone.title} transition-colors">${escapeHtml(alert.policyName)}</h3>
              </div>
              <span class="material-symbols-outlined text-on-surface-variant/30 group-hover:text-on-surface">chevron_right</span>
            </div>
            <p class="text-on-surface-variant text-sm leading-relaxed mb-6 opacity-100">
              ${escapeHtml(alert.description)}
            </p>
            <div class="flex gap-2">
              <div class="px-3 py-1 bg-surface-container-lowest rounded-md border border-outline-variant/10 text-[10px] text-on-surface-variant">${escapeHtml(alert.resourceType.toUpperCase())}</div>
              <div class="px-3 py-1 bg-surface-container-lowest rounded-md border border-outline-variant/10 text-[10px] text-on-surface-variant">${alert.autoHealed ? "AUTO-HEALED" : alert.status.toUpperCase()}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderRecentActivity(logs = []) {
  return logs
    .map((log, index) => {
      const dotClass =
        log.level === "critical" || log.level === "error"
          ? "bg-error"
          : log.level === "success"
            ? "bg-primary"
            : "bg-secondary";

      return `
        <div class="flex gap-4">
          <div class="flex flex-col items-center">
            <div class="w-2 h-2 rounded-full ${dotClass} mt-1.5"></div>
            ${index < logs.length - 1 ? '<div class="w-px flex-1 bg-outline-variant/20 my-1"></div>' : ""}
          </div>
          <div>
            <p class="text-xs font-bold text-on-surface">${escapeHtml(log.message)}</p>
            <p class="text-[10px] text-on-surface-variant mt-1">${formatTime(log.timestamp)} • ${escapeHtml(log.category)}</p>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderTerminalLogs(logs = []) {
  return logs
    .map((log) => {
      const tone = logTone(log);

      return `
        <div class="flex gap-4 ${tone.background}">
          <span class="text-on-surface-variant/40 shrink-0 select-none">[${formatDateTime(log.timestamp)}]</span>
          <span class="${tone.accent} font-bold tracking-tight">${tone.label}:</span>
          <span class="text-on-surface/90">${escapeHtml(log.message)}</span>
        </div>
      `;
    })
    .join("");
}
