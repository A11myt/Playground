/**
 * Copies text to the clipboard. The Clipboard API needs https or localhost;
 * over plain http in the home network the old execCommand route is used.
 * Call it inside a click/Enter (browsers require a user gesture).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the fallback
  }
  try {
    // An open modal <dialog> makes the rest of the page inert, so the helper
    // field has to live inside it to be selectable.
    const host = document.querySelector("dialog[open]") ?? document.body;
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    host.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  } catch {
    return false;
  }
}
