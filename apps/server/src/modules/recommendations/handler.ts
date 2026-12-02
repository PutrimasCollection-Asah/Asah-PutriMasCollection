import type { RequestHandler } from "../../middlewares/validation.ts";
import { getCatalog } from "./repo.ts";
import type * as schema from "./schema.ts";
import { recommendProducts } from "./service.ts";

export const recommend: RequestHandler<schema.Recommend> = (_req, res) => {
    const { body } = res.locals.input;
    const items = recommendProducts(getCatalog(), body);
    res.status(200).json({ items, total: items.length });
};
