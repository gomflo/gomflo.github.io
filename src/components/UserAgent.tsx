import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const UserAgent = () => {
  const [userAgent, setUserAgent] = useState<string>("");
  const [isCopying, setIsCopying] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setUserAgent(navigator.userAgent);
    }
  }, []);

  const handleCopy = async () => {
    if (!userAgent) return;
    setIsCopying(true);
    try {
      await navigator.clipboard.writeText(userAgent);
      toast.success("User Agent copiado al portapapeles");
    } catch {
      toast.error("No se pudo copiar al portapapeles");
    } finally {
      setIsCopying(false);
    }
  };

  const handleResultKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const range = document.createRange();
      range.selectNodeContents(e.currentTarget);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  };

  return (
    <div
      className="tool-view grid gap-5"
    >
      <Card
        className="grid gap-3 transition-shadow duration-200 "
        aria-live="polite"
        aria-busy={!userAgent}
      >
        <CardContent className="pt-6">
          <span className="text-muted-foreground font-semibold">
            User Agent
          </span>
          <div
            role="region"
            tabIndex={0}
            aria-label="User Agent del navegador. Enter o espacio para seleccionar todo"
            className="min-h-12 w-full cursor-text select-all rounded-md py-2"
            onKeyDown={handleResultKeyDown}
          >
            <pre className="font-code m-0 w-full whitespace-pre-wrap wrap-break-word text-lg text-foreground">
              {/* Mientras llega, un texto invisible del mismo largo: nada se mueve al aparecer. */}
              {userAgent || (
                <span className="invisible">
                  Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36
                </span>
              )}
            </pre>
          </div>
          <Button
            type="button"
            onClick={handleCopy}
            disabled={!userAgent || isCopying}
            aria-label={isCopying ? "Copiando…" : "Copiar User Agent al portapapeles"}
            className="mt-4 min-h-[44px] min-w-[44px] cursor-pointer disabled:opacity-50"
          >
            {isCopying ? "Copiando…" : "Copiar"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default UserAgent;
