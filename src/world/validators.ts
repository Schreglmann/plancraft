type Header = string | string[] | null | undefined;

// Only a single quoted tag is carried back to the fixed upstream tile URL.
export function validators(etag: Header, lastModified: Header) {
  const date =
    typeof lastModified === "string" && lastModified.length === 29
      ? new Date(lastModified)
      : undefined;
  return {
    etag:
      typeof etag === "string" &&
      /^(?:W\/)?"[\x21\x23-\x7e]{0,192}"$/.test(etag)
        ? etag
        : undefined,
    lastModified:
      typeof lastModified === "string" && date?.toUTCString() === lastModified
        ? lastModified
        : undefined,
  };
}

export function conditions(
  etag: Header,
  lastModified: Header,
): Record<string, string> {
  const value = validators(etag, lastModified);
  if (value.etag) return { "If-None-Match": value.etag };
  if (value.lastModified) return { "If-Modified-Since": value.lastModified };
  return {};
}
