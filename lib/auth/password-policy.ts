const commonPasswords = new Set([
  "password123",
  "password1234",
  "qwerty12345",
  "welcome1234",
  "admin123456",
  "letmein1234",
  "hospital123",
  "bms.suez1234",
]);

export interface PasswordPolicy {
  minimumLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
}

const defaults: PasswordPolicy = {
  minimumLength: Number(process.env.NEXT_PUBLIC_PASSWORD_MIN_LENGTH) || 10,
  requireUppercase: true,
  requireLowercase: true,
  requireDigit: true,
};

export function getPasswordStrength(password: string, policy = defaults) {
  const checks = [
    password.length >= policy.minimumLength,
    !policy.requireUppercase || /[A-Z]/.test(password),
    !policy.requireLowercase || /[a-z]/.test(password),
    !policy.requireDigit || /\d/.test(password),
    password.length >= policy.minimumLength + 4,
  ];
  return checks.filter(Boolean).length;
}

export function validatePassword(password: string, policy = defaults): boolean {
  return (
    password.length >= policy.minimumLength &&
    (!policy.requireUppercase || /[A-Z]/.test(password)) &&
    (!policy.requireLowercase || /[a-z]/.test(password)) &&
    (!policy.requireDigit || /\d/.test(password)) &&
    !commonPasswords.has(password.trim().toLowerCase())
  );
}

export function getPasswordPolicy() {
  return { ...defaults };
}
