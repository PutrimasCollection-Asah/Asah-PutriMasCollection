import t from "typebox";

export const OCCASIONS = ["pernikahan", "wisuda", "formal", "kasual"] as const;
export const CATEGORIES = ["lembaran", "pakaian", "anak-muda"] as const;
export const COLORS = ["terakota", "maroon", "pastel", "gelap"] as const;
export const MOTIFS = ["geometris", "flora", "minimalis"] as const;

export type Occasion = (typeof OCCASIONS)[number];
export type Category = (typeof CATEGORIES)[number];
export type Color = (typeof COLORS)[number];
export type Motif = (typeof MOTIFS)[number];

export type CatalogItem = {
    slug: string;
    category: Category;
    occasions: Occasion[];
    colors: Color[];
    motifType: Motif;
    hasImage: boolean;
    popularity: number;
};

export const recommend = {
    body: t.Object(
        {
            occasion: t.Enum([...OCCASIONS]),
            category: t.Optional(t.Enum([...CATEGORIES, "semua"])),
            color: t.Optional(t.Enum([...COLORS])),
            motif: t.Optional(t.Enum([...MOTIFS])),
            limit: t.Optional(t.Integer({ minimum: 1, maximum: 20 })),
        },
        { additionalProperties: false },
    ),
};

export type Recommend = typeof recommend;
export type Preferences = t.Static<typeof recommend.body>;
