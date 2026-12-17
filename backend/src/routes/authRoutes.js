import { Router } from "express";
import authentifier from "../middlewares/auth.js";
import { valider, reglesSignup, reglesLogin } from "../middlewares/validate.js";
import * as authController from "../controllers/authController.js";

const router = Router();

router.post("/signup", reglesSignup, valider, authController.signup);
router.post("/login", reglesLogin, valider, authController.login);
router.post("/logout", authController.logout);
router.get("/me", authentifier, authController.me);

export default router;
