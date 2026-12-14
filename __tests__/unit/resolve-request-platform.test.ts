import { resolveRequestFeaturePlatform } from "@/lib/features/resolve-request-platform";

function makeRequest(opts: {
  url?: string;
  authorization?: string | null;
}) {
  const headers = new Map<string, string>();
  if (opts.authorization) {
    headers.set("authorization", opts.authorization);
  }
  return {
    url: opts.url ?? "http://localhost/api/ai/advisor",
    headers: {
      get: (key: string) => headers.get(key.toLowerCase()) ?? null,
    },
  } as any;
}

describe("resolveRequestFeaturePlatform", () => {
  it("defaults session/web requests to web", () => {
    expect(resolveRequestFeaturePlatform(makeRequest({}))).toBe("web");
  });

  it("defaults Bearer JWT requests to mobile", () => {
    expect(
      resolveRequestFeaturePlatform(
        makeRequest({ authorization: "Bearer token" })
      )
    ).toBe("mobile");
  });

  it("allows ?platform= to override Bearer default", () => {
    expect(
      resolveRequestFeaturePlatform(
        makeRequest({
          url: "http://localhost/api/ai/advisor?platform=web",
          authorization: "Bearer token",
        })
      )
    ).toBe("web");
  });

  it("allows ?platform=mobile on web session requests", () => {
    expect(
      resolveRequestFeaturePlatform(
        makeRequest({
          url: "http://localhost/api/ai/advisor?platform=mobile",
        })
      )
    ).toBe("mobile");
  });

  it("defaults to web when request.url is missing", () => {
    expect(
      resolveRequestFeaturePlatform(
        makeRequest({ url: undefined as unknown as string })
      )
    ).toBe("web");
  });
});
