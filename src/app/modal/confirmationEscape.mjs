/**
 * Escape answers a confirmation shown on top of a dialog with "cancel" and leaves the dialog open.
 * The dialog takes the key on the document, before anything inside it: this listens on the window, before that.
 */
export function useConfirmationEscape({ react, host, isOpen, onCancel }) {
  react.useEffect(() => {
    if (!isOpen) return undefined;
    const cancel = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onCancel();
    };
    host.addEventListener("keydown", cancel, true);
    return () => host.removeEventListener("keydown", cancel, true);
  }, [host, isOpen, onCancel]);
}
