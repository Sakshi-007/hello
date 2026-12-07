import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Dashboard } from './pages/Dashboard'
import { Editor } from './tool/Editor'
import { LabPage } from './lab/LabPage'
import { StickersPage } from './stickers/StickersPage'
import { KitPage } from './tool/KitPage'
import { TuneStart } from './tool/TuneStart'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/p/:id" element={<Editor />} />
        <Route path="/lab" element={<LabPage />} />
        <Route path="/stickers" element={<StickersPage />} />
        {import.meta.env.DEV && <Route path="/kit" element={<KitPage />} />}
        {import.meta.env.DEV && <Route path="/tune" element={<TuneStart />} />}
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
