// Toast helpers (P51, DS §9.15): 5 s by default; errors stay 8 s and offer "Copy error code".
// Labels come from the caller (already translated); no strings here.
import { toast } from 'sonner';

export const notify = {
  success: (message: string) => toast.success(message),
  info: (message: string) => toast.info(message),
  warning: (message: string) => toast.warning(message),
  error: (message: string, code: string, copyLabel: string) =>
    toast.error(message, {
      duration: 8000,
      description: code,
      action: {
        label: copyLabel,
        onClick: () => {
          void navigator.clipboard.writeText(code);
        },
      },
    }),
};
