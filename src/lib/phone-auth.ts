export function normalizePhoneNumber(value: string): string | null {
  let phone = value.trim().replace(/[\s().-]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (/^\+[1-9]\d{7,14}$/.test(phone)) return phone;
  if (/^\d{10}$/.test(phone)) return `+30${phone}`;
  return null;
}
