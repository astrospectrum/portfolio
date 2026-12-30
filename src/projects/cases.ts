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
  action: string;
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
    result: "Each upload gets an automated moderation check. In the demo, try submitting Still Water and In Bloom to see how a flag changes the gallery.",
    proof: "What does a flag mean?",
    cost: "The backend waits for a response from Sightengine on each upload. A flag signals a potential issue. The demo uses sample responses and keeps flagged photos out of its example grid.",
    repo: "https://github.com/astrospectrum/astro-project",
    name: ["Astro", "Spectrum"],
    category: "Photography platform",
    role: "Creator · Backend development",
    summary:
      "A home for the photographs I take and the stories behind each exposure.",
    action: "Try moderation",
    headline: "Opening my gallery to other photographers",
    problem: "I started AstroSpectrum to share where a photograph was taken and how it was made. When I opened submissions, I needed a way to check images from people I’d never met.",
    decision: "I built the submission backend and integrated Sightengine. It checks the image for potential content issues. PostgreSQL keeps the location and camera settings with the submission.",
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
    result: "The first person can join and wait. Add a guest in the room simulation to see the call connect without using your camera or microphone.",
    proof: "What can a late arrival read?",
    cost: "Each tab holds up to 100 received chat messages. This keeps the conversation off a central chat archive, so someone who joins halfway through starts with an empty chat.",
    repo: "https://github.com/astrospectrum/astro-meet",
    name: ["Astro", " Meet"],
    category: "Browser video calls",
    role: "Intern · Unicon Soft",
    summary:
      "Private calls and live broadcasts in the browser. Join a room with a code or start your own.",
    action: "Simulate a call",
    headline: "From a room link to a live call",
    problem: "During my internship at Unicon Soft, I worked on Astro Meet. A room link has to work for the first person through the door, even when there’s nobody to call yet.",
    decision: "NestJS checks access to the room. Once a second person arrives, the browsers exchange connection details through Socket.IO. WebRTC then carries audio and video between them.",
    stack: ["Angular", "NestJS", "Socket.IO", "WebRTC"],
    url: "https://astro-meet.vercel.app/",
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
    cover: "/previews/orbit-sky.webp",
  },
  {
    id: "lab",
    result: "At normal speed the simulation takes 120 steps per second, even when a phone draws only 30 frames. The path through the bend stays consistent.",
    proof: "What does a slower frame cost?",
    cost: "At 60 frames per second there are two physics updates per frame. At 30 there are four. The extra work preserves the curve, but leaves less of each frame for drawing.",
    repo: "https://github.com/astrospectrum/portfolio/tree/main/src/lab",
    name: ["The", " Lab"],
    category: "Interactive simulations",
    role: "Design · Creative development",
    summary: "Eight browser experiments in gravity, light, motion and sound.",
    action: "Preview the simulation",
    headline: "Keeping 15,500 particles in orbit",
    problem: "In Gravity Well the sharpest turns happen close to the center. If I move a particle just once per frame, a slow frame can send it straight past that bend.",
    decision: "I split elapsed time into steps of 1/120 second. Each step updates velocity before position. I carry any leftover time into the next frame and draw the particles only once.",
    stack: ["TypeScript", "WebGL 2", "Web Audio"],
    url: "/lab#gravity-well",
    visit: "Try Gravity Well",
    preview: "The Lab · Gravity Well",
    demo: "/lab#gravity-well",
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
    result: "A visitor can still read the synopsis and see my score during a service outage. Playing the trailer still needs a connection.",
    proof: "How fresh is the snapshot?",
    cost: "A correction can go live in the API straight away. The snapshot and the static title pages catch up the next time I build the site.",
    repo: "https://github.com/astrospectrum/portfolio/blob/main/src/posters.ts",
    name: ["The", " Shelf"],
    category: "Personal media library",
    role: "Design · Full-stack development",
    summary:
      "My films, series and games, with personal ratings and a picker for indecisive evenings.",
    action: "Preview the watchlist",
    headline: "Keeping a film’s details within reach",
    problem: "I revisit my ratings after a film has had time to settle. I wanted to edit a score in one place and still show the synopsis and release year if the details service went down.",
    decision: "I keep my titles and ratings in a single file. The browser requests the rest from the API. If the request fails or takes longer than four seconds, it loads a snapshot shipped with the site.",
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
