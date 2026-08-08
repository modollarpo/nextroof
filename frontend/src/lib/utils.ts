import { toast } from 'react-hot-toast';

/**
 * Extracts a user-friendly error message from an Axios/API error
 * and displays it via toast.error(). Falls back to a default message.
 *
 * Usage in TanStack Query mutations:
 *   onError: (e) => handleMutationError(e, 'Failed to save')
 */
export function handleMutationError(error: unknown, fallback: string): void {
  const message =
    (error as any)?.response?.data?.message ??
    (error instanceof Error ? error.message : null) ??
    fallback;
  toast.error(message);
}

/**
 * Extracts the base URL for file downloads, handling both
 * absolute URLs and relative paths.
 */
export function formatDate(date: Date | string | number | undefined | null, pattern = 'dd MMM yyyy'): string {
  if (!date) return '—';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return '—'; }
}

export function getDownloadUrl(
  fileUrl: string | undefined | null,
  apiBasePath: string,
): string | null {
  if (!fileUrl) return null;
  if (fileUrl.startsWith('http')) return fileUrl;
  // Construct from API base URL + path
  return fileUrl;
}
