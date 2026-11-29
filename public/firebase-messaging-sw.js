// Firebase Cloud Messaging service worker (compat build).
// Receives background push for the 'admin-notifications' topic and shows a
// system notification. Public web config values only — safe to expose.
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js')

firebase.initializeApp({
  // Fill from your own Firebase project (NEXT_PUBLIC_FIREBASE_* values) if you enable push.
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
})

const messaging = firebase.messaging()

// Notification payloads are displayed automatically by the SDK; this also
// covers data-only messages so nothing is missed.
messaging.onBackgroundMessage((payload) => {
  const notification = payload.notification || {}
  const title = notification.title || 'PortfolioHub'
  const body = notification.body || ''
  self.registration.showNotification(title, {
    body,
    icon: '/favicon.png',
    badge: '/favicon.png',
  })
})
