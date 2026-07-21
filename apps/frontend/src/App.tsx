import { Routes, Route } from 'react-router-dom'
import { HomePage } from '@/pages/HomePage'
import { SearchPage } from '@/pages/SearchPage'
import { IconDetailPage } from '@/pages/IconDetailPage'
import { CachePage } from '@/pages/CachePage'
import { Layout } from '@/components/Layout'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/cache" element={<CachePage />} />
        <Route path="/icon/:id" element={<IconDetailPage />} />
      </Routes>
    </Layout>
  )
}
