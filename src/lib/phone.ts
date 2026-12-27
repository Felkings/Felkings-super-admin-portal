/** Turns 024 123 4567, 24 123 4567 or +233 24 123 4567 into +233241234567. */
export function toE164(input: string): string | undefined {
  const digits = input.replace(/[\s().-]/g, "");
  const local = /^(?:\+?233|0)?([2-9]\d{8})$/.exec(digits)?.[1];
  return local && `+233${local}`;
}

/** +233 24 123 4567 */
export function formatPhone(phone: string) {
  return phone.replace(/^\+233(\d{2})(\d{3})(\d{4})$/, "+233 $1 $2 $3");
}
