"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Crown, ArrowRight } from "lucide-react";
import { AppIcon } from "@/components/ui/app-icon";
import { useTranslation } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function LoginPage() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const localePrefix = pathname?.startsWith("/es") ? "/es" : "";
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      await signIn("google", {
        callbackUrl: "/budget",
        redirect: true,
      });
    } catch (error) {
      console.error("Sign in error:", error);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-border bg-card/95 backdrop-blur-sm">
        <CardHeader className="text-center space-y-4 pb-6">
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-accent text-accent-foreground rounded-full flex items-center justify-center shadow-lg">
              <Crown className="h-8 w-8" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-center gap-3 mb-2">
              <AppIcon size={36} className="h-7 w-7 sm:h-9 sm:w-9" />
              <CardTitle className="text-2xl font-bold text-foreground">
                {t("welcomeToSinFuga")}
              </CardTitle>
            </div>
            <p className="text-muted-foreground text-sm">
              {t("signInToStartManaging")}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <Button
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full font-medium py-3 text-base shadow-lg hover:shadow-xl"
            size="lg"
          >
            {isLoading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                <span>{t("loading")}</span>
              </div>
            ) : (
              <>
                <svg className="mr-3 h-5 w-5" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {t("signInWithGoogle")}
                <ArrowRight className="h-4 w-4 ml-2" />
              </>
            )}
          </Button>

          <div className="text-center">
            <p className="text-muted-foreground text-xs">
              {t("agreeToTermsPrefix")}{" "}
              <Link
                href={`${localePrefix}/terms`}
                className="text-foreground hover:underline font-medium"
              >
                {t("termsOfService")}
              </Link>{" "}
              {t("agreeToTermsAnd")}{" "}
              <Link
                href={`${localePrefix}/privacy`}
                className="text-foreground hover:underline font-medium"
              >
                {t("privacyPolicy")}
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
