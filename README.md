# Bilup GUI

Bilup is a Scratch mod built on [TurboWarp](https://github.com/TurboWarp/scratch-gui), which itself is a fork of
[scratch-gui](https://github.com/scratchfoundation/scratch-gui).

This repository holds Bilup's editor and addons. The compiler, the addon system and most of the editor behaviour
come from TurboWarp; Bilup adds its own addons, branding and services.

## Development

This repository is managed with [pnpm](https://pnpm.io/) (see `packageManager` in package.json).

```sh
pnpm install    # also runs the prepare script, which downloads the microbit hex
pnpm start      # webpack-dev-server on http://localhost:8601
pnpm run build  # production-ish build into build/
pnpm run test:unit
```

Notes:

- `pnpm install` fetches several `github:` dependencies, so both pnpm and git need working proxy settings if you are behind one.
- `pnpm-workspace.yaml` holds the pnpm-only settings (`blockExoticSubdeps`, `allowBuilds`, `nodeLinker: hoisted`, `overrides`). `nodeLinker: hoisted` is required because `webpack.config.js` sets `resolve.symlinks: false`.
- `npm run build` / `npm ci` are no longer used; CI runs pnpm.
- Only English and Simplified Chinese are shipped; see `src/lib/supported-locales.js`.

## Collaboration server

Live collaboration uses the separate `bilup-collab` WebSocket relay. Deployed
builds connect to `wss://collab.bilup.org/collab`. On `localhost` and
`127.0.0.1`, the editor automatically uses the local server at
`ws://127.0.0.1:8787/collab`; start it from `E:\Bilup\bilup-collab` with
`pnpm start`.

The server reads its deployment settings from `.env`; see
`bilup-collab/.env.example` for `HOST`, `PORT`, `COLLAB_ALLOWED_ORIGINS`,
`COLLAB_TOKEN`, and `COLLAB_TRUST_PROXY`.

The deployed relay currently requires a shared `COLLAB_TOKEN`; the matching
token is built into the client for now. A token shipped in the client bundle is
only a coarse access gate, not a secret — anyone can extract it. Replace it
with authenticated rooms when Bilup account auth is available.

Override the endpoint or token before the GUI bundle loads when needed:

```html
<script>
    window.BILUP_COLLAB_URL = 'wss://collab.example.com/collab';
    window.BILUP_COLLAB_TOKEN = 'alternate-token';
</script>
```

The collaboration session is host-authoritative: the host tab owns the project
and sequences edits, while the WebSocket server only authenticates, keeps room
membership, and relays frames. Closing the host tab closes the room. Importing
or creating another project is disabled while connected; saving to the local
computer remains enabled.

## License

Bilup's modifications to Scratch, like the TurboWarp modifications this project is based on, are licensed under
the GNU General Public License v3.0. See LICENSE or https://www.gnu.org/licenses/ for details.

The following is the original license for scratch-gui, which we are required to retain. This is NOT the license of this project.

```
Copyright (c) 2016, Massachusetts Institute of Technology
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

src/lib/default-project/dango.svg is based on [Twemoji](https://twemoji.twitter.com/) and is licensed under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/