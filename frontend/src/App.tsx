import { lazy, Suspense, useEffect } from 'react'
import NotFound from '@/pages/NotFound'
import { Routes, Route, useLocation } from 'react-router'
import SiteHeader from '@/components/SiteHeader'
import MetrikaTracker from '@/components/MetrikaTracker'
import { metadata } from '@/seo'
import Home from '@/pages/Home'

function UnavailablePage() {
  return (
    <main role="alert" className="mx-auto max-w-6xl px-4 py-12 text-foreground">
      <p>Не удалось загрузить страницу. Проверьте соединение и обновите её.</p>
      <button type="button" className="cp-action mt-4 rounded-lg bg-action px-4 py-3 text-white"
        onClick={() => window.location.reload()}>
        Обновить страницу
      </button>
    </main>
  )
}

function pageLoadError() {
  return { default: UnavailablePage }
}

const SharedBuild = lazy(() => import('@/pages/SharedBuild').catch(pageLoadError))
const Configurator = lazy(() => import('@/pages/Configurator').catch(pageLoadError))
const ReplaceComponent = lazy(() => import('@/pages/ReplaceComponent').catch(pageLoadError))
const Catalog = lazy(() => import('@/pages/Catalog').catch(pageLoadError))
const ComponentDetail = lazy(() => import('@/pages/ComponentDetail').catch(pageLoadError))
const ReadyBuilds = lazy(() => import('@/pages/ReadyBuilds').catch(pageLoadError))
const Help = lazy(() => import('@/pages/Help').catch(pageLoadError))
const AboutData = lazy(() => import('@/pages/AboutData').catch(pageLoadError))
const Login = lazy(() => import('@/pages/Login').catch(pageLoadError))
const Account = lazy(() => import('@/pages/Account').catch(pageLoadError))

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    const { title, description, robots, url } = metadata(pathname)
    document.title = title
    for (const [key, value] of Object.entries({
      description, robots, 'og:title': title, 'og:description': description, 'og:url': url,
    })) {
      const attr = key.startsWith('og:') ? 'property' : 'name'
      const tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`) ?? document.createElement('meta')
      if (!value) {
        tag.remove()
        continue
      }
      tag.setAttribute(attr, key)
      tag.content = value
      if (!tag.isConnected) document.head.append(tag)
    }
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.createElement('link')
    if (url) {
      canonical.rel = 'canonical'
      canonical.href = url
      if (!canonical.isConnected) document.head.append(canonical)
    } else canonical.remove()
  }, [pathname])

  return (
    <div className="min-h-dvh bg-background">
      <MetrikaTracker />
      <SiteHeader />
      <Suspense fallback={
        <main role="status" className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Загружаем страницу…
        </main>
      }>
        <Routes>
          <Route path="/share" element={<SharedBuild />} />
          <Route path="/" element={<Home />} />
          <Route path="/configurator" element={<Configurator />} />
          <Route path="/configurator/replace/:category" element={<ReplaceComponent />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/catalog/:id" element={<ComponentDetail />} />
          <Route path="/builds" element={<ReadyBuilds />} />
          <Route path="/help" element={<Help />} />
          <Route path="/help/data" element={<AboutData />} />
          <Route path="/login" element={<Login />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </div>
  )
}
