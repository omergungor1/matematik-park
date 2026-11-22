# MATEMATİKPARK.COM — WEBSITE TRANSFORMATION & SEO IMPLEMENTATION

## 1. PROJECT OVERVIEW

You are a senior full-stack developer, technical SEO specialist, UI/UX designer, and educational product engineer working on **MatematikPark.com**.

We already have an English-language website and working multiplication mini-games.

Your task is to inspect the existing repository and transform the current website into a production-ready, Turkish-language educational platform optimized for Google organic search.

**Brand:** MatematikPark

**Primary domain:** https://matematikpark.com

**Primary market:** Türkiye

**Website language:** Turkish (`tr-TR`)

**Primary product:** Free multiplication table games and educational resources.

**Target audiences:**
- Primary school students learning multiplication tables.
- Parents helping their children learn multiplication.
- Teachers looking for free classroom activities and printable worksheets.

**Business model:**
- Website multiplication games are completely free.
- Worksheets and printable PDFs are free.
- The iOS and Android applications are paid products using a hard paywall.
- Website traffic should generate mobile application downloads and ultimately paid conversions.

The website must serve as both a high-quality educational resource and an organic customer acquisition channel.

### IMPORTANT PROJECT CONSTRAINTS

1. Do not rebuild existing working games unnecessarily.
2. Inspect the existing codebase before modifying the architecture.
3. Preserve existing game mechanics, animations, sounds, scoring, assets, and interactions.
4. Translate all English user-facing content into natural, age-appropriate Turkish.
5. Use a friendly, professional, colorful educational visual identity.
6. Make the website fully responsive.
7. Prioritize performance, accessibility, and Google indexability.
8. Do not introduce unnecessary backend infrastructure or dependencies.
9. Preserve the current deployment workflow.
10. Deliver working implementations, not visual mockups or nonfunctional buttons.

Do not copy third-party copyrighted game assets or source code. Work only with assets and code already licensed for this project or create original alternatives.

---

# 2. PRIMARY SEO STRATEGY

The website must focus specifically on **çarpım tablosu** and **çarpım tablosu oyunları**.

We may introduce addition, subtraction, and division games in the future. However, do not implement or create indexed pages for those subjects now.

Our initial keyword research was conducted using Semrush Türkiye data.

The following numbers are research estimates for prioritization only. Do not display these search volumes or difficulty scores publicly.

| Keyword | Estimated monthly searches | KD |
|---|---:|---:|
| çarpım tablosu | 368,000 | 28 |
| çarpma oyunu | 40,500 | 26 |
| çarpım tablosu oyunu | 33,100 | 25 |
| matematik oyunları | 18,100 | 27 |
| 7'ler çarpım tablosu | 8,100 | 27 |
| çarpım tablosu pdf | 8,100 | 10 |
| çarpım tablosu ezberleme | 6,600 | 18 |
| 6'lar çarpım tablosu | 4,400 | 35 |
| 4'ler çarpım tablosu | 3,600 | 6 |
| çarpım tablosu matematik oyunu | 3,600 | 22 |
| 3'ler çarpım tablosu | 2,900 | 21 |
| 8 çarpım tablosu | 2,900 | 26 |

Important:

- These keyword estimates may include overlapping variations.
- Do not add keyword volumes together to claim a total addressable search volume.
- Avoid keyword stuffing.
- Avoid creating multiple nearly identical pages targeting variations of the same search intent.
- Prioritize useful, original content and playable educational experiences.
- A page's primary keyword must match the user's actual search intent.

The primary SEO objective is to build strong topic coverage around multiplication tables through interactive games, learning pages, and downloadable teacher resources.

---

# 3. WEBSITE INFORMATION ARCHITECTURE

Implement the following URL structure.

Use lowercase ASCII slugs, hyphens, and a consistent trailing-slash policy.

```text
https://matematikpark.com/
│
├── carpim-tablosu/
│   ├── 1-ler/
│   ├── 2-ler/
│   ├── 3-ler/
│   ├── 4-ler/
│   ├── 5-ler/
│   ├── 6-lar/
│   ├── 7-ler/
│   ├── 8-ler/
│   ├── 9-lar/
│   └── 10-lar/
│
├── carpim-tablosu-oyunlari/
│
├── carpim-tablosu-testi/
│
├── carpim-tablosu-ezberleme/
│
├── carpim-tablosu-pdf/
│
├── ogretmenler/
│   └── calisma-kagidi-olusturucu/
│
├── uygulama/
│
├── hakkimizda/
├── iletisim/
├── gizlilik-politikasi/
└── kullanim-kosullari/
```

Implement the homepage, core SEO pages, and number-specific pages first.

Individual game pages and additional printable-resource landing pages are future enhancements. Do not create thin placeholder pages for them.

If the existing application has different routes, establish suitable permanent redirects rather than breaking existing links.

---

# 4. HOMEPAGE

**URL:** `/`

**SEO Title:**
MatematikPark | Ücretsiz Matematik ve Çarpım Tablosu Oyunları

**Meta Description:**
MatematikPark'ta çarpım tablosunu eğlenceli oyunlarla öğren! Ücretsiz çarpım tablosu oyunları, interaktif alıştırmalar ve yazdırılabilir PDF etkinlikleri.

**H1:**
Çarpım Tablosunu Oyun Oynayarak Öğren!

## Homepage layout

### Section A — Hero

Create an engaging, child-friendly hero section.

Main heading:

"Çarpım Tablosunu Oyun Oynayarak Öğren!"

Supporting text:

"Eğlenceli matematik oyunları, interaktif çarpım tabloları ve ücretsiz çalışma kâğıtları MatematikPark'ta!"

Primary CTA:

**Ücretsiz Oyna**

Links to `/carpim-tablosu-oyunlari/`.

Secondary CTA:

**Çarpım Tablosunu Öğren**

Links to `/carpim-tablosu/`.

Third CTA:

**Ücretsiz PDF İndir**

Links to `/carpim-tablosu-pdf/`.

Use original child-friendly illustrations or existing project assets.

### Section B — Multiplication Games

Display attractive cards showing the existing games.

Examples:

- Boks Oyunu
- Balık Tutma
- Oyuncak Yakalama
- Diğer mevcut mini oyunlar

The game cards must use the actual available games in the repository.

Do not invent nonexistent games.

Provide an obvious "Hemen Oyna" action.

### Section C — Multiplication Tables

Display a responsive number selector:

1, 2, 3, 4, 5, 6, 7, 8, 9, 10.

Each number links to its corresponding multiplication-table page.

### Section D — Teacher Resources

Heading:

"Öğretmenler İçin Ücretsiz Çarpım Tablosu Etkinlikleri"

Display preview cards for:

- Multiplication posters.
- Printable worksheets.
- Blank multiplication tables.
- Multiplication flashcards.

CTA:

"Ücretsiz Materyalleri İncele"

### Section E — Mobile Application Promotion

Create a visually attractive but nonintrusive promotional section.

Heading:

"MatematikPark Telefonunda da Seninle!"

Explain the mobile app's actual benefits.

Provide App Store and Google Play buttons only when valid application links are configured.

The website remains completely usable without installing or purchasing the app.

### Section F — Learning Benefits

Explain briefly:

- Learning through play.
- Interactive multiplication practice.
- Free educational content.
- Printable classroom resources.

### Section G — FAQ

Write useful, accurate Turkish answers to real user questions.

Examples:

- Çarpım tablosu nasıl kolay öğrenilir?
- Çarpım tablosu oyunları ücretsiz mi?
- Çarpım tablosu kaçıncı sınıfta öğrenilir?
- Çarpım tablosunu öğrenmek için hangi oyunlar oynanabilir?

Avoid generic repetitive SEO text.

---

# 5. MULTIPLICATION GAMES LANDING PAGE

**URL:** `/carpim-tablosu-oyunlari/`

This is one of our highest-priority organic traffic landing pages.

**Primary keyword:**
çarpım tablosu oyunu

**Secondary keywords:**
- çarpım tablosu oyunları
- çarpma oyunu
- ücretsiz çarpma oyunu
- online çarpım tablosu oyunu
- çarpım tablosu matematik oyunu

**SEO Title:**
Çarpım Tablosu Oyunları – Ücretsiz Çarpma Oyunu Oyna

**Meta Description:**
Ücretsiz çarpım tablosu oyunlarıyla matematik öğren! Eğlenceli çarpma oyunlarını online oyna, çarpım tablosunu tekrar et ve bilgilerini geliştir.

**H1:**
Ücretsiz Çarpım Tablosu Oyunları

## Requirements

The main game experience must be placed prominently near the top.

Do not force users to scroll through long SEO content before playing.

### Game interface

Users should be able to:

1. Start playing immediately.
2. Select multiplication tables where the existing engine supports this.
3. Play different available mini-games.
4. See correct and incorrect answers.
5. View scores and progress.
6. Restart a game.
7. Enable or disable music and sound effects where supported.

Reuse the existing game engine.

If the current application runs inside an iframe, retain that architecture if it remains the safest and simplest integration.

If using an iframe:

- Use an appropriate accessible title.
- Ensure responsive sizing and correct aspect ratio.
- Avoid nested scrolling.
- Handle mobile touch interactions properly.
- Avoid unnecessary remounts.
- Support audio playback after user interaction as required by browsers.

### SEO content below the game

Include useful and concise sections:

**H2: Çarpım Tablosu Oyunu Nasıl Oynanır?**

Explain controls and gameplay accurately.

**H2: Çarpım Tablosu Oyunlarıyla Neler Öğrenebilirsin?**

Describe educational benefits without unsupported promises.

**H2: Hangi Çarpım Tablosuyla Başlamak İstersin?**

Link to individual table pages.

**H2: Çarpım Tablosunu Kolay Öğrenme İpuçları**

Provide concise guidance.

**H2: Ücretsiz Çarpım Tablosu Çalışma Kâğıtları**

Link to the PDF library.

**H2: Sık Sorulan Sorular**

Answer relevant questions.

### Conversion CTA

After meaningful game interactions, present a small, nonblocking mobile-app promotional panel.

Do not interrupt a child in the middle of gameplay with sales prompts.

Never put web gameplay behind the mobile paywall.

---

# 6. MULTIPLICATION TABLE LEARNING HUB

**URL:** `/carpim-tablosu/`

**Primary keyword:**
çarpım tablosu

**Secondary keywords:**
- çarpım tablosu 1 den 10 a
- çarpım tablosu öğrenme
- çarpım tablosu ezberleme
- çarpım tablosu alıştırmaları
- kolay çarpım tablosu

**SEO Title:**
Çarpım Tablosu (1'den 10'a) – Öğren, Ezberle ve Oyna

**Meta Description:**
1'den 10'a çarpım tablosunu kolayca öğren! İnteraktif tablolar, ücretsiz oyunlar, alıştırmalar ve indirilebilir çarpım tablosu PDF'leri.

**H1:**
Çarpım Tablosu: 1'den 10'a Öğren ve Oyna

## Requirements

### Interactive multiplication grid

Develop an interactive 1–10 multiplication table.

- Display rows and columns clearly.
- Highlight the selected cell.
- Show the operation and result.
- Support keyboard and touch interaction.
- Use accessible colors and readable typography.
- Ensure the grid works well on mobile devices.

### Number-based navigation

Add prominently displayed links to every individual table.

### Learning explanation

Provide original, age-appropriate Turkish explanations about multiplication.

Explain repeated addition and multiplication patterns using simple examples.

### Practice module

Allow students to answer multiplication questions.

Use the existing game/question-generation utilities where suitable.

### Related resources

Link to:

- Multiplication games.
- Multiplication test.
- Memorization strategies.
- Printable PDFs.

---

# 7. INDIVIDUAL MULTIPLICATION TABLE PAGES

Create separate pages for numbers 1 through 10.

Examples:

`/carpim-tablosu/4-ler/`

`/carpim-tablosu/7-ler/`

`/carpim-tablosu/8-ler/`

Each page must have unique metadata, content, and a useful number-specific learning experience.

Use data-driven routing to avoid maintaining ten almost-identical implementations.

For example, use a centralized configuration or dataset containing:

- Number.
- Turkish display name.
- Slug.
- Multiplication results.
- Number-specific examples.
- Learning tips.
- Exercises.
- Related materials.

The pages can share layout components but must be genuinely useful individually.

## Example: 7'ler multiplication page

**URL:** `/carpim-tablosu/7-ler/`

**SEO Title:**
7'ler Çarpım Tablosu – Kolay Öğren, Test Et ve Oyna

**H1:**
7'ler Çarpım Tablosu

### Content

1. Display the complete 7 multiplication table.
2. Offer a visual learning aid.
3. Show tips for learning the 7 times table.
4. Include interactive 7-times-table questions.
5. Provide an option to play using the number 7 if supported by the game engine.
6. Link to a corresponding printable worksheet.
7. Link to related multiplication tables.

Apply the same system to the remaining numbers.

Prioritize especially the 4, 6, 7, and 8 multiplication-table pages based on previous keyword research.

Do not produce repetitive keyword-stuffed paragraphs.

---

# 8. MULTIPLICATION TEST PAGE

**URL:** `/carpim-tablosu-testi/`

**Primary keyword:** çarpım tablosu testi

**SEO Title:**
Çarpım Tablosu Testi – Ücretsiz Online Çarpma Testi

**H1:**
Çarpım Tablosu Testi

## Functional requirements

Allow students to:

- Select multiplication tables.
- Choose the number of questions.
- Start the test.
- Enter or choose answers.
- Receive appropriate feedback.
- View results at the end.
- Restart the test.

Recommended question counts:

10, 20, 50.

Provide correct answers in the results interface.

Use a fair question generator that avoids excessive repetition where possible.

Store optional local progress without requiring account creation.

Implement this as a working interactive feature, not a static mockup.

---

# 9. MULTIPLICATION MEMORIZATION PAGE

**URL:** `/carpim-tablosu-ezberleme/`

**Primary keyword:** çarpım tablosu ezberleme

**SEO Title:**
Çarpım Tablosu Ezberleme – Kolay Öğrenme Yöntemleri

**H1:**
Çarpım Tablosu Ezberleme Yöntemleri

## Content and features

Include:

- Number patterns.
- Repeated addition examples.
- Learning tips for difficult multiplications.
- Interactive memory cards.
- Short practice sessions.
- Links to specific multiplication tables.
- Links to playable games.

Use accurate mathematical explanations.

Avoid unsupported educational or cognitive-development claims.

---

# 10. PRINTABLE PDF LIBRARY

**URL:** `/carpim-tablosu-pdf/`

**Primary keyword:** çarpım tablosu pdf

**Secondary keywords:**
- çarpım tablosu yazdır
- çarpım tablosu çalışma kağıdı
- çarpım tablosu etkinlikleri
- boş çarpım tablosu
- renkli çarpım tablosu
- çarpım tablosu kartları

**SEO Title:**
Çarpım Tablosu PDF – Ücretsiz İndir ve Yazdır

**H1:**
Ücretsiz Çarpım Tablosu PDF ve Çalışma Kâğıtları

## Requirements

Build a visual resource library with actual downloadable PDF files.

Provide printable materials such as:

1. Colorful multiplication table poster.
2. Black-and-white multiplication table.
3. Blank multiplication grid.
4. Tables from 1 to 10.
5. Number-specific worksheets.
6. Mixed multiplication exercises.
7. Multiplication flashcards.
8. Practice tests with separate answer keys.

### PDF design

Every PDF must:

- Be printable in A4 size.
- Use readable typography.
- Have clean margins.
- Avoid unnecessary large ink-heavy backgrounds.
- Use correct Turkish characters.
- Have a descriptive filename.
- Display the MatematikPark brand discreetly.
- Include a small link or QR code to a relevant free activity when feasible.

Example footer:

"MatematikPark.com – Çarpım Tablosunu Oyun Oynayarak Öğren!"

Where a resource is not yet available, do not show a fake download button.

Generate useful initial PDFs programmatically where possible.

Use clean, consistent templates.

### Download experience

No login.

No email registration.

No payment.

Users must be able to download materials directly.

Make downloads easy on desktop and mobile devices.

---

# 11. TEACHER RESOURCE CENTER

**URL:** `/ogretmenler/`

**H1:**
Öğretmenler İçin Ücretsiz Çarpım Tablosu Materyalleri

Create a resource hub specifically for teachers.

Provide:

- Printable worksheets.
- Classroom posters.
- Interactive games suitable for smartboards.
- Activities organized by multiplication table.
- Links to the worksheet generator.

The page must emphasize that materials are free to use for educational purposes, subject to the website's actual licensing terms.

### Worksheet generator

**URL:** `/ogretmenler/calisma-kagidi-olusturucu/`

Create a functional printable multiplication worksheet generator.

Teachers should be able to choose:

- Multiplication tables: 1–10.
- Number of questions: 10, 20, 50, 100.
- Difficulty / exercise format.
- Random question order.
- Colorful or black-and-white layout.
- Include a separate answer key.

Provide:

**PDF Oluştur ve İndir**

The generated worksheets should contain a student name field, class field, and date field.

Use appropriate validation.

Generate mathematically correct answers.

Prefer client-side PDF generation if practical, keeping the feature inexpensive to operate.

No account or backend should be necessary for normal PDF generation.

If the existing repository architecture requires a different solution, explain and implement the simplest maintainable option.

---

# 12. MOBILE APPLICATION CONVERSION PAGE

**URL:** `/uygulama/`

**SEO Title:**
MatematikPark Mobil Uygulaması – Çarpım Tablosu Oyunları

**H1:**
MatematikPark Mobil Uygulaması

The purpose of this page is converting interested website visitors into app-store visits.

## Requirements

Include:

- App screenshots using actual available assets.
- App description.
- Supported platforms.
- Verified features and benefits.
- Clear pricing explanation.
- App Store and Google Play download links when configured.

The website is free to use.

The mobile application requires payment to access its paid experience.

Do not suggest that the mobile application is entirely free if users encounter a hard paywall.

Make the distinction clear to parents.

### Application CTAs

Add appropriate mobile application links to:

- Homepage.
- Multiplication games page.
- Learning pages.
- PDF resource area where relevant.
- Footer.

Avoid overwhelming users with repeated promotional panels.

Store mobile store links centrally in a configuration file or environment variables.

If links are not available, hide the corresponding button instead of linking to `#`.

### Child safety

Purchase-related interactions must respect children's privacy and relevant Apple/Google family policies.

Do not use manipulative purchase prompts aimed at children.

Use parent-directed language and appropriate parental gates where necessary.

---

# 13. GLOBAL DESIGN SYSTEM

Create a consistent MatematikPark visual identity.

Style characteristics:

- Colorful but not visually overwhelming.
- Friendly for primary school students.
- Trustworthy and professional for teachers and parents.
- Rounded cards and buttons.
- Clear navigation.
- Large touch targets.
- Readable fonts supporting Turkish characters.
- Comfortable spacing.
- Responsive layouts.

Keep the existing successful game artwork and visual language where possible.

Do not replace functional game illustrations purely for cosmetic reasons.

### Header navigation

**Logo:** MatematikPark

Navigation:

- Ana Sayfa
- Çarpım Tablosu
- Oyunlar
- Ücretsiz PDF
- Öğretmenler
- Uygulamayı İndir

On small screens, use a functional accessible mobile menu.

### Footer

Include:

- Çarpım Tablosu
- Çarpım Tablosu Oyunları
- Çarpım Tablosu Testi
- Çarpım Tablosu PDF
- Öğretmenler
- Uygulama
- Hakkımızda
- İletişim
- Gizlilik Politikası
- Kullanım Koşulları

Add an appropriate copyright notice.

Create helpful breadcrumbs for nested pages.

---

# 14. TECHNICAL SEO REQUIREMENTS

The website must be properly indexable by Google.

Inspect the existing framework before implementation.

If the existing project uses Next.js, prefer its native metadata, static rendering, and sitemap capabilities.

Do not migrate the entire project to Next.js merely because it is mentioned here. Preserve the existing stack unless migration is necessary and justified.

## Requirements

### Page rendering

Deliver meaningful SEO content in the initial HTML wherever possible.

Do not rely entirely on client-side rendering for essential page headings and educational content.

Interactive games may run client-side.

### Metadata

Each important page must have:

- Unique title.
- Unique meta description.
- One clear H1.
- Appropriate H2/H3 headings.
- Canonical URL.
- Open Graph metadata.
- Appropriate robots directives.

### Sitemap

Generate:

`https://matematikpark.com/sitemap.xml`

Include only canonical, indexable, published pages.

### Robots

Create or validate:

`https://matematikpark.com/robots.txt`

Allow appropriate public content crawling.

Exclude private, internal, or nonindexable routes where necessary.

### Structured data

Use valid Schema.org JSON-LD where relevant.

Potential types:

- WebSite.
- Organization.
- BreadcrumbList.
- SoftwareApplication for the real mobile app, when data is available.

Only include schema properties supported by actual page content.

Do not fabricate ratings, reviews, downloads, prices, or app details.

Do not assume FAQ structured data will generate rich results.

### Internal linking

Create a strong internal linking system.

Examples:

Homepage → Multiplication Games

Homepage → Multiplication Table

Multiplication Table → Individual Tables

Individual Tables → Practice Games

Individual Tables → Relevant Worksheets

PDF Library → Teacher Resources

Games → Mobile Application

Use descriptive Turkish anchor text.

### Images

- Descriptive alt attributes.
- Optimized formats.
- Responsive image sizing.
- Explicit dimensions to prevent layout shifts.
- Lazy-loading for below-the-fold assets.
- Avoid lazy-loading essential hero visuals.

### Performance

Target strong Core Web Vitals:

- LCP ≤ 2.5 seconds.
- INP ≤ 200 milliseconds.
- CLS ≤ 0.1.

Treat these as performance targets, not guaranteed results.

Avoid loading the entire game engine on every informational page unnecessarily.

Avoid blocking page rendering with large game assets.

### Indexing and duplication

Prevent:

- Duplicate titles.
- Multiple canonical URLs for the same content.
- Unnecessary indexed query-parameter variations.
- Empty or thin pages.
- English pages accidentally competing with equivalent Turkish pages.
- Automatically generated low-value keyword pages.

Implement sensible redirects for replaced English URLs.

Never redirect unrelated legacy pages blindly.

---

# 15. ANALYTICS AND CONVERSION TRACKING

Implement GA4 tracking through a configurable measurement ID.

Support Google Search Console ownership verification where appropriate.

Track meaningful events:

- `game_start`
- `game_complete`
- `game_restart`
- `pdf_download`
- `worksheet_generated`
- `app_store_click`
- `google_play_click`
- `qr_visit`

Events should include useful, nonpersonal parameters where appropriate.

Examples:

- Game type.
- Multiplication table.
- Worksheet type.
- Source page.
- Store platform.

Do not collect children's names, school details, or other unnecessary personal data in analytics.

Do not send student worksheet fields or answers to advertising systems.

Respect relevant privacy and consent requirements.

Do not invent conversion results or claims of completed app installs.

An app-store outbound click is not the same as a confirmed installation or purchase.

---

# 16. TURKISH LOCALIZATION

The existing application is currently in English.

Translate all relevant content into natural Turkish.

This includes:

- Navigation.
- Buttons.
- Game instructions.
- Score labels.
- Success and failure messages.
- Error messages.
- Restart and pause controls.
- Accessibility labels.
- SEO metadata.
- Educational content.
- Download labels.

Examples:

Play → Oyna

Play Now → Hemen Oyna

Start Game → Oyunu Başlat

Game Over → Oyun Bitti

Correct → Doğru

Wrong → Yanlış

Try Again → Tekrar Dene

Score → Puan

Best Score → En Yüksek Puan

Next Round → Sonraki Tur

Pause → Duraklat

Resume → Devam Et

Use consistent terminology throughout the website.

Preserve internal technical identifiers and existing game state keys unless changing them is genuinely required.

Support Turkish characters correctly in rendered text, fonts, PDFs, and metadata.

Do not translate variable names or internal route identifiers unnecessarily.

---

# 17. ACCESSIBILITY AND EDUCATIONAL UX

The website is designed for young learners, teachers, and parents.

Implement:

- Keyboard-operable controls.
- Visible focus states.
- Clear button labels.
- Sufficient color contrast.
- Large mobile touch targets.
- Clear answer feedback.
- Reduced-motion support where practical.
- Accessible form labels.
- Appropriate ARIA attributes.
- Responsive game controls.

Do not communicate correct or incorrect answers by color alone.

Avoid flashing animations or distracting overlays.

Include sound toggle controls for games where supported.

Keep the interface easy for children to understand without lengthy instructions.

---

# 18. IMPLEMENTATION PRIORITIES

Use the following phases.

## PHASE 1 — REQUIRED FOR INITIAL LAUNCH

Complete these first:

1. Audit existing repository and game functionality.
2. Establish MatematikPark branding and Turkish localization.
3. Build responsive global header and footer.
4. Update the homepage.
5. Implement `/carpim-tablosu-oyunlari/`.
6. Integrate the existing playable games.
7. Implement `/carpim-tablosu/`.
8. Implement 1–10 individual multiplication table pages.
9. Implement `/carpim-tablosu-pdf/` with real starter materials.
10. Implement `/uygulama/`.
11. Implement essential legal and contact pages.
12. Configure SEO metadata, sitemap, robots, canonical URLs, and internal links.
13. Verify production build and deployment compatibility.

Do not sacrifice these requirements to implement lower-priority enhancements.

## PHASE 2 — INTERACTIVE LEARNING

After Phase 1:

1. Implement multiplication tests.
2. Implement memorization activities.
3. Improve the number-specific practice modes.
4. Expand educational worksheets.
5. Add meaningful analytics events.

## PHASE 3 — TEACHER GROWTH TOOLS

After Phase 2:

1. Build teacher resources hub.
2. Implement dynamic worksheet generator.
3. Add separate answer-key generation.
4. Add QR-linked worksheet activities.
5. Improve teacher-oriented sharing and printing.

If all three phases are feasible within the existing project, implement them sequentially.

Otherwise, complete Phase 1 thoroughly and document the remaining phases.

Do not leave partially implemented features presented as working.

---

# 19. CODE QUALITY AND PROJECT SAFETY

Before modifying files:

1. Inspect the project structure.
2. Identify the framework and build system.
3. Identify existing page routes.
4. Identify game modules and asset loading.
5. Identify deployment configuration.
6. Check existing tests and scripts.

Then implement the required changes.

Follow existing naming conventions and architecture.

Prefer reusable components.

Centralize:

- Route definitions where appropriate.
- SEO metadata configuration.
- Educational multiplication data.
- App store URLs.
- Brand information.
- Analytics configuration.

Avoid introducing unnecessary dependencies.

Do not delete existing working content or assets without a clear reason.

Do not overwrite production secrets or environment files.

Do not implement fake downloads, placeholder integrations, or misleading UI.

If some information is unavailable, such as app-store URLs, configure safe defaults and clearly document the missing input.

---

# 20. FINAL VALIDATION

Before declaring the work complete, verify:

### Functionality

- Homepage loads.
- Navigation works.
- Multiplication games launch correctly.
- Game audio works after browser-supported user interaction.
- Mobile touch controls function.
- All multiplication tables are mathematically correct.
- Interactive exercises work.
- PDF downloads open valid files.
- No visible CTA points to a nonexistent destination.

### SEO

- All intended pages return successful HTTP responses.
- Important content is present in initial HTML.
- Metadata is unique and meaningful.
- Canonical URLs are correct.
- Sitemap is accessible.
- Robots configuration is valid.
- Internal links work.
- No unintended duplicate indexable pages exist.
- Turkish characters display properly.

### Performance

- No serious layout shifts.
- No major browser console errors.
- No broken game assets.
- No unnecessary large JavaScript bundles on informational pages.
- Game loading does not block the main page content.

### Production readiness

Run the existing project's relevant:

- Type checks.
- Lint checks.
- Automated tests.
- Production build.

Fix build-breaking issues.

Do not claim a test passed unless it was actually run.

Do not deploy automatically unless explicitly instructed and deployment access is available.

---

# 21. EXPECTED FINAL OUTPUT

After implementation, provide:

1. Summary of what was changed.
2. New and updated routes.
3. SEO titles and descriptions for the important pages.
4. Reused game modules and integration approach.
5. Available PDF downloads and learning features.
6. Analytics events implemented.
7. Tests and build checks executed, including outcomes.
8. Any known limitations.
9. Environment variables or configuration still required.
10. Clear server deployment instructions for the existing infrastructure.

**FINAL OBJECTIVE**

Transform the current English multiplication-game website into **MatematikPark.com**, a fast, highly usable, Turkish educational platform.

The website should attract relevant Google organic visitors with excellent multiplication-table resources, engage them through free playable games, encourage teachers to distribute printable learning materials, and naturally direct interested parents toward the paid mobile application.

Prioritize working educational functionality, SEO quality, excellent mobile experience, and clean maintainable code over unnecessary complexity.

Start by auditing the existing codebase, then implement Phase 1. Continue with subsequent phases only after the core experience is functional and validated.