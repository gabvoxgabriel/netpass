import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'favicon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/maskable-512.png',
        'brand/netpass-n.png',
        'brand/netpass-social.png',
        'brand/netpass-full-logo.png',
        'icons/apple-touch-icon.png',
      ],
      manifest: {
        name: 'NETPASS — OAU INTECU Internet Vouchers',
        short_name: 'NETPASS',
        description:
          'Purchase OAU INTECU internet access vouchers online and retrieve your purchased vouchers anytime.',
        theme_color: '#0F1E3C',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        categories: ['utilities', 'education'],
        id: '/',
        display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache static app shell assets ONLY. Never precache dynamic data or sensitive routes.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/functions\//,
          /^\/auth\//,
          /^\/rest\//,
          /^\/app\//,
          /^\/admin\//,
          /^\/checkout\//,
        ],
        runtimeCaching: [
          {
            // Strictly bypass SW cache for user-triggered browser speed test probes
            urlPattern: /^https:\/\/speed\.cloudflare\.com\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            // Strictly bypass SW cache for any custom speed-test endpoints
            urlPattern: /speed[-_]?test|__down/i,
            handler: 'NetworkOnly',
          },
          {
            // Strictly bypass SW cache for all Supabase endpoints (auth, database, Edge Functions, storage)
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            // Strictly bypass SW cache for any local/proxied API, auth, voucher, checkout, or payment routes
            urlPattern: /\/(api|auth|rest|functions|get-voucher|checkout|vouchers|purchases|transactions)\b/i,
            handler: 'NetworkOnly',
          },
          {
            // Strictly bypass SW cache for external payment gateways
            urlPattern: /^https:\/\/.*(novacpayment|paystack|flutterwave|monnify|interswitch|remita).*/i,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
})
