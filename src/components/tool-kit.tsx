/**
 * Piezas compartidas por las herramientas: copiar, filas de resultado,
 * controles segmentados, casillas y etiquetas.
 */
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recibirEntrada } from "@/lib/entrada";
import { cn } from "@/lib/utils";

/** Lo que se escribió en el campo de la portada llega a la herramienta que se abrió. */
export const useEntrada = (aplicar: (texto: string) => void) =>
  // Una vez, al abrir la página.
  useEffect(() => recibirEntrada(aplicar), []);

export const inputClass = "w-full";

export const textareaClass = "min-w-0 resize-y";

export const labelClass = "text-muted-foreground font-semibold";

export const copyToClipboard = async (text: string, message = "Copiado al portapapeles") => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
    return true;
  } catch {
    toast.error("No se pudo copiar al portapapeles");
    return false;
  }
};

/** Botón de copiar que confirma con una palomita durante un momento. */
export const CopyButton = ({
  value,
  label = "Copiar",
  what,
  variant = "outline",
  size = "sm",
  className,
  onCopy,
}: {
  value: string;
  label?: string;
  /** Qué se copia, para el nombre accesible y el aviso ("el UUID"). */
  what?: string;
  variant?: "outline" | "default" | "ghost";
  size?: "sm" | "default" | "icon-sm";
  className?: string;
  /** Después de copiar bien (para contar en Umami). */
  onCopy?: () => void;
}) => {
  const [copied, setCopied] = useState(false);

  const handleClick = useCallback(async () => {
    if (!value) return;
    const ok = await copyToClipboard(value, what ? `Copiaste ${what}` : undefined);
    if (!ok) return;
    onCopy?.();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }, [value, what, onCopy]);

  const Icon = copied ? Check : Copy;
  const isIcon = size === "icon-sm";

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={!value}
      aria-label={what ? `Copiar ${what}` : label}
      className={cn("min-h-[44px] cursor-pointer", isIcon && "min-w-[44px]", className)}
    >
      <Icon aria-hidden className={cn("transition-transform duration-200", copied && "scale-110")} />
      {!isIcon && (copied ? "Copiado" : label)}
    </Button>
  );
};

/** Una fila "etiqueta · valor · copiar" para resultados cortos. */
export const ResultRow = ({
  label,
  value,
  hint,
  highlight,
  codigo,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  highlight?: boolean;
  /** Hashes y formatos que se leen letra por letra: van en monoespaciada. */
  codigo?: boolean;
}) => (
  <div
    className={cn(
      "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-2 sm:grid-cols-[9rem_1fr_auto]",
      highlight ? "bg-pieza text-(--sobre) [&_.text-muted-foreground]:text-inherit" : "odd:bg-muted"
    )}
  >
    <span className="text-muted-foreground col-span-2 text-sm font-semibold sm:col-span-1">
      {label}
      {hint && <span className="block text-xs font-normal">{hint}</span>}
    </span>
    <code className={cn("min-w-0 break-words", codigo ? "font-code break-all" : "font-sans text-lg font-medium tabular-nums")}>{value || "—"}</code>
    <CopyButton value={value} what={label} size="icon-sm" variant="ghost" />
  </div>
);

/** Las clases del grupo, para las herramientas sin React. Cada opción es un radio `peer sr-only` y su span. */
export const segmentosClass = "bg-muted inline-flex w-fit flex-wrap gap-1 rounded-3xl p-1";
export const segmentoClass =
  "peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-acento flex min-h-10 items-center rounded-full px-3 font-semibold sm:px-4 outline-offset-2 transition-[background-color,color] duration-150 peer-focus-visible:outline-3";

/** Grupo de opciones excluyentes con aspecto de píldora. */
export const Segmented = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) => {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(segmentosClass, className)}
    >
      {options.map((option) => (
        <label key={option.value} className="relative cursor-pointer">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer sr-only"
          />
          <span className={segmentoClass}>
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
};

/** Casilla con etiqueta y área táctil de 44px. */
export const Checkbox = ({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) => (
  <label
    className={cn(
      "flex min-h-[44px] cursor-pointer items-center gap-3 font-medium",
      disabled && "cursor-not-allowed opacity-60"
    )}
  >
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="size-5 shrink-0 cursor-pointer accent-(--acento) disabled:cursor-not-allowed"
    />
    <span>
      {label}
      {hint && <span className="text-muted-foreground ml-2 text-sm font-normal">{hint}</span>}
    </span>
  </label>
);

/** Mensaje de error en línea, anunciado a lectores de pantalla. */
export const InlineError = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-destructive font-semibold">
    {children}
  </p>
);
