"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Settings,
  Bell,
  Flag,
  Users,
  Crown,
  CheckCircle,
  XCircle,
  Send,
  BarChart3,
  History,
  Clock,
} from "lucide-react";
import { FEATURES } from "@/lib/features";
import { getAuthorizedAdminEmails } from "@/lib/auth/admin-config";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { AdminReferralsPanel } from "@/components/admin/AdminReferralsPanel";
import { AdminSharedBudgetsPanel } from "@/components/admin/AdminSharedBudgetsPanel";
import { AdminFeatureFlagsPanel, type AdminRemoteFeature } from "@/components/admin/AdminFeatureFlagsPanel";

// Types
type Feature = AdminRemoteFeature;

interface NotificationStats {
  totalSubscribers: number;
  activeSubscribers: number;
  notificationsSent: number;
  lastNotificationSent: string | null;
}

interface NotificationHistory {
  id: string;
  title: string;
  body: string;
  sentAt: string;
  recipients: number;
  sentCount: number;
  failedCount: number;
  success: boolean;
}

interface NotificationSendStats {
  sent: number;
  failed: number;
  total: number;
  pruned?: number;
}

export default function UnifiedAdminDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Active tab state
  const [activeTab, setActiveTab] = useState(() => searchParams.get("tab") || "overview");
  
  // Feature Flags state (overview; CRUD via AdminFeatureFlagsPanel)
  const [features, setFeatures] = useState<Feature[]>([]);

  // Notifications state
  const [notificationFormData, setNotificationFormData] = useState({
    title: '',
    body: '',
    url: '/budget',
    requireInteraction: false,
    silent: false,
  });
  const [notificationStats, setNotificationStats] = useState<NotificationStats>({
    totalSubscribers: 0,
    activeSubscribers: 0,
    notificationsSent: 0,
    lastNotificationSent: null,
  });
  const [notificationHistory, setNotificationHistory] = useState<NotificationHistory[]>([]);
  const [lastSendStats, setLastSendStats] = useState<NotificationSendStats | null>(null);
  const [testSending, setTestSending] = useState(false);
  const [dailyReminderSlot, setDailyReminderSlot] = useState<"auto" | "morning" | "afternoon" | "evening">("auto");
  const [dailyReminderSending, setDailyReminderSending] = useState<"self" | "all" | null>(null);
  const [lastDailyReminderResult, setLastDailyReminderResult] = useState<{
    target: "self" | "all";
    slot: string;
    sent: number;
    failed: number;
    pruned: number;
    message: string;
  } | null>(null);

  // Loading states
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "loading") return;

    if (!session) {
      router.replace("/auth/login?callbackUrl=/admin");
    }
  }, [session, status, router]);

  // Load data when component mounts
  useEffect(() => {
    if (status === "authenticated") {
      loadFeatureFlags();
      loadNotificationStats();
      loadNotificationHistory();
    }
  }, [status]);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "subscriptions" || tab === "user-management") {
      setActiveTab("users");
      return;
    }
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  // Feature Flags functions
  const loadFeatureFlags = async () => {
    try {
      const response = await fetch('/api/admin/features');
      if (response.ok) {
        const data = await response.json();
        setFeatures(data);
      }
    } catch (error) {
      console.error('Error loading features:', error);
    }
  };


  // Notifications functions
  const loadNotificationStats = async () => {
    try {
      const response = await fetch('/api/admin/notifications/stats');
      if (response.ok) {
        const data = await response.json();
        setNotificationStats(data);
      }
    } catch (error) {
      console.error('Error loading notification stats:', error);
    }
  };

  const loadNotificationHistory = async () => {
    try {
      const response = await fetch('/api/admin/notifications/history');
      if (response.ok) {
        const data = await response.json();
        setNotificationHistory(data);
      }
    } catch (error) {
      console.error('Error loading notification history:', error);
    }
  };

  const sendNotification = async () => {
    try {
      setLoading(true);
      setLastSendStats(null);

      const response = await fetch('/api/admin/notifications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notificationFormData),
      });

      const data = await response.json();

      if (response.ok || response.status === 207) {
        if (data.stats) {
          setLastSendStats(data.stats);
        }

        if (response.status === 207) {
          toast.warning(
            `Sent to ${data.stats?.sent ?? 0} of ${data.stats?.total ?? 0} subscribers (${data.stats?.failed ?? 0} failed)`
          );
        } else {
          toast.success(
            data.message ||
              `Notification sent to ${data.stats?.sent ?? 0} subscribers`
          );
          setNotificationFormData({
            title: '',
            body: '',
            url: '/budget',
            requireInteraction: false,
            silent: false,
          });
        }

        loadNotificationStats();
        loadNotificationHistory();
      } else {
        toast.error(data.error || 'Failed to send notification');
      }
    } catch (error) {
      console.error('Error sending notification:', error);
      toast.error('Failed to send notification');
    } finally {
      setLoading(false);
    }
  };

  const sendTestNotificationToSelf = async () => {
    try {
      setTestSending(true);
      const response = await fetch('/api/notifications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'test' }),
      });
      const data = await response.json();

      if (response.ok) {
        toast.success('Test notification sent to your device');
      } else if (response.status === 410 || data.needsResubscribe) {
        toast.error(
          data.error ||
            'Your push subscription expired. Open the app and enable notifications again.'
        );
        loadNotificationStats();
      } else {
        toast.error(data.error || 'Failed to send test notification');
      }
    } catch (error) {
      console.error('Error sending test notification:', error);
      toast.error('Failed to send test notification');
    } finally {
      setTestSending(false);
    }
  };

  const triggerDailyReminder = async (target: "self" | "all") => {
    try {
      setDailyReminderSending(target);
      setLastDailyReminderResult(null);

      const response = await fetch("/api/admin/notifications/daily-reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          ...(dailyReminderSlot !== "auto" ? { slot: dailyReminderSlot } : {}),
        }),
      });
      const data = await response.json();

      if (response.ok) {
        toast.success(data.message || "Daily reminder sent");
        setLastDailyReminderResult({
          target,
          slot: data.slot,
          sent: data.sent ?? 0,
          failed: data.failed ?? 0,
          pruned: data.pruned ?? 0,
          message: data.message,
        });
        if (target === "all") {
          loadNotificationStats();
          loadNotificationHistory();
        }
      } else if (response.status === 410 || data.needsResubscribe) {
        toast.error(
          data.error ||
            "Your push subscription expired. Open the app and enable notifications again."
        );
        loadNotificationStats();
      } else {
        toast.error(data.error || "Failed to send daily reminder");
      }
    } catch (error) {
      console.error("Error triggering daily reminder:", error);
      toast.error("Failed to send daily reminder");
    } finally {
      setDailyReminderSending(null);
    }
  };

  if (status === "loading") {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const plans = ["free", "pro"] as const;

  return (
    <div className="space-y-6">
      <div className="text-center">
            <h1 className="text-3xl font-bold flex items-center justify-center gap-2">
              <Settings className="h-8 w-8" />
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground mt-2">
              Unified management for all admin features
            </p>
            <p className="text-sm text-success mt-1">
              Logged in as: {session?.user?.email}
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            {/* h-auto lets the fixed h-10 TabsList grow when triggers wrap to
                multiple rows on small screens */}
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-7">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="users">Users</TabsTrigger>
              <TabsTrigger value="referrals">Referrals</TabsTrigger>
              <TabsTrigger value="shared-budgets">Shared Budgets</TabsTrigger>
              <TabsTrigger value="feature-flags">Feature Flags</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
              <TabsTrigger value="static-features">Features</TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Feature Flags</CardTitle>
                    <Flag className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{features.length}</div>
                    <p className="text-xs text-muted-foreground">
                      Dynamic feature flags
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Notification Subscribers</CardTitle>
                    <Bell className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{notificationStats.totalSubscribers}</div>
                    <p className="text-xs text-muted-foreground">
                      Total subscribers
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Subscribers</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{notificationStats.activeSubscribers}</div>
                    <p className="text-xs text-muted-foreground">
                      Currently active
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Static Features</CardTitle>
                    <Crown className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{Object.keys(FEATURES).length}</div>
                    <p className="text-xs text-muted-foreground">
                      Hard-coded features
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Feature Flags</CardTitle>
                    <CardDescription>
                      Latest dynamic feature flags
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {features.slice(0, 5).map((feature) => (
                        <div key={feature._id} className="flex items-center justify-between p-2 border rounded">
                          <div>
                            <p className="font-medium">{feature.name}</p>
                            <p className="text-sm text-muted-foreground">{feature.key}</p>
                          </div>
                          <Badge variant={feature.enabled ? "default" : "secondary"}>
                            {feature.enabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                      ))}
                      {features.length === 0 && (
                        <p className="text-muted-foreground text-center py-4">No feature flags yet</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Admin Users</CardTitle>
                    <CardDescription>
                      Authorized admin users
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {getAuthorizedAdminEmails().map((email) => (
                        <div key={email} className="flex items-center justify-between p-2 border rounded">
                          <div>
                            <p className="font-medium">{email}</p>
                            <p className="text-sm text-muted-foreground">Admin</p>
                          </div>
                          <Badge variant={email === session?.user?.email ? "default" : "secondary"}>
                            {email === session?.user?.email ? "Current User" : "Admin"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Notification Stats</CardTitle>
                  <CardDescription>
                    Push notification statistics
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex justify-between">
                      <span>Total Sent</span>
                      <span className="font-medium">{notificationStats.notificationsSent}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Last Sent</span>
                      <span className="font-medium">
                        {notificationStats.lastNotificationSent 
                          ? new Date(notificationStats.lastNotificationSent).toLocaleDateString()
                          : 'Never'
                        }
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users" className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Users</h2>
                <p className="text-muted-foreground">
                  Search users, open a profile, and manage subscription or password settings
                </p>
              </div>
              <Suspense fallback={<p className="text-muted-foreground">Loading users...</p>}>
                <AdminUsersPanel />
              </Suspense>
            </TabsContent>

            {/* Referrals Tab */}
            <TabsContent value="referrals" className="space-y-6">
              <AdminReferralsPanel />
            </TabsContent>

            {/* Shared Budgets Tab */}
            <TabsContent value="shared-budgets" className="space-y-6">
              <AdminSharedBudgetsPanel />
            </TabsContent>

            {/* Feature Flags Tab — audience + toggles (same panel as /admin/feature-flags) */}
            <TabsContent value="feature-flags" className="space-y-6">
              <AdminFeatureFlagsPanel onFeaturesChange={setFeatures} />
            </TabsContent>

            <TabsContent value="notifications" className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Notifications</h2>
                <p className="text-muted-foreground">
                  Send push notifications to all users with an active subscription
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Subscribers</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{notificationStats.totalSubscribers}</div>
                    <p className="text-xs text-muted-foreground">
                      Users with notifications enabled
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Subscribers</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{notificationStats.activeSubscribers}</div>
                    <p className="text-xs text-muted-foreground">
                      Currently active subscriptions
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Notifications Sent</CardTitle>
                    <Send className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{notificationStats.notificationsSent}</div>
                    <p className="text-xs text-muted-foreground">
                      Total notifications sent
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Last Sent</CardTitle>
                    <History className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {notificationStats.lastNotificationSent 
                        ? new Date(notificationStats.lastNotificationSent).toLocaleDateString()
                        : 'Never'
                      }
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Most recent notification
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Send Notification</CardTitle>
                  <CardDescription>
                    Broadcasts to {notificationStats.activeSubscribers} subscribed user
                    {notificationStats.activeSubscribers === 1 ? "" : "s"}. Users without
                    push permission will not receive this message.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={notificationFormData.title}
                      onChange={(e) => setNotificationFormData({ ...notificationFormData, title: e.target.value })}
                      placeholder="Notification title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="body">Message</Label>
                    <Textarea
                      id="body"
                      value={notificationFormData.body}
                      onChange={(e) => setNotificationFormData({ ...notificationFormData, body: e.target.value })}
                      placeholder="Notification message"
                    />
                  </div>
                  <div>
                    <Label htmlFor="url">URL</Label>
                    <Input
                      id="url"
                      value={notificationFormData.url}
                      onChange={(e) => setNotificationFormData({ ...notificationFormData, url: e.target.value })}
                      placeholder="/budget"
                    />
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="requireInteraction"
                        checked={notificationFormData.requireInteraction}
                        onCheckedChange={(checked) => setNotificationFormData({ ...notificationFormData, requireInteraction: checked })}
                      />
                      <Label htmlFor="requireInteraction">Require Interaction</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="silent"
                        checked={notificationFormData.silent}
                        onCheckedChange={(checked) => setNotificationFormData({ ...notificationFormData, silent: checked })}
                      />
                      <Label htmlFor="silent">Silent</Label>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      onClick={sendNotification}
                      disabled={
                        loading ||
                        testSending ||
                        !notificationFormData.title ||
                        !notificationFormData.body ||
                        notificationStats.activeSubscribers === 0
                      }
                    >
                      <Send className="h-4 w-4 mr-2" />
                      Send to all subscribers
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={sendTestNotificationToSelf}
                      disabled={loading || testSending}
                    >
                      <Bell className="h-4 w-4 mr-2" />
                      {testSending ? "Sending test..." : "Send test to me"}
                    </Button>
                  </div>
                  {notificationStats.activeSubscribers === 0 && (
                    <Alert>
                      <AlertDescription>
                        No users are currently subscribed to push notifications.
                      </AlertDescription>
                    </Alert>
                  )}
                  {lastSendStats && (
                    <Alert>
                      <AlertDescription>
                        Last broadcast: {lastSendStats.sent} sent, {lastSendStats.failed}{" "}
                        failed, {lastSendStats.total} total
                        {lastSendStats.pruned
                          ? ` (${lastSendStats.pruned} stale subscriptions removed)`
                          : ""}
                        .
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Daily Expense Reminder (3x/Day)
                  </CardTitle>
                  <CardDescription>
                    Scheduled automatically at 09:30, 14:30, and 20:30 (Europe/Madrid). Test it on your device or send immediately to all active subscribers.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="max-w-xs space-y-2">
                    <Label htmlFor="daily-reminder-slot">Reminder Slot</Label>
                    <Select
                      value={dailyReminderSlot}
                      onValueChange={(value) =>
                        setDailyReminderSlot(value as "auto" | "morning" | "afternoon" | "evening")
                      }
                    >
                      <SelectTrigger id="daily-reminder-slot">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto (by current Madrid hour)</SelectItem>
                        <SelectItem value="morning">Morning · Buenos días (09:30)</SelectItem>
                        <SelectItem value="afternoon">Afternoon · Mediodía (14:30)</SelectItem>
                        <SelectItem value="evening">Evening · Cierre del día (20:30)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => triggerDailyReminder("self")}
                      disabled={dailyReminderSending !== null || loading || testSending}
                    >
                      <Bell className="h-4 w-4 mr-2" />
                      {dailyReminderSending === "self"
                        ? "Sending test reminder..."
                        : "Test reminder on my device"}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => triggerDailyReminder("all")}
                      disabled={
                        dailyReminderSending !== null ||
                        loading ||
                        testSending ||
                        notificationStats.activeSubscribers === 0
                      }
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {dailyReminderSending === "all"
                        ? "Sending to all..."
                        : "Send reminder to all subscribers"}
                    </Button>
                  </div>

                  {lastDailyReminderResult && (
                    <Alert>
                      <AlertDescription>
                        {lastDailyReminderResult.message} (slot: {lastDailyReminderResult.slot}, sent:{" "}
                        {lastDailyReminderResult.sent}, failed: {lastDailyReminderResult.failed}
                        {lastDailyReminderResult.pruned
                          ? `, pruned: ${lastDailyReminderResult.pruned}`
                          : ""}
                        )
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Notification History</CardTitle>
                  <CardDescription>
                    Recent notifications sent
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {notificationHistory.map((notification) => (
                      <div key={notification.id} className="flex items-center justify-between p-2 border rounded">
                        <div>
                          <p className="font-medium">{notification.title}</p>
                          <p className="text-sm text-muted-foreground">{notification.body}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(notification.sentAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge variant={notification.success ? "default" : "destructive"}>
                            {notification.success ? "Success" : "Partial"}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">
                            {notification.sentCount}/{notification.recipients} delivered
                          </p>
                          {notification.failedCount > 0 && (
                            <p className="text-xs text-muted-foreground">
                              {notification.failedCount} failed
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {notificationHistory.length === 0 && (
                      <p className="text-muted-foreground text-center py-4">No notifications sent yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>


            {/* Static Features Tab */}
            <TabsContent value="static-features" className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Static Features</h2>
                <p className="text-muted-foreground">Hard-coded features and their plan availability</p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Feature Overview</CardTitle>
                  <CardDescription>
                    All features and their plan availability
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(FEATURES).map(([key, feature]) => (
                      <div key={key} className="border rounded-lg p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold">{feature.label}</h3>
                            <p className="text-sm text-muted-foreground mt-1">{feature.description}</p>
                          </div>
                          <Badge variant="outline">
                            {key}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          {plans.map((plan) => {
                            const hasAccess = feature.plans.includes(plan as any);
                            return (
                              <div key={plan} className="flex items-center gap-2">
                                <div className="flex items-center gap-1">
                                  {hasAccess ? (
                                    <CheckCircle className="h-4 w-4 text-success" />
                                  ) : (
                                    <XCircle className="h-4 w-4 text-red-400" />
                                  )}
                                  <span className={`text-sm font-medium ${
                                    hasAccess ? 'text-success' : 'text-red-400'
                                  }`}>
                                    {plan === "pro" ? (
                                      <span className="flex items-center gap-1">
                                        <Crown className="h-3 w-3" />
                                        Pro
                                      </span>
                                    ) : (
                                      "Free"
                                    )}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Plan Comparison</CardTitle>
                  <CardDescription>
                    What each plan includes
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-6">
                    {plans.map((plan) => (
                      <div key={plan} className="border rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-4">
                          {plan === "pro" ? (
                            <Crown className="h-5 w-5 text-amber-400" />
                          ) : (
                            <Users className="h-5 w-5 text-slate-400" />
                          )}
                          <h3 className={`font-semibold text-lg ${
                            plan === "pro" ? "text-amber-400" : "text-foreground"
                          }`}>
                            {plan === "pro" ? "Pro Plan" : "Free Plan"}
                          </h3>
                        </div>
                        
                        <div className="space-y-2">
                          {Object.entries(FEATURES)
                            .filter(([_, feature]) => feature.plans.includes(plan as any))
                            .map(([key, feature]) => (
                              <div key={key} className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-success" />
                                <span className="text-sm">{feature.label}</span>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
    </div>
  );
}
