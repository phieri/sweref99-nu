# sweref99-nu

PWA for showing current position in SWEREF 99 TM. Works offline after first visit.

## Features
- Shows GNSS-derived coordinates in SWEREF 99 TM format
- Shows whether each displayed coordinate is higher, lower, or unchanged compared with its previous displayed value, without relying on motion or color
- Supports long-running averaging sessions for stationary measurements
- Keeps the device screen awake during averaging when the browser supports Wake Lock
- Offers optional, locally generated sound cues for positioning and averaging events
- Works offline with ServiceWorker caching
- Compensates for ITRF/ETRS89 continental drift

## Documentation
- [LLMs file](https://sweref99.nu/llms.txt) - Curated overview and documentation links for LLM and agent use
- [SWEREF 99 Definition Verification](SWEREF99-DEFINITION.md) - Complete verification of coordinate system definition with traceable references
- [Software Bill of Materials](SBOM-README.md) - Direct runtime, build, and test dependencies with license references
- [Test Suite Documentation](tests/README.md) - Overview of the current Jest-based unit test coverage

## Development and testing
- Install dependencies with `npm ci`
- Run the test suite with `npm test`
- Build the browser bundle with `make script.js`
- The browser bundle is compiled from `src/script.ts` into `_site/script.js` for local testing and deployment
- The deployed bundle targets ES2026 and native ES modules; it does not transpile or polyfill for older browsers
- For a working local site, serve `_site/` on localhost after adding `proj4.js` using the pinned download in `.github/workflows/ci.yml` and generating any missing icons with `make icons`; `make script.js` only compiles TypeScript. Geolocation and offline caching require localhost or HTTPS.
- iPhone startup images are generated from `src/icon.svg` by `make icons` (requires `librsvg2-bin` and ImageMagick). The 26 numbered splash PNGs cover distinct screen sizes, pixel ratios and orientations and are kept in the repository so they are available when CI restores its icon cache. After changing the SVG, regenerate and include these PNGs; when adding a screen size, update the Makefile, startup links, service-worker cache and splash asset test together.
- To check startup images on iOS, add the site to the Home Screen and cold-launch it in each orientation. If an existing installation retains an old launch screen, remove it and add it again after updating the site.
- Interface SVGs are separate files in `_site/` and are cached for offline use; controls use CSS masks to follow the current text color.
- The interface uses local CSS with native nesting, system colors and native browser controls to follow the device's appearance.
- The averaging button in the published UI starts a running mean over incoming SWEREF 99 samples, displays northing/easting with two decimals while active, and requests a screen wake lock when supported
- The project intentionally keeps the build/test stack minimal (TypeScript + Babel + Jest) and pins the small set of transitive overrides needed to keep the test runner secure and compatible with the supported Node runtime.

## References
- https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
- https://github.com/proj4js/proj4js
- https://epsg.io/3006 - SWEREF 99 TM official specification
- [Apple: Configuring Web Applications](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html) - Home Screen startup images
- [Apple: Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) - iPhone display pixel dimensions
- [iOS splash-screen media queries](https://kakao.mobile/tools/splash-screen-generator/) - portrait device dimensions and orientation-specific images
