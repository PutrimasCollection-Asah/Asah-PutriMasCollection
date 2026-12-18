import { Router } from "express";
import { withValidation } from "../../middlewares/validation.ts";
import { cancelSignupSession, createSignupSession, resendOTP, verifyOTP } from "./handler.ts";
import * as schema from "./schema.ts";

const routes = Router();

routes.post("/", withValidation(schema.createSignupSession), createSignupSession);

routes.post("/verify", withValidation(schema.verifySignupSession), verifyOTP);

routes.post("/resend", resendOTP);

routes.delete("/", cancelSignupSession);

export default routes;
