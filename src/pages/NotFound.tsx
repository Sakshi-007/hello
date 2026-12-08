import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ToolScope } from '../tool/ToolScope'

/**
 * Any address that isn't Home, Videos or a video: the editor's "This video doesn't exist", for a page. On the
 * production build the exploration pages (the lab, the stickers, the ideas, the films, the kit) land here too: they're
 * dev only (main.tsx), and Vercel answers them with this page and a 404 (vercel.json, vite.config.ts's 404.html).
 */
export function NotFound() {
  return (
    <ToolScope>
      <div className="grid h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3">
          <p>This page doesn’t exist.</p>
          <Button asChild>
            <Link to="/">Back to all videos</Link>
          </Button>
        </div>
      </div>
    </ToolScope>
  )
}
