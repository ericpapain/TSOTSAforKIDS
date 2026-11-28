import { getWebApiClient } from "./client";

export interface CanonicalNutrient {
  id: string;
  code: string;
  name: string;
  category?: string;
  reference_unit_code: string;
  plausible_min?: number;
  plausible_max?: number;
  is_tracked?: boolean;
}

export interface ProductNutrientInput {
  nutrient_code: string;
  nutrient_name?: string;
  value_per_100g: number;
  unit: string;
  basis?: string;
}

export interface ReferenceProduct {
  id: string;
  code?: string;
  name: string;
  product_type?: string;
  status: string;
  energy_kcal?: number;
  package_weight_grams?: number;
  spoons_equivalent?: number;
  base_unit?: string;
  manufacturer?: string;
  source_document?: string;
  description?: string;
  nutrients?: ProductNutrientInput[];
}

export interface ProductAssociation {
  id: string;
  product_id: string;
  food_id: string;
  food_name: string;
  portion_grams: number;
  spoons_equivalent: number;
  energy_kcal?: number | null;
  notes?: string | null;
}

export interface FoodItem {
  id: string;
  name: string;
  kind?: string;
  category?: string;
  status?: string;
}

export interface CreateProductPayload {
  name: string;
  code?: string;
  product_type: "reference" | "commercial" | "custom";
  description?: string;
  category?: string;
  package_weight_grams?: number;
  spoons_equivalent?: number;
  base_unit?: string;
  energy_kcal: number;
  source_document: string;
  status?: string;
  nutrients?: ProductNutrientInput[];
}

export interface CreateAssociationPayload {
  food_id: string;
  portion_grams: number;
  spoons_equivalent: number;
  energy_kcal?: number;
  notes?: string;
}

interface GenericClient {
  GET: (url: string) => Promise<{ data?: unknown; error?: unknown }>;
  POST: (url: string, opts?: { body?: unknown }) => Promise<{ data?: unknown; error?: unknown }>;
  DELETE: (url: string) => Promise<{ data?: unknown; error?: unknown }>;
}

function getRawClient(): GenericClient {
  return getWebApiClient().client as unknown as GenericClient;
}

export async function listProducts(): Promise<ReferenceProduct[]> {
  try {
    const res = await getRawClient().GET("/v1/products");
    return (res.data as ReferenceProduct[]) || [];
  } catch {
    return [];
  }
}

export async function getProductDetail(productId: string): Promise<ReferenceProduct | null> {
  try {
    const res = await getRawClient().GET(`/v1/products/${productId}`);
    return (res.data as ReferenceProduct) || null;
  } catch {
    return null;
  }
}

export async function listNutrients(): Promise<CanonicalNutrient[]> {
  try {
    const res = await getRawClient().GET("/v1/nutrients?tracked_only=false");
    return (res.data as CanonicalNutrient[]) || [];
  } catch {
    return [];
  }
}

export async function listFoods(): Promise<FoodItem[]> {
  try {
    const res = await getRawClient().GET("/v1/foods?limit=100");
    const data = res.data as { items?: FoodItem[] } | undefined;
    return data?.items || [];
  } catch {
    return [];
  }
}

export async function listProductAssociations(productId: string): Promise<ProductAssociation[]> {
  try {
    const res = await getRawClient().GET(`/v1/products/${productId}/associations`);
    return (res.data as ProductAssociation[]) || [];
  } catch {
    return [];
  }
}

export async function createProductAssociation(
  productId: string,
  payload: CreateAssociationPayload
): Promise<void> {
  const res = await getRawClient().POST(`/v1/products/${productId}/associations`, {
    body: payload,
  });
  if (res.error) throw res.error;
}

export async function deleteProductAssociation(
  productId: string,
  foodId: string
): Promise<void> {
  const res = await getRawClient().DELETE(`/v1/products/${productId}/associations/${foodId}`);
  if (res.error) throw res.error;
}

export async function createReferenceProduct(
  payload: CreateProductPayload
): Promise<ReferenceProduct> {
  const res = await getRawClient().POST("/v1/admin/reference-products", {
    body: payload,
  });
  if (res.error) throw res.error;
  return res.data as ReferenceProduct;
}
