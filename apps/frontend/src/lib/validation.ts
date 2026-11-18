export const MIN_PASSWORD_LENGTH = 12;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBDOMAIN_REGEX = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const isValidEmail = (value: string): boolean =>
  EMAIL_REGEX.test(normalizeEmail(value));

export const isValidPassword = (value: string): boolean =>
  value.length >= MIN_PASSWORD_LENGTH;

export const isValidSubdomain = (value: string): boolean =>
  SUBDOMAIN_REGEX.test(value) && value.length >= 2 && value.length <= 63;

export const isValidPhone = (value: string): boolean => {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
};

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export const validateRegisterForm = (values: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  subdomain?: string;
}): string | null => {
  if (!isNonEmptyString(values.firstName) || !isNonEmptyString(values.lastName)) {
    return "الاسم الأول والاسم الأخير مطلوبان.";
  }
  if (!isValidEmail(values.email)) {
    return "يرجى إدخال بريد إلكتروني صالح.";
  }
  if (!isValidPassword(values.password)) {
    return `كلمة المرور يجب أن تكون ${MIN_PASSWORD_LENGTH} حرفًا على الأقل.`;
  }
  if (!isValidPhone(values.phone)) {
    return "يرجى إدخال رقم هاتف صالح.";
  }
  if (values.subdomain !== undefined && !isValidSubdomain(values.subdomain)) {
    return "رابط الأكاديمية يجب أن يكون 2-63 حرفًا من الأحرف الصغيرة والأرقام والشرطات.";
  }
  return null;
};

export const validateLoginForm = (values: {
  email: string;
  password: string;
}): string | null => {
  if (!isValidEmail(values.email)) {
    return "يرجى إدخال بريد إلكتروني صالح.";
  }
  if (!isNonEmptyString(values.password)) {
    return "يرجى إدخال كلمة المرور.";
  }
  return null;
};
