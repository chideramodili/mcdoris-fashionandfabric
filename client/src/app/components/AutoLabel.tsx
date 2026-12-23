"use client";

import { useEffect } from "react";

// Gives every input a name for screen readers, using its placeholder,
// unless it already has a label.
export default function AutoLabel() {
  useEffect(() => {
    function addLabels() {
      document
        .querySelectorAll<HTMLElement>("input, textarea, select")
        .forEach((el) => {
          const hasLabel =
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            el.closest("label") ||
            (el.id && document.querySelector(`label[for="${el.id}"]`));
          if (hasLabel) return;

          const text = el.getAttribute("placeholder") || el.getAttribute("name");
          if (text) el.setAttribute("aria-label", text);
        });
    }

    addLabels();

    // Inputs that appear later (like the forgot-password steps) get labelled too.
    const observer = new MutationObserver(addLabels);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}