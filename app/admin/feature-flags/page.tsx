"use client";

import React, { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Flag, Settings } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { isAdminEmail } from "@/lib/auth/admin-config";
import { AdminFeatureFlagsPanel } from "@/components/admin/AdminFeatureFlagsPanel";

export default function FeatureFlagsAdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;

    if (!session) {
      router.replace("/auth/login");
      return;
    }

    const userEmail = session.user?.email;
    if (!userEmail || !isAdminEmail(userEmail)) {
      toast.error("Access denied. You are not authorized to view this page.");
      router.replace("/budget");
    }
  }, [session, status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20">
      <div className="container mx-auto px-4 sm:px-6 py-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold flex items-center justify-center gap-2">
              <Flag className="h-8 w-8" />
              Feature Flags Management
            </h1>
            <p className="text-muted-foreground mt-2">
              Manage feature flags for web and mobile applications
            </p>
            <p className="text-sm text-success mt-1">
              Logged in as: {session?.user?.email}
            </p>
            <div className="mt-4">
              <Link href="/admin?tab=feature-flags">
                <Button
                  variant="outline"
                  className="border-blue-500 text-blue-600 hover:bg-blue-50"
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Go to Unified Admin Dashboard
                </Button>
              </Link>
            </div>
          </div>

          <AdminFeatureFlagsPanel showHeading />
        </div>
      </div>
    </div>
  );
}
