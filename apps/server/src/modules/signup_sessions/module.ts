import { Router } from "express";
import { requestValidation } from "../../middlewares/validation.ts";
import {
    cancelSignupSession,
    createSignupSession,
    resendOTP,
    verifyOTP,
} from "./handler.ts";
import * as schema from "./schema.ts";

const routes = Router();

routes.post(
    "/",
    requestValidation(schema.createSignupSession),
    createSignupSession,
);

routes.post(
    "/verify",
    requestValidation(schema.verifySignupSession),
    verifyOTP,
);

routes.post("/resend", resendOTP);

routes.delete("/", cancelSignupSession);

export default routes;
