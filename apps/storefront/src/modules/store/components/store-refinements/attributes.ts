import { PRODUCT_INDEX_NAME, priceAttribute } from "@lib/search-client"

export const OPTION_VALUES_ATTRIBUTE = "option_values"
export const CATEGORY_ATTRIBUTE = "category"
// The index calls the product's tags "labels".
export const LABELS_ATTRIBUTE = "labels"
export const DEFAULT_STORE_SORT = `${PRODUCT_INDEX_NAME}/sort/created_at:desc`

export const getSortOptions = (currencyCode: string) => {
  const minPrice = priceAttribute("min_price", currencyCode)

  return [
    { value: PRODUCT_INDEX_NAME, label: "관련도순" },
    {
      value: DEFAULT_STORE_SORT,
      label: "신상품순",
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:asc`,
      label: "낮은가격순",
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:desc`,
      label: "높은가격순",
    },
    { value: `${PRODUCT_INDEX_NAME}/sort/title:asc`, label: "상품명 오름차순" },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/title:desc`,
      label: "상품명 내림차순",
    },
  ]
}
