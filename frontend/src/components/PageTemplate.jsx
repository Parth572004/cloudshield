import { useEffect, useMemo, useRef } from "react";

function parseTemplate(rawHtml) {
  const parser = new DOMParser();
  const documentNode = parser.parseFromString(rawHtml, "text/html");

  return {
    title: documentNode.title || "CloudShield",
    bodyClass: documentNode.body.getAttribute("class") || "",
    bodyHtml: documentNode.body.innerHTML,
    styles: Array.from(documentNode.querySelectorAll("style"))
      .map((styleTag) => styleTag.textContent)
      .join("\n")
  };
}

export default function PageTemplate({ rawHtml, onMount }) {
  const template = useMemo(() => parseTemplate(rawHtml), [rawHtml]);
  const mountRef = useRef(null);
  const onMountRef = useRef(onMount);

  onMountRef.current = onMount;

  useEffect(() => {
    const previousTitle = document.title;
    const previousBodyClass = document.body.className;
    const mountNode = mountRef.current;

    document.title = template.title;
    document.body.className = template.bodyClass;

    if (mountNode) {
      mountNode.innerHTML = template.bodyHtml;
    }

    const cleanup = onMountRef.current?.(mountNode) || (() => {});

    return () => {
      cleanup();
      document.title = previousTitle;
      document.body.className = previousBodyClass;

      if (mountNode) {
        mountNode.innerHTML = "";
      }
    };
  }, [template]);

  return (
    <>
      {template.styles ? <style>{template.styles}</style> : null}
      <div ref={mountRef} />
    </>
  );
}
