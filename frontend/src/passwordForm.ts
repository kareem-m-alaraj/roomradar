import { CODE_LENGTH, MIN_PASSWORD_LENGTH } from "./config";

// Checks shared by the sign-up, forgot password and change password pages.
// They return what is wrong, or undefined when the value is fine.

export function checkNewPassword(password: string): string | undefined {
  if (password === "") return "Please enter a password.";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
}

export function checkConfirmation(password: string, confirmation: string): string | undefined {
  if (confirmation === "") return "Please enter the password again.";
  if (confirmation !== password) return "The two passwords don't match.";
}

export function checkCode(code: string): string | undefined {
  if (code.length !== CODE_LENGTH) return `Please enter the ${CODE_LENGTH} digits from the email.`;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some((error) => error !== undefined);
}
