import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Providers from "@/components/Providers";
import { ThemeProvider } from "@/components/ThemeProvider";
import { PrivateModeProvider } from "@/components/PrivateModeProvider";
import LocaleProvider from "@/components/LocaleProvider";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import NotificationPrompt from "@/components/NotificationPrompt";
import NotificationResync from "@/components/NotificationResync";
import ViewportOptimizer from "@/components/ViewportOptimizer";
import { KeyboardAvoidance } from "@/components/KeyboardAvoidance";
import { MobileZoomLock } from "@/components/MobileZoomLock";
import { MOBILE_LOCKED_VIEWPORT_CONTENT } from "@/lib/constants/mobile-zoom";
import PWASplashScreen from "@/components/PWASplashScreen";
import MobileBottomTab from "@/components/MobileBottomTab";
import {
  PWA_SPLASH_ELEMENT_ID,
  PWA_SPLASH_SESSION_KEY,
} from "@/lib/constants/pwa-splash";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { CookieConsentBanner } from "@/components/analytics/CookieConsentBanner";
import { CONSENT_MODE_DEFAULTS } from "@/lib/analytics/consent";
import { GA_MEASUREMENT_ID } from "@/lib/analytics/gtag";
import { rootSeoDefaults } from "@/lib/seo";
import { HtmlLangSetter } from "@/components/HtmlLangSetter";

// Load Inter font locally instead of from Google Fonts
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  ...rootSeoDefaults,
  title: "SinFuga - Personal Finance Management",
  description: "Track your budget and expenses with this zero-based budgeting app",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/icon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [
      { url: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-180x180.png", sizes: "180x180", type: "image/png" }
    ]
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SinFuga",
    startupImage: [
      {
        url: "/splash/iphone-se.png",
        media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)"
      },
      {
        url: "/splash/iphone-8.png",
        media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)"
      },
      {
        url: "/splash/iphone-8-plus.png",
        media: "(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-x.png",
        media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-xs.png",
        media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-xs-max.png",
        media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-12-mini.png",
        media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-12.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-12-pro.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-12-pro-max.png",
        media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-13-mini.png",
        media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-13.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-13-pro.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-13-pro-max.png",
        media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-14.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-14-plus.png",
        media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-14-pro.png",
        media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-14-pro-max.png",
        media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-15.png",
        media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-15-plus.png",
        media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-15-pro.png",
        media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/iphone-15-pro-max.png",
        media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"
      },
      {
        url: "/splash/ipad.png",
        media: "(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)"
      },
      {
        url: "/splash/ipad-pro-11.png",
        media: "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2)"
      },
      {
        url: "/splash/ipad-pro-12-9.png",
        media: "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)"
      }
    ]
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
    "apple-mobile-web-app-title": "SinFuga",
    "mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#0f172a",
    "msapplication-tap-highlight": "no",
    "theme-color": "#0f172a"
  }
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a",
  colorScheme: "dark light",
  // Keep layout viewport stable when the OS keyboard opens so fixed chrome
  // (bottom tabs) is not shoved up mid-screen. Keyboard overlays content.
  interactiveWidget: "overlays-content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var r=document.documentElement;r.classList.remove('light','dark');r.classList.add(t);}catch(e){}})();`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(!window.matchMedia('(max-width: 767px)').matches)return;var m=document.querySelector('meta[name="viewport"]');if(m)m.setAttribute('content',${JSON.stringify(MOBILE_LOCKED_VIEWPORT_CONTENT)});}catch(e){}})();`,
          }}
        />
        {/* Theme will be handled by ThemeProvider to prevent hydration mismatches */}
        {/* iOS-specific meta tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="SinFuga" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="msapplication-tap-highlight" content="no" />
        <meta name="msapplication-TileColor" content="#0f172a" />
        <meta name="theme-color" content="#0f172a" />
        <meta name="apple-touch-fullscreen" content="yes" />
        <meta name="apple-touch-icon-precomposed" content="/icons/icon-180x180.png" />
        <link rel="apple-touch-icon" href="/icons/icon-180x180.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180x180.png" />
        <link rel="apple-touch-icon" sizes="192x192" href="/icons/icon-192x192.png" />
        <link rel="apple-touch-icon" sizes="167x167" href="/icons/icon-192x192.png" />

        {GA_MEASUREMENT_ID ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('consent', 'default', ${JSON.stringify(CONSENT_MODE_DEFAULTS)});
              `,
            }}
          />
        ) : null}
      </head>
      <body className={inter.className}>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;if(!s)return;if(sessionStorage.getItem('${PWA_SPLASH_SESSION_KEY}'))return;var d=document.createElement('div');d.id='${PWA_SPLASH_ELEMENT_ID}';d.setAttribute('aria-hidden','true');d.innerHTML='<img src="/brand/sinfuga-app-icon.svg" alt="" width="96" height="96"/>';document.body.appendChild(d);}catch(e){}})();`,
          }}
        />
        <HtmlLangSetter />
        <GoogleAnalytics />
        <ViewportOptimizer />
        <KeyboardAvoidance />
        <MobileZoomLock />
        <PWASplashScreen />
        <ThemeProvider>
          <PrivateModeProvider>
          <LocaleProvider initialLocale="es">
            <Providers>
              <main>{children}</main>
              <PWAInstallPrompt />
              <NotificationPrompt />
              <NotificationResync />
              <MobileBottomTab />
              <CookieConsentBanner />
            </Providers>
          </LocaleProvider>
          </PrivateModeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
