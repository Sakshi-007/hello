import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createProject, listProjects, putLogo, updateProject } from '../lib/db'
import { loadSampleLogo, SAMPLE_LOGOS } from '../lib/samples'
import { showTuner } from './ClickTuner'

/**
 * Dev only, at /tune: opens the most recent video with the click tuner showing, so she doesn't have to edit the
 * address (her ask, 7 Dec). With no videos yet, it makes one with the Google sample first.
 *
 * Parked (7 Dec): the click left the editor (her call: sound there is overkill), so nothing routes here now. Once
 * /videos is on this branch, point this at it and route /tune again in main.tsx, with ClickTuner mounted there.
 */
export function TuneStart() {
  const navigate = useNavigate()
  useEffect(() => {
    let live = true
    void (async () => {
      showTuner(true)
      let id = (await listProjects())[0]?.id
      if (!id) {
        const sample = SAMPLE_LOGOS.find((s) => s.fileName === 'google.svg') ?? SAMPLE_LOGOS[0]
        const p = await createProject('Google')
        await putLogo(p.id, await loadSampleLogo(sample))
        await updateProject(p.id, { logoName: sample.fileName })
        id = p.id
      }
      if (live) navigate(`/p/${id}`, { replace: true })
    })()
    return () => {
      live = false
    }
  }, [navigate])
  return null
}
