import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkProductsToSalesChannelWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

const fixtures = [
  {
    title: "베이직 셔츠",
    slug: "basic-shirt",
    description:
      "깔끔한 기본 디자인으로 다양한 하의와 편안하게 매치할 수 있는 데일리 셔츠입니다.",
    price: 30000,
    sizes: ["S"],
    category: "Shirts",
  },
  {
    title: "베이직 클래식 린넨 셔츠",
    slug: "basic-classic-linen-shirt",
    description:
      "린넨 특유의 자연스러운 질감에 클래식한 분위기를 더한 셔츠입니다.",
    price: 42000,
    sizes: ["S", "M"],
    category: "Shirts",
  },
  {
    title: "베이직 클래식 프리미엄 린넨 셔츠",
    slug: "basic-classic-premium-linen-shirt",
    description:
      "정돈된 클래식 스타일과 린넨의 자연스러운 매력을 담은 프리미엄 린넨 셔츠입니다.",
    price: 36000,
    sizes: ["M", "L"],
    category: "Shirts",
  },
  {
    title: "린넨 트레이닝 팬츠",
    slug: "linen-training-pants",
    description:
      "린넨 소재의 자연스러운 분위기와 트레이닝 팬츠의 편안한 스타일을 담았습니다.",
    price: 37000,
    sizes: ["S", "L"],
    category: "Pants",
  },
  {
    title: "트레이닝 스웨트팬츠",
    slug: "training-sweatpants",
    description:
      "가벼운 운동부터 일상 속 휴식까지 함께하기 좋은 캐주얼 스웨트팬츠입니다.",
    price: 33000,
    sizes: ["M", "XL"],
    category: "Sweatpants",
  },
  {
    title: "트레이닝 스웨트셔츠",
    slug: "training-sweatshirt",
    description:
      "팬츠와 간편하게 매치해 데일리 룩을 완성할 수 있는 트레이닝 스웨트셔츠입니다.",
    price: 27000,
    sizes: ["S", "XL"],
    category: "Sweatshirts",
  },
  {
    title: "기모 스웨트팬츠",
    slug: "fleece-lined-sweatpants",
    description:
      "쌀쌀한 날 편안한 캐주얼 룩으로 즐기기 좋은 기모 스웨트팬츠입니다.",
    price: 39000,
    sizes: ["L"],
    category: "Sweatpants",
  },
  {
    title: "코튼 팬츠",
    slug: "cotton-pants",
    description:
      "순면 소재로 일상 속 다양한 상의와 자연스럽게 어울리는 코튼 팬츠입니다.",
    price: 21000,
    sizes: ["XL"],
    category: "Pants",
  },
  {
    title: "라온 스웨트팬츠",
    slug: "raon-sweatpants",
    description:
      "산책과 휴식 등 여유로운 일상을 위한 편안한 분위기의 라온 스웨트팬츠입니다.",
    price: 31500,
    sizes: ["XL"],
    category: "Sweatpants",
  },
]

export default async function initialDataSeed({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const sales = container.resolve(Modules.SALES_CHANNEL)
  const stores = container.resolve(Modules.STORE)
  const regions = container.resolve(Modules.REGION)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const inventory = container.resolve(Modules.INVENTORY)
  const productService = container.resolve(Modules.PRODUCT)
  const search = container.resolve(Modules.SEARCH)

  // Await initialization before product events attempt to update the index.
  const searchPlan = await search.createIndexMigrationPlan()
  await search.executeIndexMigrationPlan(
    searchPlan.filter((action) => action.index === "product" && action.action !== "drop"),
  )
  await search.reindex({ index: "product" })

  let [channel] = await sales.listSalesChannels({ name: "한국 세일즈 채널" })
  if (!channel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "한국 세일즈 채널" }] },
    })
    channel = result[0]
  }

  const apiKeys = await container
    .resolve(Modules.API_KEY)
    .listApiKeys({ type: "publishable" })
  let apiKey = apiKeys.find((key) => !key.revoked_at)
  if (!apiKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "한국 Publishable API Key",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    })
    apiKey = result[0]
  }
  const { data: keysWithChannels } = await query.graph({
    entity: "api_key",
    fields: ["id", "sales_channels.id"],
    filters: { id: apiKey.id },
  })
  const otherChannelIds = (keysWithChannels[0]?.sales_channels ?? [])
    .filter((linkedChannel) => linkedChannel && linkedChannel.id !== channel.id)
    .map((linkedChannel) => linkedChannel!.id)
  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: apiKey.id, add: [channel.id], remove: otherChannelIds },
  })

  const currencies = [{ currency_code: "krw", is_default: true }]
  const [store] = await stores.listStores({})
  if (store) {
    await stores.updateStores(store.id, {
      name: "한국 스토어",
      supported_currencies: currencies,
      default_sales_channel_id: channel.id,
    })
  } else {
    await createStoresWorkflow(container).run({
      input: {
        stores: [
          {
            name: "한국 스토어",
            supported_currencies: currencies,
            default_sales_channel_id: channel.id,
          },
        ],
      },
    })
  }

  let [region] = await regions.listRegions({ name: "한국" })
  if (!region) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "한국",
            currency_code: "krw",
            countries: ["kr"],
            payment_providers: ["pp_system_default"],
          },
        ],
      },
    })
    region = result[0]
  } else {
    await regions.updateRegions(region.id, {
      currency_code: "krw",
      countries: ["kr"],
    })
  }
  const taxRegions = await container
    .resolve(Modules.TAX)
    .listTaxRegions({ country_code: "kr" })
  if (!taxRegions.length) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "kr", provider_id: "tp_system" }],
    })
  }

  let [location] = await container
    .resolve(Modules.STOCK_LOCATION)
    .listStockLocations({ name: "한국 웨어하우스" })
  if (!location) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: "한국 웨어하우스",
            address: {
              city: "대한민국",
              country_code: "KR",
              address_1: "서울특별시",
            },
          },
        ],
      },
    })
    location = result[0]
  }
  const providerLink = {
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  }
  if (!(await link.list(providerLink)).length) await link.create(providerLink)

  const [shippingProfile] = await fulfillment.listShippingProfiles({
    type: "default",
  })
  if (!shippingProfile)
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Run Medusa database migrations to create the default shipping profile",
    )
  let [fulfillmentSet] = await fulfillment.listFulfillmentSets(
    { name: "한국 웨어하우스 딜리버리" },
    { relations: ["service_zones"] },
  )
  if (!fulfillmentSet) {
    fulfillmentSet = await fulfillment.createFulfillmentSets({
      name: "한국 웨어하우스 딜리버리",
      type: "shipping",
      service_zones: [
        { name: "한국", geo_zones: [{ country_code: "kr", type: "country" }] },
      ],
    })
  }
  const fulfillmentLink = {
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
  }
  if (!(await link.list(fulfillmentLink)).length)
    await link.create(fulfillmentLink)
  const zone = fulfillmentSet.service_zones[0]
  const existingShippingOptions = await fulfillment.listShippingOptions({
    service_zone: { id: zone.id },
  })
  for (const type of [
    { label: "Standard", description: "Ship in 2-3 days.", code: "standard" },
    { label: "Express", description: "Ship in 24 hours.", code: "express" },
  ]) {
    const name = type.label + " Shipping"
    if (existingShippingOptions.some((option) => option.name === name)) continue
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name,
          type,
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: zone.id,
          shipping_profile_id: shippingProfile.id,
          prices: [
            { currency_code: "krw", amount: 10 },
            { region_id: region.id, amount: 10 },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        },
      ],
    })
  }
  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: location.id, add: [channel.id] },
  })

  const categories = await productService.listProductCategories({})
  for (const name of ["Shirts", "Sweatshirts", "Pants", "Merch"]) {
    if (categories.some((category) => category.name === name)) continue
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: { product_categories: [{ name, is_active: true }] },
    })
    categories.push(...result)
  }

  let [clothingType] = await productService.listProductTypes({ value: "의류" })
  if (!clothingType)
    clothingType = await productService.createProductTypes({ value: "의류" })

  const productIds: string[] = []
  for (const [index, fixture] of fixtures.entries()) {
    const handle = fixture.slug
    const legacyHandle = "notion-fixture-" + String.fromCharCode(97 + index)
    const matches = await productService.listProducts(
      { handle: [handle, legacyHandle] },
      { relations: ["variants"] },
    )
    if (matches.length > 1) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Duplicate fixture handles for " + fixture.title,
      )
    }
    let [product] = matches
    if (!product) {
      const url =
        "http://localhost:9000/static/fixtures/" +
        encodeURIComponent(fixture.title) +
        ".png"
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: fixture.title,
              handle,
              external_id: String.fromCharCode(65 + index),
              ...{ created_at: new Date(Date.UTC(2026, 10, 11, 3, index)) },
              status: ProductStatus.PUBLISHED,
              thumbnail: url,
              images: [{ url }],
              shipping_profile_id: shippingProfile.id,
              category_ids: [
                categories.find(
                  (category) => category.name === fixture.category,
                )!.id,
              ],
              sales_channels: [{ id: channel.id }],
              options: [{ title: "Size", values: fixture.sizes }],
              variants: fixture.sizes.map((size) => ({
                title: size,
                sku: fixture.slug + "-" + size.toLowerCase(),
                manage_inventory: true,
                options: { Size: size },
                prices: [{ currency_code: "krw", amount: fixture.price }],
              })),
            },
          ],
        },
      })
      product = result[0]
    }
    if (product.handle !== handle) {
      await productService.updateProducts(product.id, { handle })
    }
    await productService.updateProducts(product.id, {
      material: fixture.title.includes("린넨")
        ? "린넨 100%"
        : fixture.title.includes("코튼")
          ? "순면 100%"
          : "면 50%, 폴리에스테르 50%",
      weight: 400,
      origin_country: "kr",
      type_id: clothingType.id,
      description: fixture.description,
      metadata: {
        ...product.metadata,
        size_description: "상품 별 사이즈 참고",
      },
    })
    productIds.push(product.id)
    await linkProductsToSalesChannelWorkflow(container).run({
      input: { id: channel.id, add: [product.id] },
    })
    for (const variant of product.variants) {
      await productService.updateProductVariants(variant.id, {
        sku: fixture.slug + "-" + variant.title.toLowerCase(),
        manage_inventory: true,
      })
    }
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["variants.inventory_items.inventory_item_id"],
    filters: { id: productIds },
  })
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      for (const item of variant.inventory_items ?? []) {
        if (!item) continue
        const inventoryItemId = item.inventory_item_id
        const [level] = await inventory.listInventoryLevels({
          inventory_item_id: inventoryItemId,
          location_id: location.id,
        })
        if (!level) {
          await inventory.createInventoryLevels({
            inventory_item_id: inventoryItemId,
            location_id: location.id,
            stocked_quantity: 10,
          })
        }
      }
    }
  }
  await container.resolve(Modules.SEARCH).ingest({
    name: "product.created",
    data: productIds.map((id) => ({ id })),
  } as never)
  logger.info("한국 스토어 및 상품 9개 시드 완료")
}
