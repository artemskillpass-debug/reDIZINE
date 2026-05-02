import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Index from './Index.tsx'
import LoginPage from './components/auth/LoginPage.tsx'
import DemoPage from './components/auth/DemoPage.tsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/demo" element={<DemoPage />} />
      </Routes>
    </BrowserRouter>
  )
}
