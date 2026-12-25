import { Router } from "express";
import { deleteSession } from "../database";
import { authenticateUser, getBearerToken, getSignedInUser } from "../middleware";
import { changePassword, signIn } from "../services/accounts";
import { parseLogin, parsePasswordChange } from "../validation";

const router = Router();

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
