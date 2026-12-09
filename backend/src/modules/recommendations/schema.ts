import t from "typebox";
import { CATEGORIES, OCCASIONS, PRICE_RANGES, TRAITS } from "./types.ts";

export const recommend = {
    body: t.Object(
        {
            occasion: t.Enum([...OCCASIONS]),
            category: t.Optional(t.Enum([...CATEGORIES, "semua"])),
            priceRange: t.Optional(t.Enum([...PRICE_RANGES])),
            trait: t.Optional(t.Enum([...TRAITS])),
            limit: t.Optional(t.Integer({ minimum: 1, maximum: 20 })),
        },
        { additionalProperties: false },
    ),
};

export const listProducts = {
    query: t.Object(
        {
            category: t.Optional(t.Enum([...CATEGORIES])),
            occasion: t.Optional(t.Enum([...OCCASIONS])),
            priceRange: t.Optional(t.Enum([...PRICE_RANGES])),
            trait: t.Optional(t.Enum([...TRAITS])),
        },
        { additionalProperties: false },
    ),
};

const slug = t.Object({ slug: t.String({ pattern: "^[a-z0-9-]{1,100}$" }) });

export const getProduct = { params: slug };

export const similarProducts = {
    params: slug,
    query: t.Object(
        { limit: t.Optional(t.Integer({ minimum: 1, maximum: 15 })) },
        { additionalProperties: false },
    ),
};

export type Recommend = typeof recommend;
export type ListProducts = typeof listProducts;
export type GetProduct = typeof getProduct;
export type SimilarProducts = typeof similarProducts;
export type Preferences = t.Static<typeof recommend.body>;
export type ProductFilter = t.Static<typeof listProducts.query>;
