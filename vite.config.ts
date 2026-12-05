/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'child_process'

// ✅ Cloudflare يطبّق مدة كاش افتراضية (4 ساعات) على ملفات .js لما السيرفر
// الأصلي ما يحدد Cache-Control بوضوح - sw.js بالتحديد اسمه ثابت (ما يتغير مع
// كل نشر زي باقي الحزم المُهشّرة)، فلو تخزّن لأي مدة، الزوار الجدد يوصلهم
// service worker قديم ما يعرف أصلاً إنه في نسخة أحدث (نفس المشكلة اللي صارت
// مع صفحة /card بعد نشرها). "no-cache" هون يفرض على Cloudflare تفقّد
// الأصل بكل زيارة (via ETag) قبل ما يستخدم أي نسخة مخزّنة - حل دائم بدل
// تفريغ الكاش يدوياً بعد كل نشر مستقبلي
function noCacheServiceWorker(): Plugin {
  const NO_CACHE_PATHS = /^\/(sw\.js|registerSW\.js|manifest\.webmanifest)(\?.*)?$/
  return {
    name: 'no-cache-service-worker',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && NO_CACHE_PATHS.test(req.url)) {
          res.setHeader('Cache-Control', 'no-cache')
        }
        next()
      })
    },
  }
}

// ✅ React Fast Refresh (vite-plugin-react) يحقن سكربت inline بالصفحة أثناء
// "vite dev" فقط — وCSP الصارمة بـindex.html (مناسبة وصحيحة للإنتاج) كانت
// تمنعه فتظهر مخالفة CSP بالكونسول محلياً. هذا التخفيف يطبّق فقط أثناء
// "serve" (dev)، والبناء الفعلي للإنتاج يبقى بنفس الـCSP الصارمة بدون أي تغيير
function devCspRelax(): Plugin {
  return {
    name: 'dev-csp-relax',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(
        "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com;",
        "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com;"
      )
    },
  }
}

// ✅ نأخذ رقم النسخة من الـ commit الحقيقي وقت البناء — مش رقم يدوي بينسى تحديثه،
// هيك بنعرف بالضبط شو الكود المنشور فعلياً بأي بيئة (تفادياً لالتباس صار سابقاً)
const commitHash = (() => {
  try { return execSync('git rev-parse --short HEAD').toString().trim() }
  catch { return 'unknown' }
})()
const buildTime = new Date().toISOString()

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(commitHash),
    __BUILD_TIME__: JSON.stringify(buildTime),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    // ✅ بعض اختبارات EditAppointment تقترب من 5000ms (المهلة الافتراضية)
    // حتى بتشغيل منفرد — وتتجاوزها فعلاً عند تشغيل الـ46 ملف معاً (ضغط CPU
    // حقيقي من jsdom + worker pool)، رغم إنها تنجح دائماً بالعزل. مش خلل
    // بالكود، فقط مهلة ضيقة جداً لحمل كامل مجموعة الاختبارات.
    testTimeout: 10000,
  },

  plugins: [
    react(),
    noCacheServiceWorker(),
    devCspRelax(),

    VitePWA({
      // ✅ 'prompt' (الافتراضي) — السيرفس وركر الجديد يبقى "بالانتظار" لحد ما
      // المستخدم يوافق على إعادة التحميل (UpdatePrompt.tsx)، بدل تفعيل فوري
      // صامت ممكن يقاطع نموذج مفتوح وسط التعبئة (حجز موعد، فاتورة...)
      // ✅ نسجّل الـ service worker بأنفسنا (src/components/UpdatePrompt.tsx)
      // بدل السكربت الافتراضي المحقون تلقائياً — ذاك يسجّل مرة وحدة بس عند
      // تحميل الصفحة وما يتحقق من تحديثات بعدها أبداً، فأي نشر جديد ما يوصل
      // المستخدم إلا لو مسح بيانات المتصفح يدوياً أو أغلق كل التابات وفتحها
      injectRegister: false,

      // بدونها لا يُسجَّل service worker ولا manifest أثناء "vite dev"،
      // فلا يُطلق المتصفح beforeinstallprompt إطلاقاً — يمنع اختبار PWAInstallPrompt محلياً
      devOptions: {
        enabled: true,
      },

      includeAssets: [
        'icons/icon-96x96.png',
        'icons/icon-144x144.png',
      ],

      manifest: {
        name: 'CURA — Clinic Management',
        short_name: 'CURA',
        description: 'نظّم مواعيد المرضى وملفاتهم وفواتير العيادة مع CURA، نظام إدارة عيادات بواجهة عربية وإنجليزية.',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#5B8C8F',
        background_color: '#F5F7F8',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',

        icons: [
          { src: '/icons/icon-72x72.png', sizes: '72x72', type: 'image/png' },
          { src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' },
          { src: '/icons/icon-128x128.png', sizes: '128x128', type: 'image/png' },
          { src: '/icons/icon-144x144.png', sizes: '144x144', type: 'image/png' },
          { src: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
          {
            src: '/icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-384x384.png',
            sizes: '384x384',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          // ✅ "any maskable" بملف واحد كانت تخلي أندرويد يقص الشعار فعلياً —
          // الشعار يمتد لـ54% من المركز بينما "منطقة الأمان" لقص maskable نصف
          // قطرها 40% بس، فحوالي 15% من الشعار والنص ينقص عند القص الدائري/
          // المربع-دائري. نسختان منفصلتان هنا بهامش إضافي (محتوى يصل 38% بالكثير)
          // تبقى ضمن منطقة الأمان بأي شكل قص يطبّقه النظام
          {
            src: '/icons/icon-192x192-maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-512x512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // ✅ بدون skipWaiting — السيرفس وركر الجديد يضل "ينتظر" (waiting) لحد
        // ما المستخدم يضغط تحديث (UpdatePrompt.tsx)، بدل ما يُفعّل نفسه فوراً
        // ويحدّث كل التابات المفتوحة بصمت وسط أي نموذج مفتوح
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },

          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],

  // Development only
  server: {
    host: '0.0.0.0',
    port: 5173,

    proxy: {
      '/api': {
        target: 'http://localhost:5192',
        changeOrigin: true,
        secure: false,
      },
      // ✅ الشعارات (وأي ملف ثابت آخر) تُخدَّم من wwwroot الباك اند مباشرة، لا من
      // الفرونت اند — بدونها أي مسار نسبي مثل "/logos/x.png" يضرب سيرفر Vite
      // نفسه (404) بدل الباك اند
      '/logos': {
        target: 'http://localhost:5192',
        changeOrigin: true,
        secure: false,
      },
    },

    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '192.168.1.52',
      'aqil.tailbc17de.ts.net',
      'cura100.com',
      'www.cura100.com',
    ],
  },

  // Production preview
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5192',
        changeOrigin: true,
        secure: false,
      },
      '/logos': {
        target: 'http://localhost:5192',
        changeOrigin: true,
        secure: false,
      },
    },
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      'aqil.tailbc17de.ts.net',
      'cura100.com',
      'www.cura100.com',
    ],
  },
})