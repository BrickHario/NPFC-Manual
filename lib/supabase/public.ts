import { createServerClient } from "@supabase/ssr";

export function createPublicClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
      global: {
        fetch: (input, init) => {
          const url = new URL(input instanceof Request ? input.url : String(input));
          const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();

          if (method !== "GET" || !url.pathname.startsWith("/rest/v1/")) {
            return fetch(input, init);
          }

          return fetch(input, {
            ...init,
            cache: "force-cache",
            next: { revalidate: 3600, tags: ["npfc-public-data"] },
          });
        },
      },
    },
  );
}
