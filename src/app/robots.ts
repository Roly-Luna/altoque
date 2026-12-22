import type { MetadataRoute } from "next";

/** Lo privado no aparece en buscadores. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/panel", "/api/", "/p/"] } };
}
