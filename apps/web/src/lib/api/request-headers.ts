export function buildApiHeaders(
  userId: string,
  internalApiKey: string,
  init?: RequestInit,
): Headers {
  const headers = new Headers(init?.headers);

  if (init?.body !== undefined && init.body !== null && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  headers.set("x-internal-api-key", internalApiKey);
  headers.set("x-user-id", userId);
  return headers;
}
