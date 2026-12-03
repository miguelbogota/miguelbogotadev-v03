# Project module

Owns the portfolio project domain, cached project-index access, and project presentation.

## Interface

- `Project` is the complete published project shape used throughout the application.
- `content` contains the overview Markdown published in `projects.json`.
- `initiatives` contains focused case studies and their complete Markdown content.
- `thumbnail` is the required 3:2 project-card image and `artwork` is the required 1200:630 details and social image.
- `getCachedProjects()` returns all published project records through the named Next.js cache profile.
- `getCachedProject(id)` returns one cached project and throws `RequestError` when it is not published.

```ts
import { ProjectInfo } from '@/modules/project';
import { getCachedProject } from '@/modules/project/server';
```

## Behavior

`projectService` fetches the complete `projects.json` document only on the server. `getCachedProjects()` owns the named 15-minute Next.js cache profile and is shared by the home, canonical project routes, sitemap, and metadata. The same project objects already contain overview and initiative Markdown, so opening project details starts no additional request and needs no loading skeleton. The upstream API URL remains a server implementation detail.

## Files

- `index.ts`: public drawer, project presentation, and project type exports.
- `server/index.ts`: server-only cached project and upstream-service exports.
- `components/drawer/*`: client drawer and browser-history navigation.
- `components/initiative-accordion/*`: accessible single-open disclosure list for initiative case studies.
- `components/project-info/*`: shared drawer and canonical-route project presentation.
- `components/project-markdown/*`: safe shared Markdown rendering and inline image defaults.
- `services/project.service.ts`: server project-index instance and shared cached lookup functions.
- `services/project.service.test.ts`: server request, cache-profile, and lookup tests.
- `types/project.type.ts`: complete published project contract.

The server service reuses the shared `API_URL`; browser code never imports that upstream location.

## Canonical route

`app/project/[projectId]` generates paths for the current project index. Cache Components reject the legacy `dynamicParams` route export and support runtime parameters implicitly, so projects published after deployment render on their first request and enter the runtime cache. The route, metadata, overview, and initiatives all use the same cached project record.

Raw HTML is not enabled in `react-markdown`; project and initiative content can use standard Markdown but cannot inject arbitrary HTML. Supporting case-study images are authored inline in Markdown, reserve space with shared dimensions, and render within a centered 760px reading measure. Switching directly between expanded initiatives scrolls the newly opened heading into reading position after the previous panel collapses.

The drawer makes ordinary page siblings inert while open. Higher transient overlays marked with `data-inert-exempt`, such as the analytics notice, remain operable and join the drawer's keyboard focus loop.

Project metadata is built by the `seo` module. It uses canonical project URLs and the required project artwork. The same artwork appears as the banner above project details; inline Markdown images are supporting evidence rather than social metadata.
