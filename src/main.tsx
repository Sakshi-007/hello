import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Dashboard } from './pages/Dashboard'
import { Editor } from './pages/Editor'
import { LabPage } from './lab/LabPage'
import { IdeasPage } from './ideas/IdeasPage'
import { FilmsPage } from './films/FilmsPage'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/p/:id" element={<Editor />} />
        <Route path="/lab" element={<LabPage />} />
        <Route path="/ideas" element={<IdeasPage />} />
        <Route path="/films" element={<FilmsPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
