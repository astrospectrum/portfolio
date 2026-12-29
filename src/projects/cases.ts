export type Step = [label: string, explanation: string];
export interface CaseStudy {
  id: string;
  name: [string, string];
  category: string;
  role: string;
  result: string;
  proof: string;
  cost: string;
  repo: string;
  summary: string;
  headline: string;
  problem: string;
  decision: string;
  stack: string[];
  url: string;
  visit: string;
  preview: string;
  demo?: string;
  flow: string;
  steps: Step[];
  alternate: Step[];
  toggle: [string, string];
  accent: string;
  cover: string;
}
export const studies: CaseStudy[] = [
  {
    id: "astrospectrum",
    result: "The demo shows how two submissions can take different paths. Still Water reaches the gallery. In Bloom triggers a simulated flag and stays out of the grid.",
    proof: "What happens to a flagged photo?",
    cost: "Calling Sightengine adds a network round trip to each upload. The flag is a signal for the backend. The demo uses sample responses so you can test both outcomes without uploading a photograph.",
    repo: "https://github.com/astrospectrum/astro-project",
    name: ["Astro", "Spectrum"],
    category: "Photography platform",
    role: "Creator · Backend development",
    summary:
      "A home for the photographs I take and the stories behind each exposure.",
    headline: "How do I moderate photo submissions?",
    problem:
      "I wanted photographers to share the story behind a shot, from the location to the camera settings. Opening the gallery to submissions also meant finding a way to check incoming images.",
    decision:
      "I integrated Sightengine into the submission backend to automate image moderation. I use PostgreSQL to track submissions and keep each photograph connected to its location and camera settings.",
    stack: ["Next.js", "TypeScript", "Kysely", "PostgreSQL", "Sightengine"],
    url: "https://astrospectrum.uz/photos",
    visit: "Visit AstroSpectrum",
    preview: "AstroSpectrum · Submission demo",
    flow: "Automated image moderation",
    steps: [
      [
        "Submit",
        "A photographer submits an image with details about the shot.",
      ],
      [
        "Backend",
        "The submission backend uses Sightengine to check the image.",
      ],
      [
        "Sightengine",
        "Sightengine analyzes the image for potential content issues.",
      ],
      ["Result", "In this example, the moderation check returns no flags."],
    ],
    alternate: [
      ["Sightengine", "This example simulates a potential content issue."],
      [
        "Flagged",
        "The backend receives a flag for the image. The flag is a moderation signal, not a publication decision.",
      ],
    ],
    toggle: ["Simulate a flag", "Clear flag"],
    accent: "#ff986a",
    cover: "/lens/still-water.webp",
  },
  {
    id: "astro-meet",
    result: "Two people can join from the same link. Someone who arrives later starts with an empty chat, even while the first two can still read their exchange.",
    proof: "What survives a call?",
    cost: "The chat keeps up to 100 received messages in each tab. Keeping that history in the browser avoids a server archive, but someone joining late can’t read the earlier exchange.",
    repo: "https://github.com/astrospectrum/astro-meet",
    name: ["Astro", " Meet"],
    category: "Browser video calls",
    role: "Intern · Unicon Soft",
    summary:
      "Small-group video calls that start with a room link and run in the browser.",
    headline: "How do two browsers meet?",
    problem:
      "I worked on Astro Meet during my internship at Unicon Soft. Joining a room looks like one action, but the app has to answer two questions. Who can enter? How do the participants reach each other?",
    decision:
      "The server checks room access and coordinates the connection over Socket.IO. After that exchange, WebRTC carries audio and video between the browsers. The preview simulates room controls locally. It never opens a real call.",
    stack: ["Angular", "NestJS", "Socket.IO", "WebRTC"],
    url: "https://astro-meet.vercel.app/app",
    visit: "Open Astro Meet",
    preview: "Astro Meet · Room simulation",
    flow: "Joining a call",
    steps: [
      [
        "Browser",
        "The participant opens a room link in the Angular app and requests access.",
      ],
      [
        "Access",
        "The NestJS server checks whether the participant can enter this room.",
      ],
      [
        "Signaling",
        "Socket.IO conveys the connection information that the two browsers need to negotiate a session.",
      ],
      [
        "Media",
        "WebRTC carries the participants’ media. The signaling messages and the media have separate jobs.",
      ],
    ],
    alternate: [
      [
        "Waiting",
        "The participant has access, but there is no second browser in the room to exchange connection details with.",
      ],
      [
        "No stream",
        "There is no remote media to play until another participant joins and a connection is established.",
      ],
    ],
    toggle: ["Remove peer", "Connect peer"],
    accent: "#c3f955",
    cover: "/previews/astro-meet.webp",
  },
  {
    id: "lab",
    result: "At normal speed, a particle makes the same tight turn whether the screen draws 30 frames a second or 60.",
    proof: "Two steps per frame at 60 fps",
    cost: "At 60 frames per second, each frame spans two physics steps. At 30, it spans four. That costs more computation on a slow frame, but keeps the orbit from changing with the display refresh rate.",
    repo: "https://github.com/astrospectrum/portfolio/tree/main/src/lab",
    name: ["The", " Lab"],
    category: "Interactive simulations",
    role: "Design · Creative development",
    summary: "Eight browser experiments in gravity, light, motion and sound.",
    headline: "What happens between frames?",
    problem:
      "In Gravity Well, a particle can swing past the center in a fraction of a second. If the physics takes one large step whenever the screen slows down, the particle can miss most of that turn.",
    decision:
      "I keep a running balance of elapsed time and advance the simulation in steps of 1/120 second. Each step updates velocity before position. The renderer draws the result once per frame, even when the simulation needs several steps to catch up.",
    stack: ["TypeScript", "WebGL 2", "Web Audio"],
    url: "/lab#gravity-well",
    visit: "Try Gravity Well",
    preview: "The Lab · Event Horizon",
    demo: "/lab#event-horizon",
    flow: "Gravity Well · Fixed time steps",
    steps: [
      [
        "Input",
        "The pointer position, attraction strength and friction controls feed the simulation.",
      ],
      [
        "Clock",
        "Elapsed time accumulates between draws. Each physics update consumes 1/120 second.",
      ],
      [
        "2 steps",
        "At a steady 60 frames per second, each frame adds enough time for two physics updates.",
      ],
      [
        "60 FPS",
        "The renderer draws the updated positions. Any unused fraction of a step carries into the next frame.",
      ],
    ],
    alternate: [
      [
        "4 steps",
        "At a steady 30 frames per second, four updates fit between draws. Each one still advances just 1/120 second.",
      ],
      [
        "30 FPS",
        "The screen refreshes less often, while the simulated second still contains 120 physics steps.",
      ],
    ],
    toggle: ["Model 30 FPS", "Model 60 FPS"],
    accent: "#ff7540",
    cover: "/lab/0.webp",
  },
  {
    id: "shelf",
    result: "Opening a title still works when the details service fails. After four seconds without a response, the viewer switches to a local copy.",
    proof: "What if I change a synopsis?",
    cost: "A title page and the fallback both use the catalog at build time. I can update the live service right away, but a correction only reaches those copies on the next build.",
    repo: "https://github.com/astrospectrum/portfolio/blob/main/src/posters.ts",
    name: ["The", " Shelf"],
    category: "Personal media library",
    role: "Design · Full-stack development",
    summary:
      "My films, series and games, with personal ratings and a picker for indecisive evenings.",
    headline: "What if the details service fails?",
    problem:
      "My rating for a film is personal. Its synopsis, release year and trailer come from a separate set of records. I wanted a visitor to be able to explore both even if the details request failed.",
    decision:
      "I keep the collection and my scores in one editable file. The browser requests the extra details through the API and can load a bundled copy if that request fails. Visitors’ reviews and lists stay in their own browser.",
    stack: ["TypeScript", "Vite", "Node.js", "Local storage"],
    url: "/shelf",
    visit: "Browse The Shelf",
    preview: "The Shelf · Watchlist",
    demo: "/shelf#watchlist",
    flow: "Loading a title",
    steps: [
      [
        "Collection",
        "The collection supplies the title and my personal score.",
      ],
      [
        "Request",
        "The browser requests the metadata for the collection from /api/shelf.",
      ],
      [
        "API data",
        "A successful response supplies descriptions, genres and trailer references.",
      ],
      [
        "Details",
        "The title view pairs this metadata with my published rating. Visitor reviews remain local.",
      ],
    ],
    alternate: [
      [
        "Local copy",
        "When the request fails, the browser imports the bundled details JSON instead.",
      ],
      [
        "Details",
        "The same title view uses the saved metadata. Playing a remote trailer still needs a connection.",
      ],
    ],
    toggle: ["Simulate API failure", "Restore API"],
    accent: "#f69e9c",
    cover: "/posters/inception.webp",
  },
];
