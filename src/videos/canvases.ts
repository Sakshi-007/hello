/**
 * The art direction's canvases (V5): the Cosmos set, Figma section "art direction · canvas · cosmos" (76:2), her pick
 * (7 Dec: the Cosmos set only, not the open-licence one). 44 canvases in eight groups, two photos each, in the Figma's
 * order, with the Figma's captions and credits (sakshi-assets hello/canvases-cosmos-credits.md, "Credit (as in Figma)",
 * each linked to where the photo was found).
 *
 * Her call (6 Dec): shown as images for representation, credited under each pair, as a proposal for tldraw's branding;
 * and (7 Dec) committed with the page. Each photo is in public/videos/art-direction/, 320 tall (twice the sheet's
 * 160), WebP at quality 80: 1.5 MB for all 88.
 *
 * `w` is the photo's width when 304 tall, the Figma's (its own shape: none is cropped), so the page sizes each before
 * it loads. `note` is Cosmos's description, where it has one: the photo's alt text, else the caption is.
 */

export interface CanvasPhoto {
  file: string
  w: number
  credit: string
  href: string
  note?: string
}

export interface CanvasPair {
  caption: string
  photos: [CanvasPhoto, CanvasPhoto]
}

export interface CanvasGroup {
  name: string
  pairs: CanvasPair[]
}

/** The height every photo is drawn at in the Figma: `w` is for this. */
export const FIGMA_H = 304

export const CANVASES: CanvasGroup[] = [
  {
    name: 'Claude’s six',
    pairs: [
      {
        caption: 'Kolam at the threshold',
        photos: [
          {
            file: '00-kolam.webp',
            w: 243,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/806636983283086820',
          },
          {
            file: '01-kolam.webp',
            w: 304,
            credit: 'anu, Instagram',
            href: 'https://www.instagram.com/p/C3ihcxevymd/',
            note: 'A kolam drawing in Chennai.',
          },
        ],
      },
      {
        caption: 'A mathematician’s chalkboard',
        photos: [
          {
            file: '02-chalkboard.webp',
            w: 405,
            credit: 'Unknown, via Pinterest',
            href: 'https://in.pinterest.com/pin/7881368093997823/',
          },
          {
            file: '03-chalkboard.webp',
            w: 171,
            credit: 'Unknown, via Pinterest',
            href: 'https://de.pinterest.com/pin/12736811443013742/',
          },
        ],
      },
      {
        caption: 'Water calligraphy on pavement',
        photos: [
          {
            file: '04-dishu.webp',
            w: 405,
            credit: 'Unknown, via theaccounts.tumblr.com',
            href: 'http://theaccounts.tumblr.com/',
          },
          {
            file: '05-dishu.webp',
            w: 405,
            credit: 'Alexander Gronsky, Instagram',
            href: 'https://www.instagram.com/p/DFZ4B8EojRX/',
          },
        ],
      },
      {
        caption: 'Cave hand stencils',
        photos: [
          {
            file: '06-stencils.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://uk.pinterest.com/pin/11540542794883560/',
          },
          {
            file: '07-stencils.webp',
            w: 228,
            credit: 'Ben Sack, Instagram',
            href: 'https://www.instagram.com/p/DT8PfQNkURu/',
            note: 'Rock art from the Cueva de las Manos (Cave of the Hands) in Santa Cruz, Argentina.',
          },
        ],
      },
      {
        caption: 'A napkin sketch',
        photos: [
          {
            file: '08-napkin.webp',
            w: 245,
            credit: 'Sketch: Marcus Jones, via MT Ai (Instagram)',
            href: 'https://www.instagram.com/p/DT8RHggD0Sc/',
            note: 'Concept car sketch by Marcus Jones, 2026.',
          },
          {
            file: '09-napkin.webp',
            w: 246,
            credit: 'Sorie Kim, Instagram',
            href: 'https://www.instagram.com/p/DJP7LmhSlzG/',
            note: 'An ink drawing on a napkin titled Napkin sketchbook.',
          },
        ],
      },
      {
        caption: 'A book margin full of notes',
        photos: [
          {
            file: '10-margin.webp',
            w: 304,
            credit: 'hafsah :), Instagram',
            href: 'https://www.instagram.com/p/CdVtWNfLq8u/',
            note: 'Annotations on a page from the novel Anna Karenina.',
          },
          {
            file: '11-margin.webp',
            w: 308,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/818177457350199016',
          },
        ],
      },
    ],
  },
  {
    name: 'Hands',
    pairs: [
      {
        caption: 'A cast everyone signs',
        photos: [
          {
            file: '12-cast.webp',
            w: 304,
            credit: 'Yvnnis, Instagram',
            href: 'https://www.instagram.com/p/DO_cKuIjHrn/',
          },
          { file: '13-cast.webp', w: 228, credit: 'Unknown, via Cosmos', href: 'https://www.cosmos.so/e/2045501063' },
        ],
      },
      {
        caption: 'A wall of names (backstage, bar)',
        photos: [
          {
            file: '14-signedwall.webp',
            w: 203,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/487514728433462862',
          },
          {
            file: '15-signedwall.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/1073686367425225958',
          },
        ],
      },
      {
        caption: 'Notes left by strangers',
        photos: [
          {
            file: '16-lennon.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/616008055327344401/',
          },
          {
            file: '17-lennon.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://uk.pinterest.com/pin/767019380285564131/',
          },
        ],
      },
      {
        caption: 'A quilt made by thousands',
        photos: [
          {
            file: '18-quilt.webp',
            w: 304,
            credit: 'Leather Archives, Instagram',
            href: 'https://www.instagram.com/p/DFYGxtbRiHw/',
          },
          {
            file: '19-quilt.webp',
            w: 304,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/425168021093264190',
          },
        ],
      },
      {
        caption: 'The back of a hand',
        photos: [
          {
            file: '20-palm.webp',
            w: 405,
            credit: 'MINNIE, Instagram',
            href: 'https://www.instagram.com/p/DN0FRdUZJf2/',
          },
          {
            file: '21-palm.webp',
            w: 382,
            credit: 'trentmunson, Instagram',
            href: 'https://www.instagram.com/p/DMv5FLQuRxD/',
          },
        ],
      },
      {
        caption: 'Hands with henna',
        photos: [
          {
            file: '22-henna.webp',
            w: 243,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/591167888627110937',
            note: 'A detailed view of a Mauritanian henna design on two hands, adorned with gold jewelry.',
          },
          {
            file: '23-henna.webp',
            w: 287,
            credit: 'thirst // 渇き, Instagram',
            href: 'https://www.instagram.com/p/DKcFEZTq9dH/',
          },
        ],
      },
    ],
  },
  {
    name: 'Where thinking happens',
    pairs: [
      {
        caption: 'Einstein’s blackboard',
        photos: [
          {
            file: '24-einstein.webp',
            w: 235,
            credit: 'Unknown (1930), via Pinterest',
            href: 'https://www.pinterest.com/pin/975592338112671263',
            note: 'Albert Einstein beside a blackboard during a lecture at the University of Nottingham in 1930.',
          },
          {
            file: '25-einstein.webp',
            w: 304,
            credit: 'Unknown (1922), via Pinterest',
            href: 'https://pin.it/3GBu99w',
            note: 'Albert Einstein lecturing on the Theory of Relativity at the Collège de France in Paris, 1922.',
          },
        ],
      },
      {
        caption: 'Feynman’s blackboard',
        photos: [
          {
            file: '26-feynman.webp',
            w: 304,
            credit: 'Michelle Feynman, via Pinterest',
            href: 'https://www.pinterest.com/pin/412572015877771578',
            note: 'Physicist Richard Feynman. Photo by Michelle Feynman.',
          },
          {
            file: '27-feynman.webp',
            w: 405,
            credit: 'Unknown, via kottke.org',
            href: 'https://kottke.org/17/06/if-you-cant-explain-something-in-simple-terms-you-dont-understand-it',
          },
        ],
      },
      {
        caption: 'Drawing plays: tactics board, telestrator',
        photos: [
          {
            file: '28-tactics.webp',
            w: 243,
            credit: 'Matthew David Stith, Instagram',
            href: 'https://www.instagram.com/p/C51zqzHIm04/',
          },
          {
            file: '29-tactics.webp',
            w: 304,
            credit: 'Unknown, via Legends Of Sport (Instagram)',
            href: 'https://www.instagram.com/p/DQ5FIblEVRi/',
            note: 'Basketball coach Lenny Wilkens reviews a play.',
          },
        ],
      },
      {
        caption: 'A wall of sticky notes',
        photos: [
          {
            file: '30-postits.webp',
            w: 304,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/975521969302758385',
          },
          {
            file: '31-postits.webp',
            w: 228,
            credit: 'FIA, Instagram',
            href: 'https://www.instagram.com/p/DUgfv7KjPc3/',
            note: 'Behind the scenes of a set design for a Spring/Summer 2026 lookbook shoot.',
          },
        ],
      },
      {
        caption: 'A storyboard wall',
        photos: [
          {
            file: '32-storyboard.webp',
            w: 320,
            credit: 'Present Tense (Léa Guillon), Instagram',
            href: 'https://www.instagram.com/p/DJZb5E8sXh8/',
            note: 'Artist Léa Guillon with her Master’s graduate project at Present Tense in London.',
          },
          {
            file: '33-storyboard.webp',
            w: 304,
            credit: 'Unknown, via Design Scene',
            href: 'https://www.designscene.net/2022/11/the-iconic-designs-of-virgil-abloh.html',
            note: 'Designer Virgil Abloh in his studio.',
          },
        ],
      },
      {
        caption: 'A board of notes and string',
        photos: [
          {
            file: '34-stringboard.webp',
            w: 232,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/611785930644706620',
          },
          {
            file: '35-stringboard.webp',
            w: 304,
            credit: 'Unknown, via Cosmos',
            href: 'https://www.cosmos.so/e/827014678',
          },
        ],
      },
    ],
  },
  {
    name: 'Walls and stone',
    pairs: [
      {
        caption: 'Cave walls',
        photos: [
          {
            file: '36-sulawesi.webp',
            w: 375,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/864268984783701994',
          },
          {
            file: '37-sulawesi.webp',
            w: 304,
            credit: 'Unknown, via Pinterest',
            href: 'http://media-cache-ak0.pinimg.com/750x/17/bf/52/17bf52dabb9386c039bfcb6b224e6890.jpg',
          },
        ],
      },
      {
        caption: 'Pompeii’s walls',
        photos: [
          {
            file: '38-pompeii.webp',
            w: 398,
            credit: 'Unknown, via Graffiti Artists for Hire',
            href: 'https://90degrees.graffitiartistsforhire.com.au/insights/the-history-of-graffiti/',
          },
          {
            file: '39-pompeii.webp',
            w: 458,
            credit: 'Stock photo (Dollar Photo Club), via archive.org',
            href: 'https://archive.org/details/caesar-augustus-vatican-museums-september-2015-1_202012/Dollarphotoclub_58051937.jpg',
          },
        ],
      },
      {
        caption: 'Wax tablets',
        photos: [
          {
            file: '40-wax.webp',
            w: 203,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/550072542013918118',
          },
          {
            file: '41-wax.webp',
            w: 203,
            credit: 'Unknown, via intdessa.tumblr.com',
            href: 'https://intdessa.tumblr.com/post/166277065556',
          },
        ],
      },
      {
        caption: 'Birch bark',
        photos: [
          {
            file: '42-birch.webp',
            w: 362,
            credit: 'Ron Pippin (artwork), ronpippin.com',
            href: 'http://www.ronpippin.com/gallery/g_11/14.html',
          },
          {
            file: '43-birch.webp',
            w: 380,
            credit: '𝖆𝖒𝖇𝖊𝖗 𝖘𝖆𝖓𝖉𝖞, Instagram',
            href: 'https://www.instagram.com/p/DVMCl0DDSi-/',
          },
        ],
      },
      {
        caption: 'Old walls, written over',
        photos: [
          {
            file: '44-reichstag.webp',
            w: 304,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/299137600276873375',
          },
          {
            file: '45-reichstag.webp',
            w: 405,
            credit: 'Unknown, via Cosmos',
            href: 'https://www.cosmos.so/e/609040995',
          },
        ],
      },
      {
        caption: 'A beam everyone signs (then it is hidden)',
        photos: [
          {
            file: '46-stud.webp',
            w: 304,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/114349278034051418',
          },
          {
            file: '47-stud.webp',
            w: 228,
            credit: 'Matilda Djerf, Instagram',
            href: 'https://www.instagram.com/p/DcbqS6xCEt0/',
          },
        ],
      },
    ],
  },
  {
    name: 'Made to vanish',
    pairs: [
      {
        caption: 'Drawing in sand with one finger',
        photos: [
          {
            file: '48-vanuatu.webp',
            w: 405,
            credit: 'svyatoy istochnik, Instagram',
            href: 'https://www.instagram.com/p/DJaU8jEIMue/',
          },
          {
            file: '49-vanuatu.webp',
            w: 228,
            credit: 'Ondine Perfume, Instagram',
            href: 'https://www.instagram.com/p/DRgzqSyk5t3/',
          },
        ],
      },
      {
        caption: 'The beach',
        photos: [
          {
            file: '50-beach.webp',
            w: 243,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/133559945195008313',
          },
          { file: '51-beach.webp', w: 223, credit: 'Nirav Patel', href: 'http://www.niravpatelphoto.com/kinfolk-grid' },
        ],
      },
      {
        caption: 'Snow',
        photos: [
          {
            file: '52-snow.webp',
            w: 243,
            credit: 'Sonja Hinrichsen, via Slow Roads (Instagram)',
            href: 'https://www.instagram.com/p/CnFIswop9nB/',
            note: 'Snow Drawings by artist Sonja Hinrichsen in Eychauda, France, 2014.',
          },
          {
            file: '53-snow.webp',
            w: 416,
            credit: 'Simon Beck, via Are.na',
            href: 'https://www.are.na/block/21181256',
            note: 'A geometric snow mural by artist Simon Beck at Powder Mountain, Utah, commissioned by Summit.',
          },
        ],
      },
      {
        caption: 'Dust on a car',
        photos: [
          {
            file: '54-dust.webp',
            w: 232,
            credit: 'takeaway, Instagram',
            href: 'https://www.instagram.com/p/Df3A7HCvfQx/',
          },
          {
            file: '55-dust.webp',
            w: 405,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/e1_AfqPShxwudqPBMOtVCN0sRbIHyfua7plWdrxDiK6nQ0L7Uco_hY3Dg',
          },
        ],
      },
      {
        caption: 'A fogged window',
        photos: [
          {
            file: '56-fog.webp',
            w: 246,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/787567053624646119/',
          },
          {
            file: '57-fog.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://in.pinterest.com/pin/1078682548248578697/',
          },
        ],
      },
      {
        caption: 'Light in the air',
        photos: [
          {
            file: '58-light.webp',
            w: 243,
            credit: 'Darren Pearson, via Visual Spirits (Instagram)',
            href: 'https://www.instagram.com/p/C1X0ik0ODhR/',
            note: 'Monarch Butterfly, a light painting by artist Darren Pearson.',
          },
          {
            file: '59-light.webp',
            w: 247,
            credit: 'Gjon Mili for LIFE, via Instagram',
            href: 'https://www.instagram.com/p/ConFH68Oj74/',
            note: 'A 1949 photograph by Gjon Mili of Pablo Picasso creating a light drawing for LIFE Magazine.',
          },
        ],
      },
      {
        caption: 'The sky',
        photos: [
          {
            file: '60-sky.webp',
            w: 457,
            credit: 'Trevor Wisecup, Instagram',
            href: 'https://www.instagram.com/p/DNQtQp5xv6X/',
          },
          { file: '61-sky.webp', w: 243, credit: 'jingjingleo, Instagram', href: 'https://www.cosmos.so/e/476096227' },
        ],
      },
    ],
  },
  {
    name: 'Home',
    pairs: [
      {
        caption: 'The fridge door',
        photos: [
          {
            file: '62-fridge.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/603623156344476102',
          },
          {
            file: '63-fridge.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/1061582943431563587',
          },
        ],
      },
      {
        caption: 'A child’s wall',
        photos: [
          {
            file: '64-crayon.webp',
            w: 456,
            credit: 'Unknown, via Her View From Home',
            href: 'https://herviewfromhome.com/im-just-a-toddler-and-im-still-learning/',
          },
          {
            file: '65-crayon.webp',
            w: 306,
            credit: 'Martino Gamper, via Pinterest',
            href: 'https://www.pinterest.com/pin/853854410639532238',
            note: 'Photo by Martino Gamper. Psychoanalyst Donald Winnicott called such scribbles key to creativity.',
          },
        ],
      },
      {
        caption: 'A paper tablecloth',
        photos: [
          {
            file: '66-tablecloth.webp',
            w: 281,
            credit: 'Horses, Instagram',
            href: 'https://www.instagram.com/p/Cet6TQ1P99v/',
          },
          {
            file: '67-tablecloth.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/613685886764264798',
          },
        ],
      },
      {
        caption: 'Toilet paper',
        photos: [
          {
            file: '68-toiletpaper.webp',
            w: 293,
            credit: 'Marta Murgia, Instagram',
            href: 'https://www.instagram.com/p/CTCoVdTqR9M/',
          },
          {
            file: '69-toiletpaper.webp',
            w: 244,
            credit: 'Open All Hours, Instagram',
            href: 'https://www.instagram.com/p/DNVNgD8s32u/',
          },
        ],
      },
    ],
  },
  {
    name: 'Canvases that move',
    pairs: [
      {
        caption: 'Pakistan’s trucks',
        photos: [
          {
            file: '70-truck.webp',
            w: 253,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/319122323614774605',
          },
          { file: '71-truck.webp', w: 249, credit: 'Unknown, via Bazbuzz', href: 'https://www.bazbuzz.com/' },
        ],
      },
      {
        caption: 'Dhaka’s rickshaws',
        photos: [
          {
            file: '72-rickshaw.webp',
            w: 203,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/1117103882573088226',
          },
          {
            file: '73-rickshaw.webp',
            w: 263,
            credit: 'Justina Blakeney',
            href: 'http://blog.justinablakeney.com/2014/05/craft-by-world-market.html',
          },
        ],
      },
      {
        caption: 'A scroll, a typewriter',
        photos: [
          { file: '74-scroll.webp', w: 228, credit: 'Unknown, via Cosmos', href: 'https://www.cosmos.so/e/1609114180' },
          {
            file: '75-scroll.webp',
            w: 228,
            credit: 'J. P. Greene, Instagram',
            href: 'https://www.instagram.com/typewrittenlovenotes/p/DX4k8ZZFnrL/',
          },
        ],
      },
      {
        caption: 'A handscroll',
        photos: [
          {
            file: '76-handscroll.webp',
            w: 448,
            credit: 'Unknown, via Cosmos',
            href: 'https://www.cosmos.so/e/491639509',
          },
          {
            file: '77-handscroll.webp',
            w: 517,
            credit: 'Ma Quan (attr.), The Met, Open Access',
            href: 'https://images.metmuseum.org/CRDImages/as/original/DT241272.jpg',
            note: 'Flowers and Butterflies, an 18th-century handscroll attributed to Ma Quan.',
          },
        ],
      },
      {
        caption: 'The Bayeux Tapestry (and a joke on it)',
        photos: [
          {
            file: '78-bayeux.webp',
            w: 419,
            credit: 'Bayeux Tapestry, via Wikipedia',
            href: 'https://en.wikipedia.org/wiki/Bayeux_Tapestry',
          },
          {
            file: '79-bayeux.webp',
            w: 405,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.com/pin/807692514457605261',
          },
        ],
      },
    ],
  },
  {
    name: 'Trees, books, the land',
    pairs: [
      {
        caption: 'Aspen bark (arborglyphs)',
        photos: [
          { file: '80-aspen.webp', w: 456, credit: 'Unknown, via Cosmos', href: 'https://www.cosmos.so/e/1208063505' },
          {
            file: '81-aspen.webp',
            w: 228,
            credit: 'Unknown, via Pinterest',
            href: 'https://www.pinterest.ca/pin/369928556910769416/sent/',
          },
        ],
      },
      {
        caption: 'A book’s edge (fore-edge painting)',
        photos: [
          {
            file: '82-foreedge.webp',
            w: 436,
            credit: 'Rafael Osona Auction',
            href: 'http://www.rafaelosonaauction.com/antiques/2014/august-23-2014/rare-fore-edge-book/',
          },
          {
            file: '83-foreedge.webp',
            w: 175,
            credit: 'Unknown, via a Spotify playlist',
            href: 'https://open.spotify.com/playlist/6bvSJN1VxKCt9IWT08ozZE',
          },
        ],
      },
      {
        caption: 'A desert (Nazca Lines)',
        photos: [
          {
            file: '84-nazca.webp',
            w: 203,
            credit: 'Kitti Around the World',
            href: 'https://kittiaroundtheworld.com/best-things-to-do-in-nazca-peru/',
          },
          {
            file: '85-nazca.webp',
            w: 304,
            credit: 'Frankie Carino, via MAKE ROOM (Instagram)',
            href: 'https://www.instagram.com/p/Cv3cgKivMgN/',
            note: 'Frankie Carino’s photograph Nazca Lines Spiral (2020), capturing an ancient petroglyph in Peru.',
          },
        ],
      },
      {
        caption: 'A hillside (Uffington White Horse)',
        photos: [
          {
            file: '86-uffington.webp',
            w: 382,
            credit: 'Bill Brandt (1945), via Cosmos',
            href: 'https://www.cosmos.so/e/1274376788',
            note: 'The White Horse of Uffington, Berkshire, 1945. Photo by Bill Brandt.',
          },
          {
            file: '87-uffington.webp',
            w: 405,
            credit: 'Unknown, via Smithsonian Magazine',
            href: 'http://www.smithsonianmag.com/history/3000-year-old-uffington-horse-looms-over-english-countryside-180963968/',
            note: 'The Uffington White Horse, a 3,000-year-old chalk geoglyph in Oxfordshire, England.',
          },
        ],
      },
    ],
  },
]
