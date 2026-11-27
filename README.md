# Customer announcement (design engineer takehome)

Oh no, the CEO has handed you a slop prototype. Can you make it better?

🏌️ Here's the prompt I used:

```
Ok Claude, I want you to create an app where I can upload an svg or png of a customer's logo and you will
create a looping 8 second video that I can paste on social media. I want two views: a dashboard view, where 
I can see past generations and make a new generation, and where items are shown with their thumbnails and
titles. From this screen, I want to open the editor view or create a new file that asks me for a name and
then opens the editor view. In the editor view, I want a sidebar and main content area. In this view, I want
to be able to upload an svg or png, scale the image within the content area, choose the size(s) of the
exports (e.g. 16x9, 1x1, 4x3, at various common social media sizes). The sidebar should also contain dials
and adjustments that I might want for the image, such as speed of any animations, size of the image, any
colors, shadows, or other design adjustments. Its important that these options are generous but not infinitely
powerful, i.e. they should keep the user on rails to deliver a high-quality output that stays brand, self-similar
enough but not too over-constrained to produce poor outputs or be too highly dependent on the input. The final
use of the app is someone on our marketing team. I want to be able to export mp4s at the decided upon output
sizes and formats. Try to stay conservative in your design choices. It's okay for this to be a vite app using
the router of your choice, plain css for styling, and for the data to be local (ie data + blobs in indexeddb).
Don't worry about auth at this point.
```

## Task

A big part of our marketing strategy is announcing and celebrating each new customer. We've found that posting logos is good but a little bit of motion goes a long way. The team wants to post ~8 seconds looping videos for each customer announcement that reveals or displays the customer's logo in some interesting way. The tldraw brand is minimal, crisply designed, with a touch of personality—but not too much! You can view our past announcements and tweets at https://x.com/tldraw.

Your task is to create the **visual design** for our announcement media assets, as expressed by **an application** that our marketing team can use to generate the assets.

The asset design should be visually interesting, according to your own tastes, with the potential to succeed on X / LinkedIn, while also being in line with the tldraw brand (insofar as you can grok it from published materials). It should fit the size, timing, and dimension constraints described in the prompt above.

The application should allow a non-designer to create a file, upload a customer logo, and make adjustments in order to account for any variation introduced by the customer's logo. Often logos will come in very different sizes, include text or not, arrive in a less-than-ideal format, or have other visual differences that make adjustment necessary. Your tool should provide a "jig" for the user to make any adjustments as necessary in order to always produce a great-looking asset (and never a poor one) that follows your design.

I care about:

- The quality of the asset design
- The usability of the application

I will ask about:

- How you arrived at your final design, i.e. your iteration and decision-making process

Good luck!

## About the app

You can start the app with:

```sh
npm install
npm run dev
```

- **Dashboard** (`/`): past videos with thumbnails; create, duplicate, delete.
- **Editor** (`/p/:id`): upload a logo, tune motion / background / finish / caption, pick export sizes, export MP4s.

Everything is stored locally in IndexedDB (`logo-loops` database). Export uses WebCodecs (H.264) + `mp4-muxer`,
so it needs a recent Chrome, Edge or Safari.

Rendering lives in `src/lib/render.ts`. All sizes are relative to the frame's short side and every animation
completes a whole number of cycles per loop, so each export is seamless and looks the same at every aspect ratio.

### Original prompt

