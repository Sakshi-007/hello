import { useEffect, useRef, useState } from 'react'
import { downloadBlob, exportVideo, fileNameFor } from '../lib/export'
import { filmOf, filmSeconds } from '../lib/films'
import type { Scene } from '../lib/render'
import type { Format } from '../lib/types'
import { Modal } from './Modal'

type JobState =
  | { status: 'queued' }
  | { status: 'rendering'; progress: number }
  | { status: 'done'; blob: Blob }
  | { status: 'error'; message: string }

export function ExportDialog({
  projectName,
  scene,
  formats,
  onClose,
}: {
  projectName: string
  scene: Scene
  formats: Format[]
  onClose: () => void
}) {
  const [jobs, setJobs] = useState<Record<string, JobState>>(() =>
    Object.fromEntries(formats.map((f) => [f.id, { status: 'queued' } as JobState])),
  )
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    abortRef.current = controller
    // Snapshot settings so edits during export don't change the output.
    const snapshot: Scene = { ...scene, settings: structuredClone(scene.settings) }

    ;(async () => {
      for (const format of formats) {
        if (controller.signal.aborted) return
        try {
          setJobs((j) => ({ ...j, [format.id]: { status: 'rendering', progress: 0 } }))
          const blob = await exportVideo(
            snapshot,
            format,
            (progress) => setJobs((j) => ({ ...j, [format.id]: { status: 'rendering', progress } })),
            controller.signal,
          )
          setJobs((j) => ({ ...j, [format.id]: { status: 'done', blob } }))
          downloadBlob(blob, fileNameFor(projectName, format))
        } catch (e) {
          if (controller.signal.aborted) return
          setJobs((j) => ({ ...j, [format.id]: { status: 'error', message: (e as Error).message || 'Export failed' } }))
        }
      }
    })()

    return () => controller.abort()
    // Run once per dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const states = Object.values(jobs)
  const finished = states.every((j) => j.status === 'done' || j.status === 'error')

  return (
    <Modal
      title="Export videos"
      onClose={onClose}
      width={480}
      footer={
        <>
          <span className="muted">
            {filmSeconds(filmOf(scene.settings.film))}s loop · 30 fps · H.264 MP4
          </span>
          <button className={`button ${finished ? 'primary' : ''}`} onClick={onClose}>
            {finished ? 'Done' : 'Cancel'}
          </button>
        </>
      }
    >
      <ul className="export-list">
        {formats.map((f) => {
          const job = jobs[f.id]
          return (
            <li key={f.id} className="export-item">
              <div className="export-info">
                <div className="export-title">
                  {f.label} <span className="muted">{f.ratio}</span>
                </div>
                <div className="muted small">
                  {f.width}×{f.height}
                </div>
              </div>
              <div className="export-status">
                {job.status === 'queued' && <span className="muted small">Waiting…</span>}
                {job.status === 'rendering' && (
                  <div className="progress" aria-label="Progress">
                    <div className="progress-bar" style={{ width: `${Math.round(job.progress * 100)}%` }} />
                  </div>
                )}
                {job.status === 'done' && (
                  <button className="link-button" onClick={() => downloadBlob(job.blob, fileNameFor(projectName, f))}>
                    Download again ({formatBytes(job.blob.size)})
                  </button>
                )}
                {job.status === 'error' && <span className="error small">{job.message}</span>}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="muted small">Files download automatically as each one finishes. Keep this tab open until they're all done.</p>
    </Modal>
  )
}

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
