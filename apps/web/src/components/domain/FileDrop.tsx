'use client';

// FileDrop (screens 14, 17; same look as the lot form's evidence zone): a dashed drop target that is
// also a button opening the file picker. Calls `onFiles` with what was dropped or chosen; the caller
// checks and uploads. `accept` defaults to the evidence types (JPEG, PNG, WebP, PDF).
import { UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';

import { ACCEPT } from '@/features/evidence/upload';
import { cn } from '@/lib/utils';

export function FileDrop({
  label,
  hint,
  onFiles,
  multiple = false,
  disabled = false,
  accept = ACCEPT,
  className,
}: {
  label: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  accept?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => {
          setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) onFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          'flex min-h-[88px] w-full flex-col items-center justify-center gap-[4px] rounded-md border-[1.5px] border-dashed border-border px-[12px] py-[12px] text-text-sm text-fg-muted transition-colors duration-[var(--dur-1)]',
          !disabled && 'hover:border-fg hover:text-fg',
          over && 'border-lime bg-ok-bg text-fg',
          disabled && 'cursor-not-allowed opacity-60',
          className,
        )}
      >
        <UploadCloud aria-hidden className="size-[20px]" />
        <span>{label}</span>
        {hint && <span className="text-text-xs">{hint}</span>}
      </button>
      <input
        ref={input}
        data-testid="file-drop-input"
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </>
  );
}
