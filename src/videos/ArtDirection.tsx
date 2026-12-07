import { CANVASES, FIGMA_H, type CanvasPair, type CanvasPhoto } from './canvases'
import { ART_WORDS } from './words'

/**
 * The art direction sheet on the Videos page (V5; 228:1281, the top, and 216:1314, scrolled): the stage becomes a page
 * that scrolls, holding one dark sheet (#444, corners 4, the paper shadow), as the sticker sheet holds its light one.
 *
 * It opens with her vision (228:1331, in Inter as the Figma is): "What's next", the heading, her proposal line, her
 * brand paragraph, her vision (a placeholder until she writes it, in words.ts), a hairline and the images' note. Then
 * the canvases, her pick (7 Dec): the Cosmos set (76:2), its eight groups, each pair of photos with its caption and
 * its two credits, each a link to where the photo was found.
 *
 * The Figma shows the canvases as a stand-in picture of the whole section, made small (photos about 66 tall, captions
 * unreadable). Here they keep that section's own layout, at a size that reads: every photo one height (160, so 4
 * between the two of a pair, as the Figma's 8 at 304), pairs side by side and wrapping, ragged at the right, as the
 * section does; most rows hold two. Its sizes, set in the sheet's type: group names Medium 20 white, captions 14 and
 * credits 12, grey (a little lighter than the section's #b8b8b8 and #999, so the credits read on #444).
 *
 * Where things go, at 1440 × 900 (a 1120 × 900 stage): the sheet 880 wide (120 in at each side, as the film and the
 * sticker sheet), 40 from the top and 40 past its end; 64 inside. On a smaller stage, the same share.
 *
 * The photos load as you scroll (loading="lazy"), each sized before it comes, so nothing moves when it does.
 */

/** Every photo's height on the sheet. */
const PHOTO_H = 160
/** Between the two photos of a pair: the Figma's 8 at 304 tall. */
const PAIR_GAP = 4

const widthOf = (p: CanvasPhoto) => Math.round((p.w * PHOTO_H) / FIGMA_H)

export function ArtDirection() {
  return (
    <div className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-stage">
      <div className="py-10" style={{ paddingInline: 'min(120px, 10.72%)' }}>
        <article
          aria-labelledby="art-heading"
          className="rounded-[4px] bg-[#444] p-16 font-[400] text-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.04)]"
          style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        >
          <div className="flex max-w-[640px] flex-col gap-4">
            <p className="text-[14px]/5 font-[500] text-white/60">{ART_WORDS.label}</p>
            <h2 id="art-heading" className="text-[32px]/10 font-[500]">
              {ART_WORDS.heading}
            </h2>
            <p className="text-[16px]/[26px] text-white/70">{ART_WORDS.proposal}</p>
            <p className="text-[16px]/[26px] text-white/90">{ART_WORDS.brand}</p>
            <p className="text-[16px]/[26px] text-white/50">{ART_WORDS.vision}</p>
          </div>
          {/* The one line: 48 above and below, across the sheet's inside (228:1337). */}
          <hr className="my-12 h-px border-0 bg-white/16" />
          <p className="max-w-[640px] text-[13px]/5 text-white/50">{ART_WORDS.note}</p>

          {CANVASES.map((group) => (
            <section key={group.name} aria-labelledby={idOf(group.name)} className="mt-12">
              <h3 id={idOf(group.name)} className="text-[20px]/7 font-[500]">
                {group.name}
              </h3>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-8">
                {group.pairs.map((pair) => (
                  <Pair key={pair.caption} pair={pair} />
                ))}
              </div>
            </section>
          ))}
        </article>
      </div>
    </div>
  )
}

function Pair({ pair }: { pair: CanvasPair }) {
  const [a, b] = pair.photos
  return (
    <figure className="m-0" style={{ width: widthOf(a) + PAIR_GAP + widthOf(b) }}>
      <div className="flex" style={{ gap: PAIR_GAP }}>
        {pair.photos.map((p) => (
          <img
            key={p.file}
            src={`/videos/art-direction/${p.file}`}
            alt={p.note ?? pair.caption}
            width={widthOf(p)}
            height={PHOTO_H}
            loading="lazy"
            decoding="async"
            className="block shrink-0 bg-white/5"
            style={{ width: widthOf(p), height: PHOTO_H }}
          />
        ))}
      </div>
      <figcaption className="mt-2">
        <span className="block text-[14px]/5 text-white/70">{pair.caption}</span>
        <span className="mt-0.5 block text-[12px]/4 text-white/60">
          {ART_WORDS.photos} <Credit photo={a} />
          <span aria-hidden className="mx-1.5">
            ·
          </span>
          <Credit photo={b} />
        </span>
      </figcaption>
    </figure>
  )
}

/** A credit, linked to where the photo was found: underlined faintly, so it shows it's a link without a colour. */
function Credit({ photo }: { photo: CanvasPhoto }) {
  return (
    <a
      href={photo.href}
      target="_blank"
      rel="noreferrer"
      className="rounded-[2px] underline decoration-white/25 underline-offset-2 outline-none hover:text-white/90 hover:decoration-white/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      {photo.credit}
    </a>
  )
}

const idOf = (name: string) => `art-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`
