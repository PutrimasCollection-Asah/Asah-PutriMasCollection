import type { Request, Response } from "express";
import type { ValidatedHandler } from "../../middlewares/validation.ts";
import { UnsupportedMediaType } from "../../shared/errors/error.ts";
import { adminOf } from "../auth_sessions/guard.ts";
import type * as schema from "./schema.ts";
import type { ProductDeps } from "./service.ts";
import * as service from "./service.ts";

export function createPublicHandlers(deps: ProductDeps) {
    /** GET /v1/catalog: produk yang ditampilkan di website, beserta stok. */
    const catalog = async (_req: Request, res: Response) => {
        const products = await service.listPublic(deps);
        // Selalu cek ulang ke server (ETag) agar perubahan admin langsung terlihat.
        res.setHeader("Cache-Control", "no-cache");
        res.status(200).json({ products });
    };

    /** GET /v1/media/:id: foto unggahan admin. Isinya tidak pernah berubah. */
    const media: ValidatedHandler<schema.Media> = async (_req, res) => {
        const { id } = res.locals.input.params;
        const file = await service.getMedia(deps, id);
        res.setHeader("Content-Type", file.mime);
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.status(200).end(Buffer.from(file.bytes));
    };

    return { catalog, media };
}

export function createAdminHandlers(deps: ProductDeps) {
    const list = async (_req: Request, res: Response) => {
        res.status(200).json({ products: await service.listAdmin(deps) });
    };

    const detail: ValidatedHandler<schema.ProductById> = async (_req, res) => {
        const { id } = res.locals.input.params;
        res.status(200).json(await service.getAdmin(deps, id));
    };

    const create: ValidatedHandler<schema.CreateProduct> = async (_req, res) => {
        const { body } = res.locals.input;
        res.status(201).json(await service.createProduct(deps, body));
    };

    const update: ValidatedHandler<schema.UpdateProduct> = async (_req, res) => {
        const { params, body } = res.locals.input;
        res.status(200).json(await service.updateProduct(deps, params.id, body));
    };

    const stock: ValidatedHandler<schema.SetStock> = async (_req, res) => {
        const { params, body } = res.locals.input;
        res.status(200).json(await service.setStock(deps, params.id, body.stock));
    };

    const remove: ValidatedHandler<schema.ProductById> = async (_req, res) => {
        await service.deleteProduct(deps, res.locals.input.params.id);
        res.status(204).end();
    };

    /** POST /admin/media: body berupa file gambar mentah (Content-Type image/*). */
    const upload = async (req: Request, res: Response) => {
        if (!Buffer.isBuffer(req.body))
            throw new UnsupportedMediaType("Kirim file foto JPG, PNG, atau WebP.");
        const result = await service.uploadMedia(deps, new Uint8Array(req.body), adminOf(res).id);
        res.status(201).json(result);
    };

    return { list, detail, create, update, stock, remove, upload };
}
