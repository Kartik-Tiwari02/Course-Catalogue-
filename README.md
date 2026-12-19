# Course Information Catalogue – Graphic Era

## Deploy

The site is static and can be hosted without a running Node server or database. The build generates `dist/`.

### Render

The included `render.yaml` defines a Render Static Site. Push the project to your Git repository, open the [Render Dashboard](https://dashboard.render.com/), and create a new Blueprint from that repository. Review and apply the Blueprint to publish.

For manual setup, create a Static Site and use these settings.

| Setting | Value |
|---|---|
| Root directory | Repository root |
| Build command | `npm ci && npm run build` |
| Publish directory | `dist` |

Render uses the root `.nvmrc` for the Node.js version. No start command or environment variables are required. Render assigns an `onrender.com` URL after deployment.

The build uses Node.js 22 or newer and requires no external packages or environment variables. Catalogue data is already generated. The enquiry form opens the visitor’s email application and does not store submissions.

### Updating the site

Run `npm run build` to validate the catalogue and generate a fresh `dist/` folder. Push changes to the connected Git repository. For curriculum edits, regenerate `frontend/data.js` with `python build_catalogue.py` first.

## Requirement coverage
| # | Requirement | Where |
|---|---|---|
| 1 | Home page introducing the catalogue | index.html |
| 2 | Page listing available courses | courses.html |
| 3 | Detail page per course | course.html?id=CSE101 |
| 4–5, 18 | Code, title, credits, semester | cards, detail "At a glance", all tables |
| 6–7 | Objectives, topics | course.html |
| 8 | Prerequisites (linked to the prerequisite course when it exists) | course.html |
| 9 | Table comparing selected courses (up to 3) | compare.html (tray on courses/detail) |
| 10 | Grouped by programme or semester (toggle) | programmes.html |
| 11 | Search + programme/semester/type filters + sort | courses.html |
| 12 | Course-record fields explained | guide.html |
| 13–14 | Enquiry form, required + email validation (inline errors) | enquiry.html |
| 15 | Navigation between catalogue, details, enquiry | header, breadcrumbs, footer |
| 16 | Total courses in each programme | programmes.html (totals table) |
| 17 | Compulsory vs elective page | core-electives.html |
| 19 | Return to catalogue home from every page | logo + "Home" + breadcrumb |
| 20 | Footer: academic department + catalogue year | every page |

## Curriculum data

The catalogue includes the ten existing programme groups and their published semester listings. The programme mapping uses BBA for Business & Management, B.Des Graphic and Visual Communication Design for Design, B.Com for Commerce, BA Psychology for Psychology, BHM for Hospitality Management, and B.Tech Electrical and Computer Engineering for the electrical group.

The records include compulsory subjects, listed elective options, laboratories and optional pathways. Counts include individual elective options and do not represent the number of courses a student must complete. Some open electives and minor streams are listed as slots because the programme page does not specify a single course.

GEU course pages and teaching schemes are linked in the existing course detail note. Schemes cover different cohorts. The civil engineering scheme supplies semesters VII and VIII because the course page repeats semester VII under VIII. The mechanical scheme applies to the 2024–28 batch. The CSE and ECE schemes are dated 2025–26, design 2025–26 and psychology 2024–25. Confirm the applicable cohort and elective availability with GEU.

Credits, codes and assessment weights are recorded when available in the matched scheme. A dash indicates unavailable credits. Catalogue IDs identify records without a published code. ECE prerequisites and unit headings are included where matched to the GEU syllabus. Other preparation suggestions, objectives, topics and outcomes are editorial summaries and require departmental confirmation.

## Maintaining the catalogue

Edit `curriculum/geu-sources.json` for course listings and `curriculum/study-guidance.txt` for suggested study content. ECE details and image mappings are in the same directory. Regenerate the static data and run the checks with

```powershell
python build_catalogue.py
node test_catalogue.cjs
```

The generated `frontend/data.js` is used directly by the existing pages. No page templates or styles need to be regenerated.
