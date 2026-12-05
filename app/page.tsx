import type { Metadata } from "next";
import PWALandingPage from "@/components/PWALandingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { getEnglishLandingMetadata, getLandingJsonLd } from "@/lib/seo";

export const metadata: Metadata = getEnglishLandingMetadata();

export default function LandingPage() {
  const jsonLd = getLandingJsonLd("en");

  return (
    <>
      <JsonLd data={jsonLd} />
      <PWALandingPage />
    </>
  );
}
