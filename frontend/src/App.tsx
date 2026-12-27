import NotFound from '@/pages/NotFound'
import SharedBuild from '@/pages/SharedBuild'
import { Routes, Route } from 'react-router'
import SiteHeader from '@/components/SiteHeader'
import MetrikaTracker from '@/components/MetrikaTracker'
import Home from '@/pages/Home'
import Configurator from '@/pages/Configurator'
import ReplaceComponent from '@/pages/ReplaceComponent'
import Catalog from '@/pages/Catalog'
import ComponentDetail from '@/pages/ComponentDetail'
import ReadyBuilds from '@/pages/ReadyBuilds'
import Help from '@/pages/Help'
import AboutData from '@/pages/AboutData'
import Login from '@/pages/Login'
import Account from '@/pages/Account'

export default function App() {
  return (
    <div className="min-h-dvh bg-background">
      <MetrikaTracker />
      <SiteHeader />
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
    </div>
  )
}
