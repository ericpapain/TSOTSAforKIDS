import { getWebApiClient } from "./client";

export interface ApiInAppNotification {
  id: string;
  category: "intake" | "reminder" | "alert" | "system";
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export async function listInAppNotifications(): Promise<ApiInAppNotification[]> {
  try {
    const client = getWebApiClient().client;
    const res = await (client as unknown as {
      GET: (url: string) => Promise<{ data: ApiInAppNotification[] }>;
    }).GET("/v1/in-app-notifications");
    return res.data || [];
  } catch {
    return [];
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  try {
    const client = getWebApiClient().client;
    await (client as unknown as {
      POST: (url: string) => Promise<unknown>;
    }).POST("/v1/in-app-notifications/read-all");
  } catch {
    // Ignore offline error
  }
}
