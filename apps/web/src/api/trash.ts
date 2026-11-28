import { getWebApiClient } from "./client";

export interface TrashedChildItem {
  id: string;
  pseudonym: string;
  first_name: string;
  birth_date: string;
  sex: string;
  status: string;
  deleted_at?: string | null;
}

export interface TrashedParentFamilyItem {
  parent_id: string;
  parent_name: string;
  parent_email?: string | null;
  parent_phone?: string | null;
  locality?: string | null;
  deleted_at?: string | null;
  deleted_by_name?: string | null;
  children: TrashedChildItem[];
}

export async function listTrashItems(): Promise<TrashedParentFamilyItem[]> {
  try {
    const client = getWebApiClient().client;
    const res = await (client as unknown as {
      GET: (url: string) => Promise<{ data?: TrashedParentFamilyItem[]; error?: unknown }>;
    }).GET("/v1/trash/items");
    if (res.error) throw res.error;
    return res.data || [];
  } catch {
    return [];
  }
}

export async function restoreTrashedParent(parentId: string): Promise<void> {
  const client = getWebApiClient().client;
  const res = await (client as unknown as {
    POST: (url: string) => Promise<{ data?: unknown; error?: unknown }>;
  }).POST(`/v1/trash/parents/${parentId}/restore`);
  if (res.error) throw res.error;
}

export async function permanentlyDeleteParent(parentId: string): Promise<void> {
  const client = getWebApiClient().client;
  const res = await (client as unknown as {
    DELETE: (url: string) => Promise<{ data?: unknown; error?: unknown }>;
  }).DELETE(`/v1/trash/parents/${parentId}`);
  if (res.error) throw res.error;
}
