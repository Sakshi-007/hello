import { useEffect, useState } from 'react'
import { INK_BOX, inkTile, type InkTile } from './logos'

/**
 * A sample logo in ink, fitted in 76 × 24 and centred as the eye sees it (logos.ts, inkTile): the Videos page's
 * switcher, the editor's sample menu and New video's samples all draw them this way. Its name until it's drawn, or if
 * it fails.
 */
export function SampleInk({ fileName, name }: { fileName: string; name: string }) {
  const [tile, setTile] = useState<InkTile | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    inkTile(fileName).then(
      (t) => alive && setTile(t),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [fileName])

  if (failed) return <span className="text-xs text-muted-foreground">{name}</span>
  if (!tile) return <span style={{ width: INK_BOX.w, height: INK_BOX.h }} />
  return (
    <img
      src={tile.url}
      alt=""
      draggable={false}
      style={{ width: tile.w, height: tile.h, transform: tile.dy ? `translateY(${tile.dy}px)` : undefined }}
    />
  )
}
