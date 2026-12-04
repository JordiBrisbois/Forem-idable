import { del, get, post, requestJson } from "@/lib/api/client";
import type { CvAdviceResponse, CvStatus } from "./types";

export async function getCvStatus(): Promise<CvStatus> {
  const { data } = await get<CvStatus>("/api/cv/profile");
  return data;
}

export async function uploadCv(file: File, consent: boolean): Promise<CvStatus> {
  const form = new FormData();
  form.set("file", file);
  form.set("consent", consent ? "true" : "false");

  const { data } = await requestJson<CvStatus>("/api/cv/profile", {
    method: "POST",
    body: form,
  });
  return data;
}

export async function deleteCv(): Promise<void> {
  await del("/api/cv/profile");
}

export async function requestCvAdvice(
  offerId: string,
  includeLetter: boolean
): Promise<CvAdviceResponse> {
  const { data } = await post<CvAdviceResponse>(`/api/offers/${offerId}/cv-advice`, {
    includeLetter,
  });
  return data;
}
