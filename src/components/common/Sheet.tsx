import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from './Button';
import { FormError } from './Field';

/** A native modal dialog: the browser supplies the focus trap, Escape key and inert background. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Contents stay mounted while the sheet slides away, then unmount so forms reset.
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (open) return;
    const timer = setTimeout(() => setPresent(false), 300);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={() => open && onClose()}
      onMouseDown={(e) => e.target === ref.current && onClose()}
    >
      {present && (
        <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <h2 id={titleId} className="firm pt-1.5 text-heading">{title}</h2>
            <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-0.5" />
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmSheet(props: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
}) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title}>
      <div className="grid gap-7">
        <div className="text-muted">{props.children}</div>
        <FormError message={props.error} />
        <div className="grid gap-3 sm:grid-cols-2 max-sm:*:first:order-last">
          <Button variant="secondary" onClick={props.onClose}>Go back</Button>
          <Button variant={props.danger ? 'danger' : 'primary'} busy={props.busy} onClick={props.onConfirm}>{props.confirmLabel}</Button>
        </div>
      </div>
    </Sheet>
  );
}
