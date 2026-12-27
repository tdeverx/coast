# Third-party notices

Coast is licensed under AGPL-3.0-only. Direct application dependencies include Drizzle ORM (Apache-2.0), Valibot (MIT), hls.js (Apache-2.0), Svelte/SvelteKit and the official Bun adapter (MIT), Tailwind CSS (MIT), and Hugeicons (MIT). Bun and PostgreSQL retain their respective upstream notices. Inter uses SIL OFL-1.1; its license is included at `static/fonts/Inter-LICENSE.txt`.

This file records known notices; it is not a complete software bill of materials. Before a stable release or third-party redistribution, generate and review a complete SBOM for the resolved production dependency tree and container, and include all notices required by those exact versions. Preserve upstream notices and provide the corresponding Coast source and build instructions with distributed copies.

UI icons use Hugeicons' free Stroke Rounded set (`@hugeicons/core-free-icons`) and its Svelte renderer (`@hugeicons/svelte`), both MIT licensed, copyright 2025 Hugeicons. Their shared MIT notice is included at `static/licenses/Hugeicons-MIT.txt`. Only the free packages are distributed; no Pro assets are included. Coast's brand mark is the user-supplied asset, separate from the UI icon library.

The optional CBR/CB7/CBT reader uses `libarchive-wasm` 1.2.0 (MIT). Its WebAssembly runtime reports libarchive 3.7.7, zlib 1.3.1, liblzma 5.6.4 and bzip2 1.0.8. Their upstream notices and source links are retained in `static/licenses/reading-archives.txt`; the BSD, zlib, public-domain and bzip2 terms are compatible with Coast's existing AGPL distribution. The decoder runs only when one of those formats is opened, in a disposable worker. No project licence is changed.

The physical book/comic presentation uses Three.js 0.187.0 (MIT), copyright 2010–2026 three.js authors. Its complete upstream notice is retained at `static/licenses/three-MIT.txt`. The MIT terms permit its inclusion in Coast's existing AGPL-3.0-only distribution. No project licence is changed.

The experimental Liquid lens preview adapts optical shader code from liquidGL v3.0.0 by NaughtyDuk. The upstream MIT notice is included in `static/licenses/liquidGL-MIT.txt`.

Contributions are accepted under the same AGPL-3.0-only license. Coast does not require a separate CLA or claim an additional proprietary license.

TMDB, Jellyfin, Trakt and Seerr are independent services. Their names are used to identify integrations. Metadata and artwork remain subject to their providers' terms. This product uses the TMDB API but is not endorsed or certified by TMDB.

The white [Seerr mark](https://github.com/seerr-team/seerr/blob/develop/public/os_icon.svg) is derived from Seerr's mark and included with its upstream MIT notice at `static/licenses/Seerr-MIT.txt`. The [Steam icon](https://github.com/FortAwesome/Font-Awesome/blob/6.7.2/svgs/brands/steam.svg) is from Font Awesome Free 6.7.2, copyright 2024 Fonticons, Inc., licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coast uses a white fill and a tighter view box for the Steam icon. The service marks identify their respective integrations.

The server reading cache uses a separately built, dynamically linked libarchive helper (BSD-style upstream terms) and sharp 0.35.6 (Apache-2.0) for image header metadata. Sharp's prebuilt libvips bundle is dynamically loaded under LGPL-3.0-or-later and includes additional open-source codecs; retain the package READMEs, source/build references and notices in the distributed node_modules. Debian runtime libarchive copyright/source-package notices remain in `/usr/share/doc/libarchive13t64/`. Corresponding application/helper source and Docker build instructions remain in this AGPL-3.0-only repository. These dependencies do not change Coast's licence. See `static/licenses/reading-server.txt` for retained upstream notices and source/rebuild links.

The admin Awards preview uses Transformers.js 3.8.1 and ONNX Community’s quantized Depth Anything V2 Small model for local depth estimation. The browser downloads the pinned runtime and model when a relief needs them. Both are distributed upstream under Apache-2.0. [Transformers.js](https://github.com/huggingface/transformers.js) and [model card](https://huggingface.co/onnx-community/depth-anything-v2-small).

The optional gaming integration uses [steam-user](https://github.com/DoctorMcKay/node-steam-user) 5.3.0 (MIT), copyright 2015 Alex Corn, for anonymous Steam product metadata. Its MIT licence and dependency notices remain in the distributed `node_modules` tree. The dependency's permissive MIT, BSD, Apache-2.0, ISC, Python-2.0 and public-domain terms are compatible with Coast's existing AGPL-3.0-only distribution; Coast's licence is unchanged.

Signing in uses [SimpleWebAuthn](https://github.com/MasterKale/SimpleWebAuthn) (`@simplewebauthn/server` 14.2.1 and `@simplewebauthn/browser` 14.2.0, MIT) for passkeys, [Nodemailer](https://github.com/nodemailer/nodemailer) 11.4.1 (MIT-0) to hand letters to a mail server, and [uqr](https://github.com/unjs/uqr) 0.1.3 (MIT) to draw the QR code for an authenticator app. Their notices remain in the distributed `node_modules` tree. Coast's licence is unchanged.

Dependency upgrade decisions, retained embedded runtimes and validation limits are recorded in `docs/dependency-upgrade-2026-12.md`. The TypeScript 7.0.2 native compiler and TypeScript 6.0.3 compatibility API are Apache-2.0; their package notices remain with the development dependencies.
