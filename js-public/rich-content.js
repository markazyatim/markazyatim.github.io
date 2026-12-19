const ALLOWED_TAGS = new Set([
    "a", "b", "blockquote", "br", "code", "div", "em", "h2", "h3", "i",
    "li", "ol", "p", "pre", "strong", "u", "ul"
]);
const BLOCKED_TAGS = new Set([
    "audio", "embed", "form", "iframe", "img", "input", "math", "object",
    "script", "style", "svg", "video"
]);

export function sanitizeRichHtml(value) {
    const parsed = new DOMParser().parseFromString(String(value ?? ""), "text/html");
    const fragment = document.createDocumentFragment();

    function copyNode(node, parent) {
        if (node.nodeType === Node.TEXT_NODE) {
            parent.appendChild(document.createTextNode(node.textContent || ""));
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;

        const tag = node.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) return;
        if (!ALLOWED_TAGS.has(tag)) {
            [...node.childNodes].forEach((child) => copyNode(child, parent));
            return;
        }

        const cleanNode = document.createElement(tag);
        if (tag === "a") {
            const href = node.getAttribute("href") || "";
            try {
                const url = new URL(href, window.location.origin);
                if (url.protocol === "https:" || url.protocol === "mailto:") {
                    cleanNode.setAttribute("href", url.href);
                    cleanNode.setAttribute("target", "_blank");
                    cleanNode.setAttribute("rel", "noopener noreferrer");
                }
            } catch {
                // Keep the link text but discard malformed destinations.
            }
        }
        [...node.childNodes].forEach((child) => copyNode(child, cleanNode));
        parent.appendChild(cleanNode);
    }

    [...parsed.body.childNodes].forEach((node) => copyNode(node, fragment));
    const container = document.createElement("div");
    container.appendChild(fragment);
    return container.innerHTML;
}
