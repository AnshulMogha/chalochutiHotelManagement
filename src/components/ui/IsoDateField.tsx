import { Calendar } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  formatIsoDateDdMmYyyy,
  isIsoDateBefore,
  parseDdMmYyyyToIso,
} from "@/lib/date";

function openNativeDatePicker(input: HTMLInputElement | null) {
  if (!input) return;
  input.focus();
  if ("showPicker" in input && typeof input.showPicker === "function") {
    try {
      input.showPicker();
      return;
    } catch {
      /* fall through */
    }
  }
  input.click();
}

export interface IsoDateFieldProps {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  error?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

export function IsoDateField({
  value,
  onChange,
  min,
  error,
  className,
  disabled,
  id,
}: IsoDateFieldProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => formatIsoDateDdMmYyyy(value));

  useEffect(() => {
    setText(formatIsoDateDdMmYyyy(value));
  }, [value]);

  const acceptIso = (iso: string) => {
    if (!iso) {
      onChange("");
      setText("");
      return;
    }
    if (min && isIsoDateBefore(iso, min)) return;
    onChange(iso);
    setText(formatIsoDateDdMmYyyy(iso));
  };

  const commitText = () => {
    if (!text.trim()) {
      onChange("");
      return;
    }
    const iso = parseDdMmYyyyToIso(text);
    if (!iso) {
      setText(formatIsoDateDdMmYyyy(value));
      return;
    }
    if (min && isIsoDateBefore(iso, min)) {
      setText(formatIsoDateDdMmYyyy(value));
      return;
    }
    onChange(iso);
    setText(formatIsoDateDdMmYyyy(iso));
  };

  return (
    <div className={cn("relative w-full", error ? "mb-6" : "mb-0")}>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/yyyy"
          value={text}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onBlur={commitText}
          className={cn(
            "w-full rounded-lg border border-gray-300 py-2 pl-3 pr-10",
            "focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40",
            "disabled:cursor-not-allowed disabled:bg-gray-100",
            error && "border-red-500 focus:ring-red-500/40",
            className,
          )}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label="Open calendar"
          onClick={() => openNativeDatePicker(dateInputRef.current)}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-gray-400 transition hover:text-blue-600 disabled:cursor-not-allowed"
        >
          <Calendar className="h-4 w-4" />
        </button>
        <input
          ref={dateInputRef}
          type="date"
          value={value}
          min={min}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden
          onChange={(event) => acceptIso(event.target.value)}
          className="sr-only"
        />
      </div>
      {error ? (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}