import { Router } from "express";
import { requestValidation } from "../../middlewares/validation.ts";
import { recommend } from "./handler.ts";
import * as schema from "./schema.ts";

const routes = Router();

routes.post("/", requestValidation(schema.recommend), recommend);

export default routes;
