import GoogleProvider from "next-auth/providers/google";
import { dbConnect } from "@/lib/mongoose";
import User from "@/models/User";
import { isAdminEmail } from "@/lib/auth/admin-config";
import {
  buildGracePeriodUpdate,
  shouldReceiveBillingGracePeriod,
} from "@/lib/billing/grace-period";
import { buildForcedFreeSignupBilling } from "@/lib/billing/user-defaults";
import { sendWelcomeEmail } from "@/lib/email";
import { recordUserLogin } from "@/lib/auth/record-login";
import {
  claimReferralForNewUser,
  clearReferralAfterAuth,
} from "@/lib/referrals/claim";

const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
const SESSION_UPDATE_AGE_SECONDS = 24 * 60 * 60; // 24 hours

export function getSharedCookieDomain(nextAuthUrl?: string): string | undefined {
  if (!nextAuthUrl || !nextAuthUrl.startsWith("https://")) {
    return undefined;
  }
  try {
    const hostname = new URL(nextAuthUrl).hostname;
    if (hostname === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
      return undefined;
    }
    const parts = hostname.split(".");
    if (parts.length >= 2) {
      return `.${parts.slice(-2).join(".")}`;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const isHttpsAuth = Boolean(process.env.NEXTAUTH_URL?.startsWith("https://"));
const sharedCookieDomain = getSharedCookieDomain(process.env.NEXTAUTH_URL);

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  pages: {
    signIn: "/auth/login",
  },
  session: {
    strategy: "jwt" as const,
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  ...(isHttpsAuth
    ? {
        cookies: {
          sessionToken: {
            name: "__Secure-next-auth.session-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              ...(sharedCookieDomain ? { domain: sharedCookieDomain } : {}),
            },
          },
        },
      }
    : {}),
  callbacks: {
    async signIn({ user, account, profile }: any) {
      if (account?.provider === "google") {
        try {
          await dbConnect();
          
          // Check if user already exists
          const existingUser = await User.findOne({ email: user.email });
          
          if (!existingUser) {
            // Stored plan is always free. Trial access is derived from trialEnd.
            // A pending ?ref= cookie credits the referrer without changing plan.
            const referredBy = await claimReferralForNewUser(user.email);
            const newUser = new User({
              email: user.email,
              name: user.name,
              lastLoginAt: new Date(),
              ...buildForcedFreeSignupBilling({
                subscriptionType: "trial_signup",
              }),
              ...(referredBy ? { referredBy } : {}),
            });
            
            await newUser.save();

            sendWelcomeEmail(user.email, user.name).catch((err) =>
              console.error("[auth] Welcome email failed:", err)
            );
    
            
            // Add a flag to indicate this is a new user
            user.isNewUser = true;
          } else if (shouldReceiveBillingGracePeriod(existingUser)) {
            Object.assign(existingUser, buildGracePeriodUpdate());
            await existingUser.save();
          }

          await clearReferralAfterAuth();
          await recordUserLogin(user.email);
        } catch (error) {
          console.error("Error during sign in:", error);
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user }: any) {
      if (user) {
        token.user = user;
        token.email = user.email ?? token.email;
        if (user.isNewUser) {
          token.isNewUser = true;
        }
      }

      const email = token.email ?? token.user?.email;
      token.isAdmin = email ? isAdminEmail(email) : false;

      return token;
    },
    async session({ session, token }: any) {
      const email =
        token.email ?? token.user?.email ?? session.user?.email ?? null;

      session.user = {
        ...session.user,
        ...(token.user ?? {}),
        email,
        isAdmin: email ? Boolean(token.isAdmin) : false,
      };

      if (token.isNewUser) {
        session.isNewUser = true;
      }

      return session;
    },
    async redirect({ url, baseUrl }: any) {
      // For regular web auth, redirect to /budget
      if (url.startsWith(baseUrl)) return url;
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      return baseUrl + "/budget";
    },
  },
  debug: process.env.NODE_ENV === "development",
};
