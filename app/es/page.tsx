import type { Metadata } from "next";
import PWALandingPage from "@/components/PWALandingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { getLandingJsonLd, getSpanishLandingMetadata } from "@/lib/seo";

export const metadata: Metadata = getSpanishLandingMetadata();

export default function SpanishLandingPage() {
  const jsonLd = getLandingJsonLd("es");

  return (
    <>
      <JsonLd data={jsonLd} />
      <PWALandingPage />
    </>
  );
}
