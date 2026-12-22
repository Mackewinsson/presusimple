// Custom Service Worker Extensions for SinFuga PWA
// This extends the auto-generated next-pwa service worker with notification functionality
// Based on next-pwa web-push example: https://github.com/shadowwalker/next-pwa/tree/master/examples/web-push

/* eslint-disable no-restricted-globals */
self.__WB_DISABLE_DEV_LOGS = true;

// NOTE: Do not importScripts external CDNs here. If the request fails (offline,
// ad blocker, proxy), the whole worker script throws and the push handlers
// below are never registered — notifications silently stop working.
// Workbox is already bundled locally by next-pwa in the generated sw.js.

// ===== NOTIFICATION HANDLING =====

// Legacy hosts that redirect to the canonical origin in middleware.ts.
// Rewriting them to self.location.origin avoids cross-origin openWindow()
// blank screens on mobile PWAs.
const LEGACY_HOSTS = new Set([
  'presusimple.com',
  'www.presusimple.com',
  'presusimple.online',
  'www.presusimple.online',
]);

function resolveNotificationTargetUrl(rawUrl) {
  const origin = self.location.origin;
  const fallback = new URL('/', origin).href;
  if (!rawUrl || typeof rawUrl !== 'string') {
    return fallback;
  }
  try {
    const parsed = new URL(rawUrl, origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    const bareHost = parsed.hostname.toLowerCase();
    const swHost = new URL(origin).hostname.toLowerCase();
    if (
      parsed.origin === origin ||
      LEGACY_HOSTS.has(bareHost) ||
      bareHost === `www.${swHost}` ||
      `www.${bareHost}` === swHost
    ) {
      return `${origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.href;
  } catch {
    return fallback;
  }
}

// Gate registration with a flag to avoid duplicate listeners on rebuilds
if (!self.__SB_PUSH_WIRED__) {
  self.__SB_PUSH_WIRED__ = true;

  // Ensure event listeners are registered when service worker activates
  self.addEventListener('activate', (event) => {
    console.log('🔧 Service worker activated - registering event listeners');
    event.waitUntil(self.clients.claim());
  });

  // Handle push events
  self.addEventListener('push', (event) => {
    console.log('🔔 Push event received:', event);
    
    const data = (() => {
      try { 
        const jsonData = event.data?.json() ?? {};
        console.log('📦 Push data parsed:', jsonData);
        return jsonData;
      } catch (error) {
        console.log('⚠️ Failed to parse push data as JSON, using text:', error);
        return { body: event.data?.text() || 'You have a new update.' };
      }
    })();

    const optionsData = data.options || {};
    const defaultActionUrl = resolveNotificationTargetUrl(
      data.default_action_url || data.defaultActionUrl || data.url || optionsData.default_action_url || '/'
    );
    const declaredActions = Array.isArray(optionsData.actions) && optionsData.actions.some((action) => action && action.url)
      ? optionsData.actions
      : Array.isArray(data.actions)
        ? data.actions
        : Array.isArray(optionsData.actions)
          ? optionsData.actions
          : [];
    const actions = declaredActions.map((action) => ({
      action: action.action,
      title: action.title,
      icon: action.icon
    }));

    const actionUrlMap = declaredActions.reduce((map, action) => {
      if (action && action.action && action.action !== 'dismiss') {
        map[action.action] = resolveNotificationTargetUrl(action.url || defaultActionUrl);
      }
      return map;
    }, {});

    const mergedData = {
      ...data.data,
      ...(optionsData.data || {}),
      url: resolveNotificationTargetUrl(data.url || optionsData.data?.url || defaultActionUrl),
      defaultActionUrl,
      actionUrls: Object.keys(actionUrlMap).length > 0 ? actionUrlMap : (data.data?.actionUrls || optionsData.data?.actionUrls || {})
    };

    const options = {
      body: data.body ?? optionsData.body ?? 'You have a new update.',
      icon: data.icon ?? optionsData.icon ?? '/icons/icon-192x192.png',
      badge: data.badge ?? optionsData.badge ?? '/icons/icon-192x192.png',
      data: mergedData,
      actions: actions.length > 0 ? actions : [
        {
          action: 'view',
          title: 'View'
        },
        {
          action: 'dismiss',
          title: 'Dismiss'
        }
      ],
      requireInteraction: data.requireInteraction ?? optionsData.requireInteraction ?? false,
      silent: data.silent ?? optionsData.silent ?? false,
      tag: data.tag ?? optionsData.tag ?? 'budget-notification',
      renotify: data.renotify ?? optionsData.renotify ?? false,
      vibrate: data.vibrate ?? optionsData.vibrate ?? [200, 100, 200]
    };

    const title = data.title || optionsData.title || 'SinFuga';

    console.log('📤 Showing notification:', { title, options });

    event.waitUntil(
      self.registration.showNotification(title, options)
        .then(() => {
          console.log('✅ Notification shown successfully');
        })
        .catch((error) => {
          console.error('❌ Failed to show notification:', error);
        })
    );
  });

  // Handle notification clicks
  self.addEventListener('notificationclick', (event) => {
    console.log('🔔 Notification clicked:', event.notification.title);
    event.notification.close();

    const action = event.action;
    if (action === 'dismiss') {
      console.log('🔕 Notification dismissed');
      return;
    }

    const actionUrls = event.notification.data?.actionUrls || {};
    const fallbackUrl = event.notification.data?.defaultActionUrl || event.notification.data?.url || '/';
    const rawTargetUrl = action && actionUrls[action] ? actionUrls[action] : fallbackUrl;
    const targetUrl = resolveNotificationTargetUrl(rawTargetUrl);
    const targetParsed = new URL(targetUrl);
    const isSameOriginTarget = targetParsed.origin === self.location.origin;

    event.waitUntil((async () => {
      try {
        const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

        // 1. Prefer an existing client already showing the exact target URL.
        for (const client of all) {
          try {
            const clientParsed = new URL(client.url);
            if (
              clientParsed.origin === targetParsed.origin &&
              clientParsed.pathname === targetParsed.pathname &&
              clientParsed.search === targetParsed.search
            ) {
              console.log('🔄 Focusing existing matching window:', client.url);
              return await client.focus();
            }
          } catch {
            // Ignore malformed client URLs
          }
        }

        // 2. Otherwise reuse an existing same-origin PWA window via navigate()
        // to avoid spawning a blank window on mobile standalone PWAs.
        if (isSameOriginTarget) {
          for (const client of all) {
            try {
              const clientParsed = new URL(client.url);
              if (clientParsed.origin === self.location.origin) {
                if (typeof client.navigate === 'function') {
                  console.log('🧭 Navigating existing window:', targetUrl);
                  const navigated = await client.navigate(targetUrl);
                  if (navigated && typeof navigated.focus === 'function') {
                    return await navigated.focus();
                  }
                }
                return await client.focus();
              }
            } catch (navError) {
              console.warn('⚠️ Failed to navigate existing window, falling back to openWindow:', navError);
            }
          }
        }

        // 3. Fallback: open a new window at the normalized URL.
        if (self.clients.openWindow) {
          console.log('🆕 Opening new window:', targetUrl);
          return await self.clients.openWindow(targetUrl);
        }
      } catch (error) {
        console.error('❌ Failed to handle notification click:', error);
        if (self.clients.openWindow) {
          try {
            return await self.clients.openWindow(targetUrl);
          } catch (openError) {
            console.error('❌ Fallback openWindow failed:', openError);
          }
        }
      }
    })());
  });

  // Handle notification close events
  self.addEventListener('notificationclose', (event) => {
    console.log('🔕 Notification closed:', event.notification.title);
  });

  // Handle messages from main thread (for testing)
  self.addEventListener('message', (event) => {
    console.log('📨 Message received in service worker:', event.data);
    
    if (event.data.type === 'TEST_MESSAGE') {
      // Respond to test message
      event.ports[0]?.postMessage({
        success: true,
        message: 'Service worker is responding correctly',
        timestamp: Date.now(),
        data: event.data
      });
    }
  });
}

console.log('✅ Custom service worker extensions loaded with notification support');
