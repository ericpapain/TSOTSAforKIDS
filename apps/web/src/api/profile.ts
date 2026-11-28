import { getWebApiClient } from "./client";

export interface UserFullProfile {
  id: string;
  display_name: string;
  first_name?: string | null;
  last_name?: string | null;
  locality?: string | null;
  language: string;
  preferred_locale: "fr" | "en";
  status: string;
  email?: string | null;
  phone?: string | null;
  roles: string[];
  permissions: string[];
  is_verified_caregiver: boolean;
}

export interface ProfileUpdatePayload {
  first_name?: string;
  last_name?: string;
  phone?: string;
  locality?: string;
  preferred_locale?: "fr" | "en";
}

export async function getMyProfile(): Promise<UserFullProfile> {
  const client = getWebApiClient().client;
  const res = await (client as unknown as {
    GET: (url: string) => Promise<{ data?: UserFullProfile; error?: unknown }>;
  }).GET("/v1/me");
  if (res.error) throw res.error;
  return res.data!;
}

export async function updateMyProfile(payload: ProfileUpdatePayload): Promise<UserFullProfile> {
  const client = getWebApiClient().client;
  const res = await (client as unknown as {
    PUT: (url: string, opts: { body: unknown }) => Promise<{ data?: UserFullProfile; error?: unknown }>;
  }).PUT("/v1/me/profile", {
    body: payload,
  });
  if (res.error) throw res.error;
  return res.data!;
}

export async function changeMyPassword(oldPassword: string, newPassword: string): Promise<string> {
  const client = getWebApiClient().client;
  const res = await (client as unknown as {
    POST: (url: string, opts: { body: unknown }) => Promise<{ data?: { message: string }; error?: { detail?: string } }>;
  }).POST("/v1/me/change-password", {
    body: {
      old_password: oldPassword,
      new_password: newPassword,
    },
  });
  if (res.error) {
    throw new Error(res.error?.detail || "Erreur lors du changement de mot de passe");
  }
  return res.data?.message || "Mot de passe modifié avec succès";
}
