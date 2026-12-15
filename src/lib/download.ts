/**
 * Browser-only download helper: builds an object URL, clicks a temporary
 * anchor, and always revokes the URL so repeated exports do not leak memory.
 */
export function downloadBlob(
  content: Blob | BlobPart,
  filename: string,
  mimeType = "application/octet-stream",
): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = filename;
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}
