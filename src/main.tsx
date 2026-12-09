import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { Dashboard } from './pages/Dashboard'
import { NotFound } from './pages/NotFound'
import { VideosPage } from './videos/VideosPage'
import { DesktopPage } from './videos/DesktopOnly'
import { Editor } from './tool/Editor'
import { DataSwitch } from './tool/DataSwitch'
import './styles.css'

/*
 * The exploration pages: dev only. The production build has Home, Videos and the editor (a video, from Home); any
 * other address is "This page doesn't exist", with a 404 from Vercel. Their code stays, and on the dev server they
 * work as before. `import.meta.env.DEV` is false in a build, so this list and its imports are left out of it.
 */
const DEV_PAGES = import.meta.env.DEV
  ? [
      { path: '/lab', Page: lazy(() => import('./lab/LabPage').then((m) => ({ default: m.LabPage }))) },
      { path: '/stickers', Page: lazy(() => import('./stickers/StickersPage').then((m) => ({ default: m.StickersPage }))) },
      { path: '/kit', Page: lazy(() => import('./tool/KitPage').then((m) => ({ default: m.KitPage }))) },
      { path: '/ideas', Page: lazy(() => import('./ideas/IdeasPage').then((m) => ({ default: m.IdeasPage }))) },
      { path: '/films', Page: lazy(() => import('./films/FilmsPage').then((m) => ({ default: m.FilmsPage }))) },
    ]
  : []

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <DesktopPage>
              <Dashboard />
            </DesktopPage>
          }
        />
        <Route path="/videos" element={<VideosPage />} />
        <Route
          path="/p/:id"
          element={
            <DesktopPage>
              <Editor />
            </DesktopPage>
          }
        />
        {DEV_PAGES.map(({ path, Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={null}>
                <Page />
              </Suspense>
            }
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
      {import.meta.env.DEV && <DataSwitch />}
      {/* Vercel Web Analytics (her ask, 9 Dec): page views, no cookies; the same "page" on a route change. Sends only on
          the deployed site; on the dev server it logs to the console instead. */}
      <Analytics />
    </BrowserRouter>
  </StrictMode>,
)
