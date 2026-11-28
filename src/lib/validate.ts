/* Server-side input validation and sanitization helpers.
   Strips dangerous HTML to prevent stored XSS. */

/** Strip HTML tags — allow only text content */
export function sanitizeText(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, '')  // remove script tags and content
    .replace(/<\/?\w[^>]*>/g, '')                 // strip all remaining HTML tags
    .replace(/on\w+\s*=/gi, '')                   // strip event handlers like onclick=
    .replace(/javascript:/gi, '')                 // strip javascript: protocol
    .trim();
}

/** Validate and sanitize a string field, ensuring it meets length requirements */
export function validateString(
  value: unknown,
  fieldName: string,
  opts: { minLength?: number; maxLength?: number; required?: boolean } = {}
): string {
  const { minLength = 0, maxLength = 10_000, required = false } = opts;
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(`${fieldName} is required`);
    return '';
  }
  if (typeof value !== 'string') throw new ValidationError(`${fieldName} must be a string`);
  const sanitized = sanitizeText(value);
  if (required && !sanitized) throw new ValidationError(`${fieldName} is required`);
  if (sanitized.length < minLength) throw new ValidationError(`${fieldName} must be at least ${minLength} characters`);
  if (sanitized.length > maxLength) throw new ValidationError(`${fieldName} must be at most ${maxLength} characters`);
  return sanitized;
}

/** Validate an email address */
export function validateEmail(value: unknown): string {
  if (typeof value !== 'string') throw new ValidationError('Email is required');
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Invalid email address');
  if (email.length > 254) throw new ValidationError('Email address too long');
  return email;
}

/** Validate an enum value */
export function validateEnum<T extends string>(value: unknown, fieldName: string, allowed: T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ValidationError(`${fieldName} must be one of: ${allowed.join(', ')}`);
  }
  return value as T;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
