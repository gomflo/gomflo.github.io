import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialogo({ title, close, children, className = "", description }: {
  title: string; close: () => void; children: ReactNode; className?: string; description?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.toggleAttribute("data-teclado", !!document.activeElement?.matches(":focus-visible"));
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-inicial]")?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} aria-describedby={description} className={`tm-dialogo ${className}`}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="tm-interior">
        <div className="tm-dialog-head">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="tm-icono" onClick={close} aria-label="Cerrar"><X/></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Switch({ label, value, change, disabled }: {
  label: string; value: boolean; change: (value: boolean) => void; disabled?: boolean;
}) {
  return (
    <button type="button" className="tm-switch" role="switch" aria-checked={value} onClick={() => change(!value)} disabled={disabled}>
      <span aria-hidden="true" />{label}
    </button>
  );
}
