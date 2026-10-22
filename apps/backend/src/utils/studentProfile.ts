export function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0)).replace(/[\s()-]/g,'');
}
export function isValidPhone(value: unknown): boolean {
  const phone=normalizePhone(value);
  return /^\+?\d{8,15}$/.test(phone) && !/^(\d)\1+$/.test(phone.replace(/^\+/,''));
}
export function requiresProfileCompletion(user: {role:string; firstName:string;lastName:string;phone?:string|null}): boolean {
  return user.role==='STUDENT' && (!user.firstName.trim() || !user.lastName.trim() || user.firstName.trim()==='مستخدم' || user.lastName.trim()==='جوجل' || !isValidPhone(user.phone));
}
