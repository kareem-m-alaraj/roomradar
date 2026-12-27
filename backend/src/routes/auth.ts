import { Router } from "express";
import type { Response } from "express";
import { deleteSession } from "../database";
import { authenticateUser, getBearerToken, getSignedInUser } from "../middleware";
import { changePassword, signIn } from "../services/accounts";
import {
  requestPasswordReset,
  requestSignUp,
  resetPassword,
  verifySignUp,
} from "../services/emailCodes";
import type { CodeRequest } from "../services/emailCodes";
import {
  parseCodeEntry,
  parseForgotPassword,
  parseLogin,
  parsePasswordChange,
  parsePasswordReset,
  parseSignUp,
} from "../validation";

const router = Router();

const WRONG_CODE = "This code is wrong or has expired. Check it or ask for a new one.";

function sendCodeRequest(res: Response, result: CodeRequest): void {
  if (result.status === "sent") {
    res.status(202).json({ requestId: result.requestId });
  } else if (result.status === "too-many") {
    res.status(429).json({ error: "Please wait before you ask for another code. You can get one a minute and five an hour." });
  } else {
    res.status(502).json({ error: "We couldn't send the email. Please try again later." });
  }
}

// Answers the same for a new and a used email. Only the email says that there is an account.
router.post("/signup", async (req, res, next) => {
  try {
    const signUp = parseSignUp(req.body);
    if (signUp.status === "error") {
      res.status(400).json({ error: signUp.message });
      return;
    }
    sendCodeRequest(res, await requestSignUp(signUp.data));
  } catch (error) {
    next(error);
  }
});

// The right code creates the account and signs the user in
router.post("/signup/verify", async (req, res, next) => {
  try {
    const entry = parseCodeEntry(req.body);
    if (entry.status === "error") {
      res.status(400).json({ error: entry.message });
      return;
    }
    const result = await verifySignUp(entry.data.requestId, entry.data.code);
    if (!result) {
      res.status(400).json({ error: WRONG_CODE });
      return;
    }
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.post("/forgot-password", async (req, res, next) => {
  try {
    const request = parseForgotPassword(req.body);
    if (request.status === "error") {
      res.status(400).json({ error: request.message });
      return;
    }
    sendCodeRequest(res, await requestPasswordReset(request.data.email));
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", async (req, res, next) => {
  try {
    const reset = parsePasswordReset(req.body);
    if (reset.status === "error") {
      res.status(400).json({ error: reset.message });
      return;
    }
    const { requestId, code, newPassword } = reset.data;
    if (!(await resetPassword(requestId, code, newPassword))) {
      res.status(400).json({ error: WRONG_CODE });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const login = parseLogin(req.body);
    if (login.status === "error") {
      res.status(400).json({ error: login.message });
      return;
    }
    const result = await signIn(login.data.email, login.data.password);
    if (!result) {
      res.status(401).json({ error: "Wrong email or password." });
      return;
    }
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.post("/logout", authenticateUser, async (req, res, next) => {
  try {
    await deleteSession(getBearerToken(req));
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.patch("/password", authenticateUser, async (req, res, next) => {
  try {
    const passwords = parsePasswordChange(req.body);
    if (passwords.status === "error") {
      res.status(400).json({ error: passwords.message });
      return;
    }
    const { currentPassword, newPassword } = passwords.data;
    const wasChanged = await changePassword(
      getSignedInUser(req),
      currentPassword,
      newPassword,
      getBearerToken(req),
    );
    if (!wasChanged) {
      // Not 401: that always means "not signed in", and this user is
      res.status(400).json({ error: "The current password is wrong." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticateUser, (req, res) => {
  res.json(getSignedInUser(req));
});

export default router;
