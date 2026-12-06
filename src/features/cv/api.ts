import { del, get, patch, post, requestJson } from "@/lib/api/client";
import type { CvAdviceResponse, CvStatus } from "./types";

export async function getCvStatus(): Promise<CvStatus> {
  const { data } = await get<CvStatus>("/api/cv/profile");
  return data;
}

export async function uploadCv(
  file: File,
  consent: boolean,
  label: string
): Promise<CvStatus> {
  const form = new FormData();
  form.set("file", file);
  form.set("consent", consent ? "true" : "false");
  form.set("label", label);

  const { data } = await requestJson<CvStatus>("/api/cv/profiles", {
    method: "POST",
    body: form,
  });
  return data;
}

export async function deleteCv(profileId: number): Promise<CvStatus> {
  const { data } = await del<CvStatus>(`/api/cv/profiles/${profileId}`);
  return data;
}

export async function renameCv(profileId: number, label: string): Promise<CvStatus> {
  const { data } = await patch<CvStatus>(`/api/cv/profiles/${profileId}`, { label });
  return data;
}

export async function makeCvDefault(profileId: number): Promise<CvStatus> {
  const { data } = await patch<CvStatus>(`/api/cv/profiles/${profileId}`, {
    isDefault: true,
  });
  return data;
}

export async function requestCvAdvice(
  offerId: string,
  includeLetter: boolean,
  profileId?: number
): Promise<CvAdviceResponse> {
  const { data } = await post<CvAdviceResponse>(`/api/offers/${offerId}/cv-advice`, {
    includeLetter,
    ...(profileId ? { profileId } : {}),
  });
  return data;
}
