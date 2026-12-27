import nodemailer from "nodemailer";
import { EMAIL_APP_PASSWORD, EMAIL_USER } from "../config";

const TIMEOUT_MS = 10_000;

const transport =
  EMAIL_USER && EMAIL_APP_PASSWORD
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: EMAIL_USER, pass: EMAIL_APP_PASSWORD },
        connectionTimeout: TIMEOUT_MS,
        greetingTimeout: TIMEOUT_MS,
        socketTimeout: TIMEOUT_MS,
      })
    : null;

// Returns false when the email could not be sent.
// Without an email account in .env, the email is printed in the terminal instead.
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!transport) {
    console.log(`Email to ${to}: ${subject}\n${text}`);
    return true;
  }
  try {
    await transport.sendMail({ from: { name: "RoomRadar", address: EMAIL_USER }, to, subject, text });
    return true;
  } catch (error) {
    console.error("The email could not be sent.", error);
    return false;
  }
}
