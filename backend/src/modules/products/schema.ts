import t from "typebox";
import { CATEGORIES, OCCASIONS, TRAITS } from "../recommendations/types.ts";
import { MAX_IMAGES } from "./service.ts";

const optionalText = (max: number) => t.Union([t.String({ maxLength: max }), t.Null()]);

/** Isi formulir produk dari panel admin. Batas panjang sama dengan tabel di 002_products.sql. */
const fields = t.Object(
    {
        name: t.String({ minLength: 3, maxLength: 80 }),
        category: t.Enum([...CATEGORIES]),
        description: optionalText(1000),
        price: t.Integer({ minimum: 0, maximum: 1_000_000_000 }),
        material: optionalText(120),
        size: optionalText(120),
        technique: optionalText(120),
        motif: optionalText(120),
        occasions: t.Array(t.Enum([...OCCASIONS]), {
            minItems: 1,
            maxItems: OCCASIONS.length,
        }),
        traits: t.Array(t.Enum([...TRAITS]), { maxItems: TRAITS.length }),
        images: t.Union([
            t.Array(t.String({ maxLength: 200 }), { maxItems: MAX_IMAGES }),
            t.Null(),
        ]),
        stock: t.Integer({ minimum: 0, maximum: 9999 }),
        published: t.Boolean(),
    },
    { additionalProperties: false },
);

const id = t.Object({ id: t.Integer({ minimum: 1, maximum: 2_147_483_647 }) });

export const createProduct = { body: fields };
export const updateProduct = { params: id, body: fields };
export const productById = { params: id };
export const setStock = {
    params: id,
    body: t.Object(
        { stock: t.Integer({ minimum: 0, maximum: 9999 }) },
        { additionalProperties: false },
    ),
};
export const media = {
    params: t.Object({
        id: t.String({
            pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        }),
    }),
};

export type CreateProduct = typeof createProduct;
export type UpdateProduct = typeof updateProduct;
export type ProductById = typeof productById;
export type SetStock = typeof setStock;
export type Media = typeof media;
