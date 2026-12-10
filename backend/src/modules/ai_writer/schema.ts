import t from "typebox";
import { CATEGORIES, OCCASIONS, TRAITS } from "../recommendations/types.ts";

const optionalText = (max: number) => t.Optional(t.Union([t.String({ maxLength: max }), t.Null()]));

/** Isian formulir produk yang boleh dikirim ke AI. Batas panjang sama dengan tabel produk. */
export const productDescription = {
    body: t.Object(
        {
            name: t.String({ minLength: 3, maxLength: 80 }),
            category: t.Enum([...CATEGORIES]),
            material: optionalText(120),
            size: optionalText(120),
            technique: optionalText(120),
            motif: optionalText(120),
            occasions: t.Array(t.Enum([...OCCASIONS]), { maxItems: OCCASIONS.length }),
            traits: t.Array(t.Enum([...TRAITS]), { maxItems: TRAITS.length }),
        },
        { additionalProperties: false },
    ),
};

export const historyQuery = {
    query: t.Object({
        limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
    }),
};

export type ProductDescription = typeof productDescription;
export type HistoryQuery = typeof historyQuery;
