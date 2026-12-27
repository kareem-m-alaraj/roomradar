import { randomBytes, randomInt } from "node:crypto";
import { getNow } from "../clock";
import {
  CODE_LENGTH,
  CODE_VALID_MINUTES,
  CODE_WAIT_SECONDS,
  MAX_CODE_ATTEMPTS,
  MAX_CODES_PER_HOUR,
} from "../config";
import {
  createAccount,
  createEmailCode,
  deleteAllSessions,
  deleteEmailCode,
  getAccountByEmail,
  takeCodeAttempt,
  updatePasswordHash,
  useUpEmailCodes,
} from "../database";
import type { EmailCode } from "../types";
import { startSession } from "./accounts";
import type { SignInResult } from "./accounts";
import { sendEmail } from "./email";
import { hashPassword, verifyPassword } from "./passwords";

const REQUEST_ID_BYTES = 32;

const LIMITS = {
  validMinutes: CODE_VALID_MINUTES,
  attempts: MAX_CODE_ATTEMPTS,
  waitSeconds: CODE_WAIT_SECONDS,
  maxPerHour: MAX_CODES_PER_HOUR,
};

export type CodeRequest =
  | { status: "sent"; requestId: string }
  | { status: "too-many" }
  | { status: "email-failed" };

function createCode(): string {
  return String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
}

function createRequestId(): string {
  return randomBytes(REQUEST_ID_BYTES).toString("hex");
}

function getCodeText(code: string, reason: string): string {
  return [
    `Your RoomRadar code is ${code}`,
    `${reason} It works for ${CODE_VALID_MINUTES} minutes.`,
    "If you didn't ask for this, you can ignore this email. Never share the code with anyone.",
  ].join("\n\n");
}

// The name isn't in the email: anyone can type any text there and send it to someone else
export async function requestSignUp(signUp: {
  name: string;
  email: string;
  password: string;
}): Promise<CodeRequest> {
  const { name, email, password } = signUp;
  const code = createCode();
  const emailCode: EmailCode = {
    id: createRequestId(),
    purpose: "sign-up",
    email,
    name,
    codeHash: await hashPassword(code),
    passwordHash: await hashPassword(password),
  };
  if (!(await createEmailCode(emailCode, getNow(), LIMITS))) return { status: "too-many" };

  const isSent = (await getAccountByEmail(email))
    ? await sendEmail(
        email,
        "You already have a RoomRadar account",
        "Someone tried to sign up with this email, but it already has an account.\n\n" +
          'If this was you, sign in instead. Use "Forgot password?" if you don\'t remember it.',
      )
    : await sendEmail(
        email,
        "Your RoomRadar sign-up code",
        getCodeText(code, "Enter it to finish creating your account."),
      );
  if (!isSent) {
    await deleteEmailCode(emailCode.id); // so the user can try again right away
    return { status: "email-failed" };
  }
  return { status: "sent", requestId: emailCode.id };
}

// Returns null when the code is wrong, has expired or was already used
export async function verifySignUp(requestId: string, code: string): Promise<SignInResult | null> {
  const signUp = await takeCodeAttempt(requestId, "sign-up", getNow());
  if (!signUp || !(await verifyPassword(code, signUp.codeHash))) return null;
  if (!(await useUpEmailCodes(signUp.email))) return null;
  if (await getAccountByEmail(signUp.email)) return null;

  const { name, email, passwordHash } = signUp;
  return startSession(await createAccount({ name, email, passwordHash }));
}

// An unknown email gets the same answer, so nobody can find out who has an account.
// That is also why this doesn't wait for the email: the waiting time would be a hint.
export async function requestPasswordReset(email: string): Promise<CodeRequest> {
  const code = createCode();
  const emailCode: EmailCode = {
    id: createRequestId(),
    purpose: "reset-password",
    email,
    codeHash: await hashPassword(code),
  };
  if (!(await createEmailCode(emailCode, getNow(), LIMITS))) return { status: "too-many" };

  if (await getAccountByEmail(email)) {
    void sendEmail(
      email,
      "Your RoomRadar password code",
      getCodeText(code, "Enter it to choose a new password."),
    );
  }
  return { status: "sent", requestId: emailCode.id };
}

// Returns false when the code is wrong, has expired or was already used. A reset signs the user
// out everywhere, so someone who knew the old password can't stay signed in.
export async function resetPassword(
  requestId: string,
  code: string,
  newPassword: string,
): Promise<boolean> {
  const reset = await takeCodeAttempt(requestId, "reset-password", getNow());
  if (!reset || !(await verifyPassword(code, reset.codeHash))) return false;
  const passwordHash = await hashPassword(newPassword);
  if (!(await useUpEmailCodes(reset.email))) return false;

  const account = await getAccountByEmail(reset.email);
  if (!account) return false;
  await updatePasswordHash(account.id, passwordHash);
  await deleteAllSessions(account.id);
  return true;
}
