import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Dashboard } from './pages/Dashboard'
import { VideosPage } from './videos/VideosPage'
import { Editor } from './tool/Editor'
import { LabPage } from './lab/LabPage'
import { StickersPage } from './stickers/StickersPage'
import { KitPage } from './tool/KitPage'
import { DataSwitch } from './tool/DataSwitch'
import { IdeasPage } from './ideas/IdeasPage'
import { FilmsPage } from './films/FilmsPage'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/videos" element={<VideosPage />} />
        <Route path="/p/:id" element={<Editor />} />
        <Route path="/lab" element={<LabPage />} />
        <Route path="/stickers" element={<StickersPage />} />
        {import.meta.env.DEV && <Route path="/kit" element={<KitPage />} />}
        <Route path="/ideas" element={<IdeasPage />} />
        <Route path="/films" element={<FilmsPage />} />
      </Routes>
      {import.meta.env.DEV && <DataSwitch />}
    </BrowserRouter>
  </StrictMode>,
)
