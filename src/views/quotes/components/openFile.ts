const REVOKE_AFTER_MS = 60_000;

/**
 * Opens a file that is behind authentication: PDFs and images in a new tab, anything else is downloaded. Call it
 * inside the click: the tab opens at once, or the browser would block it as a popup.
 */
export const openFile = async (name: string, load: () => Promise<Blob>) => {
  const viewable = /\.(pdf|png|jpe?g|gif|webp|txt)$/i.test(name);
  const tab = viewable ? window.open('', '_blank') : null;
  try {
    const url = URL.createObjectURL(await load());
    if (tab) tab.location.href = url;
    else {
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  } catch (error) {
    tab?.close();
    throw error;
  }
};

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
