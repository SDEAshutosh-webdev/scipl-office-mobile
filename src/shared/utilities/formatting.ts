export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function maskPhoneNumber(phone: string): string {
  if (phone.length < 10) return phone;
  return `${phone.substring(0, 3)}****${phone.substring(phone.length - 3)}`;
}
