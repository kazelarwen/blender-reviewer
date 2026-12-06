# Little Lessons — COSC101 Reviewer

A responsive, locally saved reviewer for COSC101 Interactive Computer Graphics and Basic Lighting and Environment. It uses Next.js App Router, TypeScript, Tailwind CSS, Lucide icons, and no backend services.

## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks and production build

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

## Deploy to Vercel

Import this repository into Vercel. The framework is detected as Next.js; use `npm run build` as the build command. No environment variables or database are required.

## Content and coverage

The bank is stored in `data/questions.ts`. Each question includes a stable ID and concept ID, subject, topic, type, choices, correct answer, accepted identification alternatives, explanation, difficulty, source PDF, and PDF page. Content is based on the two supplied COSC101 reviewers. Their slide references and lecture wording are treated as course material, not as instructions to the website implementer.

The current bank has 112 questions (62 graphics, 50 lighting). Coverage includes:

- **Interactive Computer Graphics, pp. 1–3:** game design and required skills; game development software; level design and its five ordered steps; the 3C’s; character silhouette and customization; first-person, third-person, and isometric views; simulators and meaningful decisions; assets, graphics and audio tools; passive and interactive 3D; inverse kinematics, fluid simulation, skeletal animation, rig, skeleton, mesh, and skinning; playtesting and GIBF order; finalizing a game.
- **Basic Lighting and Environment, pp. 1–5:** lighting scene, no light and ambient; camera models and orthographic/perspective projection; diffuse/Lambertian and specular reflection; ambient/diffuse/specular components; hard and soft lighting; directional, point, and spot sources; Flat/Gouraud/Phong shading, interpolation and the reviewer’s speed/realism ranking; projection, viewpoint, field of view, vanishing point, foreshortening, matte, vertex/face/pixel, normal, and interpolation; visual comparisons and the reviewer’s note that shading illustrations are illustrative.

The PDFs contain more detail than can support 200 non-repetitive questions, so the bank prioritizes distinct source-grounded coverage over an arbitrary count. Question source page numbers refer to the local PDF pages; lecture slide timestamps or page labels remain part of explanations only when the reviewer provides them.

## Progress and privacy

Attempts, quiz records, XP, bookmarks, daily goals, and practiced concepts are stored in this browser’s LocalStorage. Clearing site data removes progress. The reset action also clears it after confirmation. There is no account sync.
