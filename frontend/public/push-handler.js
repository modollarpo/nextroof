/* NextRoof Web Push handler — loaded into the generated service worker via
   workboxOpts.importScripts. Shows a desktop notification for incoming pushes
   and routes clicks back into the app. */
self.addEventListener('push', function (event) {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {
      title: 'NextRoof',
      body: event.data ? event.data.text() : '',
    };
  }
  var title = payload.title || 'NextRoof';
  var options = {
    body: payload.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: {
      url: '/dashboard/notifications',
      type: payload.type || (payload.data && payload.data.type) || 'notification',
    },
    vibrate: [100, 50, 100],
  };
  if (payload.data && typeof payload.data === 'object') {
    options.data = Object.assign({}, options.data, payload.data);
  }
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = event.notification.data && event.notification.data.url
    ? event.notification.data.url
    : '/dashboard/notifications';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (windowClients) {
      var target = new URL(url, self.location.origin).toString();
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if ('focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      return clients.openWindow(target);
    })
  );
});

self.addEventListener('notificationclose', function (event) {
  event.notification.close();
});