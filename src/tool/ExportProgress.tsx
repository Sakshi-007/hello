import { useEffect, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { downloadBlob, exportVideo, fileNameFor } from '../lib/export'
import { filmOf, filmSeconds } from '../lib/films'
import type { Scene } from '../lib/render'
import type { Format } from '../lib/types'
import { EXPORT_SIZES } from './ExportSheet'

/**
 * A stand-in for the export's progress and done (N5): neither is drawn in the Figma yet. It's the original repo's
 * dialog (src/components/ExportDialog.tsx, which it replaces) in the tool's own parts, as plain as it can be: each
 * size makes in turn and downloads when it's made; Cancel stops, Done shuts. Escape cancels, as before; a click
 * outside does nothing, so a stray one can't stop an export.
 */

type Job =
  | { status: 'queued' }
  | { status: 'making'; progress: number }
  | { status: 'done'; blob: Blob }
  | { status: 'error'; message: string }

export function ExportProgress({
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
  const [jobs, setJobs] = useState<Record<string, Job>>(() =>
    Object.fromEntries(formats.map((f) => [f.id, { status: 'queued' } as Job])),
  )
  const abort = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    abort.current = controller
    // What's made is what was set when Export was pressed, whatever changes meanwhile.
    const snapshot: Scene = { ...scene, settings: structuredClone(scene.settings) }
    const set = (id: string, job: Job) => setJobs((j) => ({ ...j, [id]: job }))
    ;(async () => {
      for (const format of formats) {
        if (controller.signal.aborted) return
        try {
          set(format.id, { status: 'making', progress: 0 })
          const blob = await exportVideo(snapshot, format, (progress) => set(format.id, { status: 'making', progress }), controller.signal)
          set(format.id, { status: 'done', blob })
          downloadBlob(blob, fileNameFor(projectName, format))
        } catch (e) {
          if (controller.signal.aborted) return
          // In plain words (N8): the encoder's own message means nothing to the person exporting. Kept for us.
          console.error(e)
          set(format.id, { status: 'error', message: 'This size couldn’t be made. Export it again.' })
        }
      }
    })()
    return () => controller.abort()
    // Once per export.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finished = Object.values(jobs).every((j) => j.status === 'done' || j.status === 'error')
  const count = formats.length
  const title = finished ? `${count} ${count === 1 ? 'video' : 'videos'} exported` : `Exporting ${count} ${count === 1 ? 'video' : 'videos'}`

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/20" />
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed top-1/2 left-1/2 z-50 flex w-90 -translate-x-1/2 -translate-y-1/2 flex-col rounded bg-background px-4 pb-3 shadow-[0_8px_32px_rgba(0,0,0,0.16)] outline-none"
        >
          <div className="flex h-12 items-center">
            <Dialog.Title className="text-sm font-semibold">{title}</Dialog.Title>
          </div>
          <Dialog.Description className="sr-only">
            Each video downloads as soon as it’s made. Keep this tab open until they’re all done.
          </Dialog.Description>
          <ul className="flex flex-col">
            {formats.map((f) => {
              const job = jobs[f.id]
              const use = EXPORT_SIZES.find((s) => s.id === f.id)?.use
              return (
                <li key={f.id} className="flex h-9 items-center gap-3">
                  <span className="w-[34px] shrink-0 text-sm">{f.ratio}</span>
                  <span className="w-34 shrink-0 text-xs text-muted-foreground">
                    {f.width} × {f.height}
                    {use && ` · ${use}`}
                  </span>
                  <span className="flex min-w-0 flex-1 justify-end text-xs text-muted-foreground">
                    {job.status === 'queued' && 'Waiting'}
                    {job.status === 'making' && (
                      <span
                        role="progressbar"
                        aria-label={`${f.ratio} video`}
                        aria-valuenow={Math.round(job.progress * 100)}
                        className="h-1 w-full overflow-hidden rounded-full bg-field"
                      >
                        <span
                          className="block h-full origin-left bg-foreground"
                          style={{ transform: `scaleX(${job.progress})` }}
                        />
                      </span>
                    )}
                    {job.status === 'done' && (
                      <button
                        type="button"
                        onClick={() => downloadBlob(job.blob, fileNameFor(projectName, f))}
                        className="rounded font-medium text-quiet outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Download again · {formatBytes(job.blob.size)}
                      </button>
                    )}
                    {job.status === 'error' && <span className="text-destructive">{job.message}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="pt-2 text-xs text-muted-foreground">
            {filmSeconds(filmOf(scene.settings.film))} s loop · 30 fps · MP4. Each one downloads when it’s made.
          </p>
          <div className="flex justify-end pt-4">
            <Dialog.Close asChild>
              <Button variant={finished ? 'default' : 'quiet'} className={finished ? undefined : 'h-9 px-3'}>
                {finished ? 'Done' : 'Cancel'}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
