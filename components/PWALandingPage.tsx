'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowRight, 
  Download, 
  Smartphone, 
  Zap, 
  Shield, 
  Wifi, 
  Home,
  Check,
  Share,
  Plus,
  Menu,
  X
} from 'lucide-react';
import { AppIcon } from '@/components/ui/app-icon';
import { usePWAStatus } from '@/hooks/usePWAStatus';
import { useViewport } from '@/hooks/useViewport';
import ThemeToggle from '@/components/ThemeToggle';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useTranslation } from '@/lib/i18n';
import { usePathname } from 'next/navigation';
import { LandingFaq } from '@/components/marketing/LandingFaq';
import { ReferralInviteBanner } from '@/components/referral/ReferralInviteBanner';
import {
  REFERRAL_QUERY_PARAM,
  normalizeReferralCode,
} from '@/lib/referrals/constants';

export default function PWALandingPage() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const localePrefix = pathname?.startsWith('/es') ? '/es' : '';
  const { data: session } = useSession();
  const { isMobile } = useViewport();
  const pwaStatus = usePWAStatus();
  const [showInstallInstructions, setShowInstallInstructions] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [referralQuery, setReferralQuery] = useState("");

  useEffect(() => {
    const code = normalizeReferralCode(
      new URLSearchParams(window.location.search).get(REFERRAL_QUERY_PARAM)
    );
    setReferralQuery(code ? `?${REFERRAL_QUERY_PARAM}=${code}` : "");
  }, []);

  // Show PWA-first experience only for logged-in mobile users who haven't installed the app
  const shouldShowPWAFirst = Boolean(session) && pwaStatus.shouldShowPWAFirst && isMobile;

  const handleInstall = async () => {
    if (pwaStatus.pwaInstall.deferredPrompt) {
      await pwaStatus.pwaInstall.handleInstall();
    } else {
      setShowInstallInstructions(true);
    }
  };

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/" });
  };

  const handleLaunchApp = () => {
    if (session) {
      window.location.href = "/budget";
    } else {
      window.location.href = `/auth/login${referralQuery}`;
    }
  };

  // PWA-First Mobile Experience
  if (shouldShowPWAFirst) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20 flex flex-col">
        <ReferralInviteBanner />
        {/* Mobile Header */}
        <header className="border-b border-border bg-background/95 backdrop-blur-xl sticky top-0 z-50">
          <div className="container mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AppIcon size={24} className="h-6 w-6" />
                <h1 className="text-lg font-bold text-foreground">{t('appName')}</h1>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle menu"
                aria-expanded={mobileMenuOpen}
                className="btn-compact inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/60 bg-white/10 text-foreground hover:bg-white/20 transition-colors"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
            {mobileMenuOpen && (
              <div className="mt-3 pt-3 border-t border-border/60 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <LanguageSwitcher />
                  <ThemeToggle />
                </div>
                {session && (
                  <Button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    variant="ghost"
                    size="sm"
                    className="w-full"
                  >
                    {t('signOut')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          {/* PWA Installation Hero */}
          <div className="max-w-md mx-auto space-y-6">
            <div className="w-20 h-20 mx-auto bg-accent text-accent-foreground rounded-full flex items-center justify-center shadow-lg">
              <Smartphone className="h-10 w-10" />
            </div>
            
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-foreground">
                {t('installSinFuga')}
              </h1>
              <p className="text-muted-foreground text-sm">
                {t('getTheFullAppExperience')}
              </p>
            </div>

            {/* PWA Benefits */}
            <div className="space-y-3">
              {pwaStatus.installBenefits.common.map((benefit, index) => (
                <div key={index} className="flex items-center gap-3 text-left">
                  <div className="w-6 h-6 bg-accent text-accent-foreground rounded-full flex items-center justify-center flex-shrink-0">
                    <Check className="h-3 w-3" />
                  </div>
                  <span className="text-muted-foreground text-sm">{benefit}</span>
                </div>
              ))}
            </div>

            {/* Install Button */}
            <div className="space-y-3">
              {pwaStatus.isInstallable ? (
                <Button
                  onClick={handleInstall}
                  className="w-full font-medium py-3 text-base shadow-lg hover:shadow-xl"
                  size="lg"
                >
                  <Download className="h-5 w-5 mr-2" />
                  {t('installApp')}
                </Button>
              ) : (
                <Button
                  onClick={() => setShowInstallInstructions(true)}
                  className="w-full font-medium py-3 text-base shadow-lg hover:shadow-xl"
                  size="lg"
                >
                  <Share className="h-5 w-5 mr-2" />
                  {t('showInstallInstructions')}
                </Button>
              )}

              <Button
                onClick={handleLaunchApp}
                variant="outline"
                className="w-full"
                size="lg"
              >
                {t('continueInBrowser')}
              </Button>
            </div>
          </div>

          {/* Install Instructions Modal */}
          {showInstallInstructions && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <Card className="w-full max-w-sm bg-card border-border">
                <CardHeader className="text-center">
                  <CardTitle className="text-lg">{t('installInstructions')}</CardTitle>
                  <CardDescription>
                    {t('showInstallInstructions')} SinFuga
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {pwaStatus.installInstructions.map((instruction) => (
                    <div key={instruction.step} className="flex items-start gap-3">
                      <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                        {instruction.step}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{instruction.icon}</span>
                          <h4 className="font-medium text-sm">{instruction.title}</h4>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {instruction.description}
                        </p>
                      </div>
                    </div>
                  ))}
                  <Button
                    onClick={() => setShowInstallInstructions(false)}
                    className="w-full mt-4"
                    size="sm"
                  >
                    {t('gotIt')}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    );
  }

  // Standard Desktop/Web Experience
  return (
    <div className="min-h-screen gradient-bg-dark flex flex-col">
      <ReferralInviteBanner />
      <header className="border-b border-white/10 dark:border-white/10 bg-white/5 dark:bg-white/5 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto px-3 sm:px-6 py-2.5 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="flex items-center gap-1.5 sm:gap-3 shrink-0 hover:opacity-90 transition-opacity"
            >
              <AppIcon size={40} className="h-7 w-7 sm:h-9 sm:w-9 md:h-10 md:w-10 shrink-0" />
              <h1 className="text-base sm:text-2xl font-bold heading-gradient whitespace-nowrap">
                SinFuga
              </h1>
            </Link>
            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <div className="hidden sm:flex items-center gap-4">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLaunchApp();
                }}
                className="btn-compact w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 rounded-lg hover:bg-slate-800 dark:hover:bg-gray-100 transition-all duration-200 text-sm shadow-lg font-medium"
              >
                <span>{t('launchApp')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {session ? (
                <button
                  onClick={handleSignOut}
                  className="hidden sm:inline-flex items-center gap-1.5 bg-white/10 dark:bg-white/10 backdrop-blur-sm text-slate-900 dark:text-white border border-gray-300/50 dark:border-white/20 px-4 py-2 rounded-lg hover:bg-white/20 dark:hover:bg-white/20 transition-all duration-200 text-sm whitespace-nowrap"
                >
                  <span>{t('signOut')}</span>
                </button>
              ) : (
                <Link
                  href={`/auth/login${referralQuery}`}
                  className="hidden sm:inline-flex items-center gap-1.5 bg-white/10 dark:bg-white/10 backdrop-blur-sm text-slate-900 dark:text-white border border-gray-300/50 dark:border-white/20 px-4 py-2 rounded-lg hover:bg-white/20 dark:hover:bg-white/20 transition-all duration-200 text-sm whitespace-nowrap"
                >
                  <span>{t('signIn')}</span>
                </Link>
              )}
              <button
                onClick={handleLaunchApp}
                className="hidden sm:inline-flex items-center gap-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 rounded-lg hover:bg-slate-800 dark:hover:bg-gray-100 transition-all duration-200 text-sm shadow-lg font-medium whitespace-nowrap"
              >
                <span>{t('launchApp')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle menu"
                aria-expanded={mobileMenuOpen}
                className="btn-compact sm:hidden inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/60 bg-white/10 text-foreground hover:bg-white/20 transition-colors"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="sm:hidden mt-3 pt-3 border-t border-white/10 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLaunchApp();
                }}
                className="btn-compact w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 rounded-lg hover:bg-slate-800 dark:hover:bg-gray-100 transition-all duration-200 text-sm shadow-lg font-medium"
              >
                <span>{t('launchApp')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {session ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignOut();
                  }}
                  className="btn-compact w-full inline-flex items-center justify-center bg-white/10 dark:bg-white/10 backdrop-blur-sm text-slate-900 dark:text-white border border-gray-300/50 dark:border-white/20 px-4 py-2 rounded-lg hover:bg-white/20 dark:hover:bg-white/20 transition-all duration-200 text-sm font-medium"
                >
                  {t('signOut')}
                </button>
              ) : (
                <Link
                  href={`/auth/login${referralQuery}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center bg-white/10 dark:bg-white/10 backdrop-blur-sm text-slate-900 dark:text-white border border-gray-300/50 dark:border-white/20 px-4 py-2 rounded-lg hover:bg-white/20 dark:hover:bg-white/20 transition-all duration-200 text-sm font-medium"
                >
                  {t('signIn')}
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-8 sm:py-12 md:py-20 px-4">
          <div className="container mx-auto text-center">
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-4 sm:mb-6 heading-gradient leading-tight">
              {t('sinfugaHeroTitle')}
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-slate-700 dark:text-white/80 max-w-2xl mx-auto mb-6 sm:mb-8 md:mb-10 px-4">
              {t('takeControlOfYourFinances')}
            </p>
            <button
              onClick={handleLaunchApp}
              className="inline-flex items-center gap-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 sm:px-5 md:px-6 sm:py-3 rounded-lg text-sm sm:text-base md:text-lg font-medium hover:bg-slate-800 dark:hover:bg-gray-100 transition-all duration-200 shadow-lg transform hover:scale-105"
            >
              {t('startBudgetingNow')}
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-12 sm:py-16 md:py-20 bg-white/5 dark:bg-white/5 backdrop-blur-sm">
          <div className="container mx-auto px-4">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-center mb-6 sm:mb-8 md:mb-12 text-slate-900 dark:text-white">
              {t('everythingYouNeedToSucceed')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8 max-w-5xl mx-auto">
              <div className="p-4 sm:p-6 rounded-xl glass-card hover-card shadow-lg hover:shadow-xl">
                <Home className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 text-slate-900 dark:text-white mb-3 sm:mb-4" />
                <h3 className="text-base sm:text-lg md:text-xl font-semibold mb-2 text-slate-900 dark:text-white">
                  {t('monthlyPlanning')}
                </h3>
                <p className="text-sm sm:text-base text-slate-700 dark:text-white/70">
                  {t('monthlyPlanningDesc')}
                </p>
              </div>

              <div className="p-4 sm:p-6 rounded-xl glass-card hover-card shadow-lg hover:shadow-xl">
                <Zap className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 text-slate-900 dark:text-white mb-3 sm:mb-4" />
                <h3 className="text-base sm:text-lg md:text-xl font-semibold mb-2 text-slate-900 dark:text-white">
                  {t('expenseTracking')}
                </h3>
                <p className="text-sm sm:text-base text-slate-700 dark:text-white/70">
                  {t('expenseTrackingDesc')}
                </p>
              </div>

              <div className="p-4 sm:p-6 rounded-xl glass-card hover-card shadow-lg hover:shadow-xl sm:col-span-2 lg:col-span-1 sm:max-w-md lg:max-w-none mx-auto w-full">
                <Shield className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 text-slate-900 dark:text-white mb-3 sm:mb-4" />
                <h3 className="text-base sm:text-lg md:text-xl font-semibold mb-2 text-slate-900 dark:text-white">
                  {t('secureAndPrivate')}
                </h3>
                <p className="text-sm sm:text-base text-slate-700 dark:text-white/70">
                  {t('secureAndPrivateDesc')}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* PWA Benefits Section - Only show if not installed */}
        {!pwaStatus.isInstalled && (
          <section className="py-12 sm:py-16 md:py-20">
            <div className="container mx-auto px-4">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-center mb-6 sm:mb-8 md:mb-12 text-slate-900 dark:text-white">
                {t('getTheAppExperience')}
              </h2>
              <div className="max-w-4xl mx-auto">
                <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
                  <CardHeader className="text-center">
                    <CardTitle className="text-2xl text-white">{t('installApp')} SinFuga</CardTitle>
                    <CardDescription className="text-slate-300">
                      {t('getTheFullAppExperience')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <h3 className="font-semibold text-white">{t('appBenefits')}</h3>
                        {pwaStatus.installBenefits.common.map((benefit, index) => (
                          <div key={index} className="flex items-center gap-3">
                            <div className="w-6 h-6 bg-accent text-accent-foreground rounded-full flex items-center justify-center flex-shrink-0">
                              <Check className="h-3 w-3 text-white" />
                            </div>
                            <span className="text-slate-300 text-sm">{benefit}</span>
                          </div>
                        ))}
                      </div>
                      <div className="space-y-4">
                        <h3 className="font-semibold text-white">{t('installNow')}</h3>
                        {pwaStatus.isInstallable ? (
                          <Button
                            onClick={handleInstall}
                            className="w-full bg-white hover:bg-gray-100 text-gray-900 font-medium"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            {t('installApp')}
                          </Button>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-slate-300 text-sm">
                              {t('lookForInstallOption')}
                            </p>
                            <Button
                              onClick={() => setShowInstallInstructions(true)}
                              variant="outline"
                              className="w-full border-white/20 text-white hover:bg-white/10"
                            >
                              <Share className="h-4 w-4 mr-2" />
                              {t('showInstructions')}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </section>
        )}

        <LandingFaq />

        {/* Footer */}
        <footer className="mt-auto py-4 sm:py-8 border-t border-slate-300/50 dark:border-white/10 bg-white/5 dark:bg-white/5 backdrop-blur-sm sticky bottom-0 sm:static">
          <div className="container mx-auto px-4 text-center space-y-2">
            <div className="flex items-center justify-center gap-4 text-xs sm:text-sm">
              <Link href={`${localePrefix}/blog`} className="text-slate-600 dark:text-white/70 hover:underline">
                {t('blog')}
              </Link>
              <Link href={`${localePrefix}/privacy`} className="text-slate-600 dark:text-white/70 hover:underline">
                {t('privacyPolicy')}
              </Link>
              <Link href={`${localePrefix}/terms`} className="text-slate-600 dark:text-white/70 hover:underline">
                {t('termsOfService')}
              </Link>
            </div>
            <p className="text-slate-600 dark:text-white/60 text-xs sm:text-sm">
              © 2025 SinFuga. {t('allRightsReserved')}.
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
