# MMM-CalDAV-Tasks Change Log

All notable changes to this project will be documented in this file.
This project adheres to [Semantic Versioning](http://semver.org/).

## [2.8.2](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.8.1...v2.8.2) (2026-12-31)


### 🔧 Maintenance

* **deps:** bump googleapis/release-please-action from 5.0.2 to 5.0.4 in the actions group ([#129](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/129)) ([daeca6d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/daeca6d0cd19e5a9b2c45795ec4cc95f68f6998f))
* **deps:** bump node-ical from 0.27.7 to 0.28.0 in the npm-production group ([#130](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/130)) ([0d0a375](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/0d0a375721d8983a8813b42bc9e2c81aff6d9110))

## [2.8.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.8.0...v2.8.1) (2026-12-27)


### 🐛 Fixes

* **render:** show dates in the MagicMirror language ([#127](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/127)) ([8943e7d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/8943e7d1561bb5c5e318747916fc4299b503d6d7))
* show the main branch hint in amber instead of error red ([#125](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/125)) ([d6d0dc7](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/d6d0dc7bf90e62ff01adbfcde653fc84312ac5cc))

## [2.8.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.7.0...v2.8.0) (2026-12-27)


### 🔌 Features

* hint on the mirror when the installation still follows master ([#122](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/122)) ([a0eac13](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/a0eac1392214274ebaa5f303f95a9999a9c1bb6c))

## [2.7.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.6.0...v2.7.0) (2026-12-26)


### 🔌 Features

* **tasks:** support additional dates (RDATE) of recurring tasks ([#116](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/116)) ([56aed90](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/56aed9028ba74ad9cda129e6d99cab783fe43f77))


### 🐛 Fixes

* **tasks:** complete the series itself when single occurrences were moved ([#115](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/115)) ([6b7159d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/6b7159dad30137c5b811197bfb0d7c18d9a691f8))
* **tasks:** compute recurring tasks with rrule-temporal instead of the unmaintained rrule ([#112](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/112)) ([a1bfc34](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/a1bfc3422bd3849f2dbccf52fcceb9ae8b1c2c81))
* **tasks:** follow RFC 5545 more closely and add a test suite for the standards ([#120](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/120)) ([6798f1f](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/6798f1fd4c6263545d8d1c2d9706350854538dc2))
* **tasks:** show a moved occurrence of a series with its own date ([#118](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/118)) ([978c40d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/978c40d4bdb126bf99cd3d817fd76d24751f2571))
* **tasks:** skip an occurrence that another app finished on its own ([#119](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/119)) ([f9a945b](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/f9a945b3f4d537025a25ba42edead1228ca46025))
* **tasks:** skip excluded dates when a recurring task moves on ([#114](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/114)) ([9857c0d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/9857c0d08470f901ac3ca2ab6d7bb6d17199d9b9))
* **tasks:** write the completion date inside the task when CREATED is missing ([#117](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/117)) ([a588099](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/a58809928a28b8451a3c07bc8afe214f8c831e1b))


### 📚 Documentation

* use npm ci in the wiki and drop dead links from the CLI guide ([#111](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/111)) ([0a27614](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/0a27614323a3ad3a3858e98c4464452a55c3d0f5))

## [2.6.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.5...v2.6.0) (2026-12-26)


### 🔌 Features

* add config.schema.json and validate against it ([#105](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/105)) ([916bd56](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/916bd56211a11f212e6ed49b2797c0e242f2d1eb))


### 🔧 Tooling

* run dependabot auto merge on pull_request ([#109](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/109)) ([0cf86e2](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/0cf86e2f619fb4bf182f6d127552ccf4a523a0d5))


### 🔧 Maintenance

* **deps-dev:** bump @biomejs/biome from 2.6.11 to 2.6.12 in the npm-development group ([#106](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/106)) ([2470a58](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2470a58c048a8ef544567d1e9f2633e83937833a))
* **deps:** bump googleapis/release-please-action from 5.0.1 to 5.0.2 in the actions group ([#104](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/104)) ([2f07521](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2f07521657ef35f4e70015c27b65e03e6222b75f))
* **deps:** bump tsdav from 2.5.2 to 2.5.3 in the npm-production group ([#107](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/107)) ([d2f7da4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/d2f7da45c72aa2d2d1f985c3ad613dc8b8bd02eb))

## [2.5.5](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.4...v2.5.5) (2026-12-15)


### 🔧 Maintenance

* **deps:** bump the actions group across 1 directory with 2 updates ([#98](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/98)) ([c78dee8](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/c78dee87e9e5f56d9050f8c4541953c6e3a99f62))

## [2.5.4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.3...v2.5.4) (2026-12-15)


### 🔧 Maintenance

* **deps:** bump tsdav to 2.5.2, @biomejs/biome to 2.6.11 and update mmm-shared ([#99](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/99)) ([27abfd4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/27abfd4904f09bd7a58236658c74e95299473948))

## [2.5.3](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.2...v2.5.3) (2026-11-28)


### 🔧 Maintenance

* **deps-dev:** bump @biomejs/biome from 2.6.6 to 2.6.7 in the npm-development group ([#88](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/88)) ([9d85b56](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/9d85b5624d55386a5a8543a2f0ee2bae1c818fd7))
* **deps-dev:** bump @biomejs/biome from 2.6.7 to 2.6.8 in the npm-development group ([#89](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/89)) ([b31a44b](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/b31a44bc5f1f5a781adf28813623c4f8994b7984))
* **deps-dev:** bump @biomejs/biome from 2.6.8 to 2.6.9 in the npm-development group ([#91](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/91)) ([4bdc1f4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/4bdc1f471b6bb89c107d60bb25db4d46a4e3cacf))
* **deps:** bump tsdav to 2.5.1 and node-ical to 0.27.7 ([#92](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/92)) ([b851e52](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/b851e5227e62b240cf70f1b1ead496f608b8c11e))

## [2.5.2](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.1...v2.5.2) (2026-11-15)


### 🐛 Fixes

* write tasks back with If-Match and compute "today" in the ICS time base ([#84](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/84)) ([e9cbe2d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/e9cbe2dcfad401e8d82247d16f9c269ce564aae5))


### 🔧 Maintenance

* update mmm-shared and trust GitHub's published SSH host keys ([#85](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/85)) ([594b83d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/594b83d32efb162ed514ff696a2c433e39bdc58f))

## [2.5.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.5.0...v2.5.1) (2026-11-13)


### 🧱 Refactoring

* one task pipeline, shared timeout helper, headings by calendar ([#81](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/81)) ([8f6a0a8](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/8f6a0a8ea6c4727b6ce2f3e3295f42a0d6a1cdc4))

## [2.5.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.9...v2.5.0) (2026-11-12)


### 🔌 Features

* translate display texts and send only the displayed task fields ([#78](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/78)) ([61e1eec](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/61e1eecc27b4ef686def17641548e624c857d5dc))

## [2.4.9](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.8...v2.4.9) (2026-11-11)


### 🔧 Tooling

* only accept release PRs on the default branch ([#74](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/74)) ([cc9d5cc](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/cc9d5cc9da2a3eb9eba2a2175109b0d46213836e))


### 🔧 Maintenance

* **deps:** bump node-ical from 0.27.5 to 0.27.6 in the npm group ([#73](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/73)) ([19fcc3f](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/19fcc3f5abae2baa8dba7fd405bd8ae748afefa7))

## [2.4.8](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.7...v2.4.8) (2026-11-11)


### 🔧 Tooling

* keep the write token away from Dependabot code and test Node 22 and 24 ([#70](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/70)) ([4fcb2d6](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/4fcb2d68e5a437c069a285fe62d3545c236b24e3))


### 🔧 Maintenance

* **deps:** bump node-ical from 0.27.4 to 0.27.5 in the npm group ([#69](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/69)) ([003eaa8](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/003eaa8bd12fdb30329a69a0d79bdd6103b3f9f8))
* **deps:** bump the npm group with 2 updates ([#68](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/68)) ([5555749](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/55557491d99b2ac29ac48d70423b6344144903eb))

## [2.4.7](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.6...v2.4.7) (2026-11-05)


### 📦 Build & Dependencies

* **deps:** bump Biome to 2.6.5 and move the devcontainer to the trixie-slim image ([#65](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/65)) ([0bdf939](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/0bdf93934be718e3edf48b5a9b955a8ef31cb6f6))

## [2.4.6](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.5...v2.4.6) (2026-11-02)


### 📦 Build & Dependencies

* **deps:** bump @biomejs/biome to 2.6.4 ([#62](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/62)) ([8e64ce0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/8e64ce012d67eca1784a944c31ab684f8eba585d))

## [2.4.5](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.4...v2.4.5) (2026-10-28)


### 📦 Build & Dependencies

* **deps:** read the Biome schema from node_modules and update mmm-shared ([#59](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/59)) ([ad97a1a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/ad97a1a2afc024765282f44a44c7796bfe81c6eb))


### 🔧 Maintenance

* **deps-dev:** bump @biomejs/biome from 2.6.2 to 2.6.3 in the npm group ([#58](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/58)) ([1dcb481](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/1dcb4811d54568bff48237f6ca5f709aea5e20af))

## [2.4.4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.3...v2.4.4) (2026-10-21)


### 📦 Build & Dependencies

* **deps:** update dependencies and Biome to 2.6 ([#55](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/55)) ([8653098](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/86530980820c4bdbfa07c88441272207ff5b6583))


### 🔧 Maintenance

* **deps:** bump tsdav from 2.3.5 to 2.4.0 in the npm group ([#52](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/52)) ([c0b8edd](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/c0b8edd07a2a800413182f7679a29470ef30aeba))
* **deps:** bump tsdav from 2.4.0 to 2.5.0 in the npm group ([#54](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/54)) ([b870d14](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/b870d14a03463d65c570dee12654339554b60790))

## [2.4.3](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.2...v2.4.3) (2026-10-07)


### 🔧 Tooling

* ship releases via auto-merged release-ship PR and drop commit hooks ([#49](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/49)) ([02457f0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/02457f00ef65baa4966018f89819f12ce9c058e3))

## [2.4.2](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.1...v2.4.2) (2026-10-04)


### 📦 Build & Dependencies

* **deps:** refresh dependencies and group weekly updates ([#46](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/46)) ([5a03e6b](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/5a03e6b1d9303d1997dd24bcfbfc1fea2c9061bf))


### 🔧 Maintenance

* **deps-dev:** bump lint-staged from 17.5.1 to 17.6.0 ([#45](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/45)) ([8743ee3](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/8743ee3d51384c946485d4baa041bac7423b44b3))

## [2.4.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.4.0...v2.4.1) (2026-09-29)


### ⚡ Performance

* fetch only the calendars whose ctag changed, with one PROPFIND for the calendar list ([2e2672a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2e2672a223d6b00dde021223515a3e79a08aeab9))
* keep the CalDAV account discovery for 24 hours instead of 10 minutes ([2e2672a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2e2672a223d6b00dde021223515a3e79a08aeab9))


### 🧱 Refactoring

* describe the current behavior in comments ([2e2672a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2e2672a223d6b00dde021223515a3e79a08aeab9))
* name the instance identifier the same everywhere ([2e2672a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2e2672a223d6b00dde021223515a3e79a08aeab9))


### 📦 Build & Dependencies

* **deps:** bump mmm-shared to 0.4.0 ([6d2ac00](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/6d2ac00e0a9da27654732682aa8706cf55617f7c))
* **deps:** replace commitlint with a built-in commit message check ([#39](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/39)) ([7b57133](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/7b571337a8bc094396892c9a087cfd71b89bb09e))


### 🔧 Tooling

* keep ci-only commits out of releases and the changelog ([#38](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/38)) ([0536aa5](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/0536aa5b167b1b62c43c1c644fafda59b8383ace))
* open the release PR to the default branch automatically, use RELEASE_TOKEN ([#33](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/33)) ([10e4028](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/10e40280d1d44eafada102da226de9d41c54c153))
* skip the commit message check on the release PR ([#36](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/36)) ([4dd59b4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/4dd59b4cfdcbcffec1b83c4764fa9d7d2b6b208d))
* treat the mmm-shared submodule pointer as a dependency in the commit scope check ([6d2ac00](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/6d2ac00e0a9da27654732682aa8706cf55617f7c))


### 🔧 Maintenance

* list ci and chore commits in the changelog ([2e2672a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/2e2672a223d6b00dde021223515a3e79a08aeab9))
* restart instead of stop in the pm2 clean task, warn about PID 1 ([#41](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/41)) ([bf1d7a7](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/bf1d7a70ee9235b8f454985434b7e2c76a5a5b14))

## [2.4.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.3.2...v2.4.0) (2026-09-25)


### 🔌 Features

* **render:** count down just-completed tasks, show priority marks, clean shared calendar names ([54f49c0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/54f49c061c80f2d17ac095df21ef8643582bb5ae))


### 🐛 Fixes

* log each instance at its own logLevel in the backend ([6ed6e00](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/6ed6e00ddae52f5f3c0448ffdfe37e78a90258d2))
* **render:** show relative dates in MagicMirror's language ([860a5d4](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/860a5d4dd20b4cba7a8328c4a91ee219d40823fe))
* stop redrawing after a grace period ended, keep sorting consistent ([#32](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/32)) ([eb7daa0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/eb7daa0c5ed6d9bd2dc8bb74dd1aa1b6467f43b7))
* **webdav:** cancel a CalDAV request once it timed out ([4a93e7d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/4a93e7d3bcbba481dd49016042954f8e3584ff41))


### 🧱 Refactoring

* **transform:** drop a commented-out debug line ([30ce555](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/30ce555db71443bf86138eebac5be0fba7001378))


### 📚 Documentation

* add an anonymized screenshot under img/ ([515b4be](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/515b4be369a261917b4047671b3c051b20cdf675))


### 📦 Build & Dependencies

* **deps:** drop unused webdav and prettier plugin, require MagicMirror's node version ([807a51d](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/807a51d28f50769cc375251b689c8fd67c9bd1f0))


### 🔧 Tooling

* describe the pinned node version correctly ([3586eb3](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/3586eb3dd49a4930b98bd2eafdc4185f82898afb))
* develop branch model and PR title check ([33f3a78](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/33f3a78202ffc1bfccb21c0b88d5eaec3bd38150))
* prepare releases on develop, ship them with one merge to the default branch ([#30](https://github.com/HeikoGr/MMM-CalDAV-Tasks/issues/30)) ([a478e6a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/a478e6a360d4a407d31b7b03cbe9c4aa9e4ca0c5))

## [2.3.2](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.3.1...v2.3.2) (2026-09-24)


### 🐛 Fixes

* re-report the paused state on a backend restart (mmm-shared 0.3.0 c310517) ([20ec791](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/20ec791d1e4f63644d47063615f3ffeb5b69838a))


### 🔧 Tooling

* assign release-please's PR to HeikoGr ([dba39aa](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/dba39aa32c42010e951bbdf2d2d5579eeccf07ff))

## [2.3.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.3.0...v2.3.1) (2026-09-23)


### 🔧 Tooling

* retrigger CI now that mmm-shared f03681f is published ([33a6537](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/33a65377a7127442773c1f59ddfc0cc0e4ab2b4a))

## [2.3.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.2.1...v2.3.0) (2026-09-23)


### 🔌 Features

* backend-owned refresh, safer task toggles and logging through MagicMirror's Log ([df5b85f](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/df5b85f9ce67b089e3b839c3d98ebc5e27940b22))


### 🧱 Refactoring

* load backend-session.js from the mmm-shared submodule (S5) ([9c7660c](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/9c7660c2284f96bd2d109f3591420a65c5bcadef))

## [2.2.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.2.0...v2.2.1) (2026-09-22)


### 🐛 Fixes

* repair task completion and harden the CalDAV write path ([19d1846](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/19d18468a0d0ea14eb74df827dfb0f022c764861))

## [2.2.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.1.1...v2.2.0) (2026-09-19)


### 🔌 Features

* modernize task rendering and improve CalDAV reliability ([fc69975](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/fc699758860c7ea9f2c07e1d3341ac7a2fcbbfdb))

## [2.1.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.1.0...v2.1.1) (2026-08-20)


### 📦 Build & Dependencies

* **deps:** bump @biomejs/biome to version 2.5.9 ([b52b084](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/b52b0846950809e4722bb057cf9bd5b91f15ed48))

## [2.1.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.0.1...v2.1.0) (2026-08-17)


### 🔌 Features

* **devcontainer:** add postStart.sh script for credential management ([bfb632a](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/bfb632a9e36fb0ae2a26b9968538bf0d7d933a12))
* **devcontainer:** enhance devcontainer configuration and add Playwright MCP support ([5a7e978](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/5a7e97819ae67c28dd8ca019cb6431722441dcc7))


### 🐛 Fixes

* **deps:** restore Dependabot configuration for GitHub Actions and npm updates ([5a7e978](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/5a7e97819ae67c28dd8ca019cb6431722441dcc7))


### 🧱 Refactoring

* **tasks:** improve task lifecycle management and update interval handling ([5a7e978](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/5a7e97819ae67c28dd8ca019cb6431722441dcc7))


### 📚 Documentation

* update configuration documentation for new options ([5a7e978](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/5a7e97819ae67c28dd8ca019cb6431722441dcc7))

## [2.0.1](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v2.0.0...v2.0.1) (2026-08-16)


### 🧱 Refactoring

* remove cspell integration and associated vocabulary file ([e253f8b](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/e253f8b3076dbd7585852f290f2812f31fcd407d))

## [2.0.0](https://github.com/HeikoGr/MMM-CalDAV-Tasks/compare/v1.1.9...v2.0.0) (2026-08-15)


### ⚠ BREAKING CHANGES

* **ci:** The commit message format is now enforced by commitlint, and users must follow the Conventional Commits specification.

### 🔌 Features

* **ci:** add GitHub Actions workflows for CI and release management ([06d3d43](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/06d3d43b6bf2170a86f328060f5950c8bf089398))


### 🐛 Fixes

* **ci:** update Node.js version to 22.22.2 in CI workflows ([41985ca](https://github.com/HeikoGr/MMM-CalDAV-Tasks/commit/41985cabd4d8e03149ccc89d0babbd578f267a5a))

## [Unreleased]

### Changed
- Simplified toggle animation - removed complex blur/opacity effects
- Improved visual feedback with clean CSS transitions
- Better performance - no more DOM manipulation intervals
- Updated `toggleTime` default from 1600ms to 1000ms

### Removed
- `offsetTop` and `offsetLeft` config options (no longer needed)
- Complex overlay animation on task toggle
- Glow effect that caused text jumping issues

## [1.1.3] - 2026-02-15

### Changed
- Updated package.json dependencies
- Changed module type to commonjs for better compatibility
- Refactored MMM-CalDAV-Tasks module structure

## [1.1.2] - 2026-02-01

### Added
- Utility modules for better code organization (date-utils, config-validator, error-handler, task-renderer)
- Configuration validation with automatic type checking and range validation
- Enhanced error handling with specific guidance messages
- CLI debug tool for testing and debugging (`node --run debug:*`)
- Docker support for development environment
- Comprehensive unit tests (29 tests passing)

### Changed
- Improved code quality and consistency
- Better default values for missing config options
- Enhanced CalDAV error messages (e.g., "Use app password!")
- Updated Node.js engine requirement to >= 20
- Refactored VTodoCompleter and WebDAV helper functions

### Fixed
- README clone URL
- Module description and author details in package.json

## [1.1.1] - 2025-11-23

### Changed
- Updated dependencies to latest versions
- Improved code formatting and style consistency
- Refactored linting scripts

### Fixed
- Node engine version requirement

## [1.1.0] - 2025-10-01

### Changed
- Major code refactoring and cleanup
- Updated .gitignore

### Fixed
- Priority icon alignment in CSS

## [1.0.10] - 2025-05-11

### Changed
- Merged multiple development branches
- Style improvements for task item layout

## [1.0.9] - 2025-03-23

### Added
- Recurring task icon with non-breaking space for layout consistency

### Changed
- Adjusted line height and heading elements for improved layout
- Streamlined non-recurring VTODO update logic

### Fixed
- Task item HTML structure for better readability

## [1.0.8] - 2025-03-09

### Added
- Grid display layout for task items
- Recurring rule icon display
- New example screenshots

### Changed
- Updated task item layout to use full width
- Enhanced CSS for priority icon and summary layout

### Fixed
- Calendar filtering logic
- Various minor bugs

## [1.0.7] - 2025-03-07

### Added
- Option to disable sound (`playSound` config)
- Better calendar filtering

### Changed
- Refactored codebase for better maintainability

## [1.0.6] - 2025-03-02

### Changed
- Renamed module from MMM-NextCloud-Tasks to MMM-CalDAV-Tasks
- Updated all references and documentation

### Fixed
- NextCloud compatibility issues

## [1.0.5] - 2025-02-26

### Added
- Package dependencies management
- iOS compatibility for task completion

### Changed
- Improved task closing mechanism

## [1.0.4] - 2025-02-09

### Added
- Option to hide date section on task completion (`hideDateSectionOnCompletion`)
- Multiple retry attempts for WebDAV requests to solve "socket hung up" errors
- Faster fetchList timeout with more attempts

### Fixed
- DOM update issues (reinitialize usedUrlIndices)
- Date section null error
- Canvas rendering issues

## [1.0.3] - 2025-02-05

### Added
- Pie chart ring to show completion percentage (`showCompletionPercent`)
- Styling for started and overdue dates
- CSS classes for finished tasks (`.MMM-CalDAV-Tasks-Completed`)

### Changed
- Replaced hardcoded colors with CSS variables
- Updated README with CSS class documentation

### Fixed
- Wrong class selector
- Minor bugfixes

## [1.0.2] - 2025-01-31

### Changed
- CSS class naming: `.MMM-NextCloud-Task-List-Item` → `.MMM-NextCloud-Tasks-List-Item`
- Improved layout consistency
- Simplified installation to one line

### Fixed
- Typos in documentation

## [1.0.1] - 2025-01-26

### Added
- `offsetTop`, `offsetLeft`, `toggleTime` configuration options
- Touch screen compatibility
- Sound on task completion
- Task toggle functionality (send to server via WebDAV)

### Fixed
- `hideCompletedTasksAfter` logic
- Config value handling

## [1.0.0] - 2025-01-17

### Added
- Support for multiple calendar URLs (array format)
- Task start and due date filtering (`startsInDays`, `dueInDays`)
- Timeout and retry logic to prevent errors
- Comprehensive README documentation

### Changed
- Config format: `listUrl` is now an array instead of a single string
- Improved date display handling
- Enhanced error messages

### Fixed
- Duplicate code blocks
- URL array validation
- Date formatting issues

## [0.9.0] - 2025-01-14

### Added
- Update information in README
- Enhanced task display options and styling

### Changed
- Installation instructions

## [0.0.1] - 2022-12-19

### Added
- Color configuration options (`colorize`)
- Priority-based colorization for task icons
- Sorting functionality (`sortMethod`)
- Sort helper module
- Left text-alignment CSS

### Changed
- Updated screenshots and assets
- Improved README documentation

## [Initial] - 2021-02-26

### Added
- Initial working version
- Basic WebDAV integration
- Task nesting support
- Option to hide completed tasks
- Basic styling and visualization
- Support for multiple instances
- CalDAV task fetching
- Task list rendering

### Features
- Display tasks from CalDAV/Nextcloud
- Priority visualization
- Date display (start and due dates)
- Sub-task support
- Completion status tracking
