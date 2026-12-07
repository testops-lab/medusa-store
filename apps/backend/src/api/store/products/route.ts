import type { MedusaResponse } from "@medusajs/framework/http"
import type { HttpTypes } from "@medusajs/framework/types"
import { GET as listProducts } from "@medusajs/medusa/api/store/products/route"

type Category = HttpTypes.StoreProductCategory & {
  is_active: boolean
  is_internal: boolean
}

export async function GET(
  req: Parameters<typeof listProducts>[0],
  res: MedusaResponse,
) {
  req.queryConfig.fields = [
    ...new Set([
      ...req.queryConfig.fields,
      "categories.id",
      "categories.name",
      "categories.is_active",
      "categories.is_internal",
    ]),
  ]

  const send = res.json.bind(res)
  res.json = (body: HttpTypes.StoreProductListResponse) => {
    if (!Array.isArray(body?.products)) {
      return send(body)
    }
    const products = body.products.map((product) => ({
      ...product,
      categories: ((product.categories ?? []) as Category[]).map(
        ({ id, name, is_active, is_internal }) => ({
          id,
          name,
          is_active,
          is_internal,
        }),
      ),
    }))
    return send({ ...body, products })
  }

  return listProducts(req, res)
}
