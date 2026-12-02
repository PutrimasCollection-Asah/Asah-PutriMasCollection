import { useEffect } from "react";

function setMeta(attr, key, content) {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector(selector);
  if (!content) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/**
 * Per-page document title and meta tags (replaces TanStack Router's `head()`).
 * Every tag is rewritten on each mount, so nothing leaks from the previous page.
 */
export function Seo({ title, description, ogDescription, type = "website", image, noindex }) {
  useEffect(() => {
    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex" : undefined);
    setMeta("property", "og:title", description ? title : undefined);
    setMeta("property", "og:description", description ? (ogDescription ?? description) : undefined);
    setMeta("property", "og:type", description ? type : undefined);
    setMeta("name", "twitter:card", description ? "summary_large_image" : undefined);
    setMeta("property", "og:image", image);
    setMeta("name", "twitter:image", image);
  }, [title, description, ogDescription, type, image, noindex]);

  return null;
}
