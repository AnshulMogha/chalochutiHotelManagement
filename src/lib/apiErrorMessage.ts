import type { AxiosError } from "axios";
import type { ApiFailureResponse } from "@/services/api/types/api";

function fromAxiosError(err: unknown): ApiFailureResponse | null {
  if (!err || typeof err !== "object") return null;
  const data = (err as AxiosError<ApiFailureResponse>).response?.data;
  if (data && typeof data.message === "string" && data.message.trim()) {
    return data;
  }
  return null;
}

/** Errors rejected by {@link ApiClient} (not raw Axios errors). */
function fromApiClientReject(err: unknown): ApiFailureResponse | null {
  if (!err || typeof err !== "object") return null;
  const candidate = err as Partial<ApiFailureResponse>;
  if (typeof candidate.message !== "string" || !candidate.message.trim()) {
    return null;
  }
  return candidate as ApiFailureResponse;
}

export function getApiFailure(err: unknown): ApiFailureResponse | null {
  return fromApiClientReject(err) ?? fromAxiosError(err);
}

export function getApiErrorStatusCode(err: unknown): number {
  const failure = getApiFailure(err);
  return typeof failure?.statusCode === "number" ? failure.statusCode : 0;
}

export function getApiErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const failure = getApiFailure(err);
  if (!failure) {
    return fallback;
  }
  if (failure.statusCode === 500) {
    return "Something went wrong. Please try again.";
  }
  return failure.message.trim() || fallback;
}