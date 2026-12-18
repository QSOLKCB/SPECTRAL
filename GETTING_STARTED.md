# Getting started — SPECTRAL Quantum Workstation

SYNTH-009 / v3.0.0 candidate · Linux, macOS and Windows modern browsers.
Use a Web Audio-capable browser; Web MIDI support and permission vary.

## 1. Open the instrument

```bash
git clone https://github.com/QSOLKCB/SPECTRAL.git
cd SPECTRAL
xdg-open index.html
```

On other systems open index.html from your file manager. No build, server,
package manager, network access or account is required to play. The public
Pages site is optional. Enable Audio with a click if the browser requires it.
The startup mathematical check should report 190 PASS.

If the hosted keyboard stays blank, reload the page once. The workstation
retries missing engines, controls and styles once on HTTP(S). If the HTML
itself arrives empty, no recovery script can run. Use the local copy above.

Maintainers can check the eight instrument pages and their assets offline
with `bun test tests/pages.test.js`. After Pages deploys, run
`SPECTRAL_CHECK_PAGES=1 bun test tests/pages.test.js` from the published
commit to compare the live responses with the local bytes. This opt-in
check fails on empty HTTP 200 responses and stale files.

## 2. Perform

- Computer keys Z–M / Q–U, mouse or touch, or a connected MIDI controller.
- Load First Sound, Machine Clock, Lattice Dreams or one of the 18 patches.
- ENABLE MIDI requests access without SysEx; select the actual input before
  assigning the MK-425C factory profile. Learn other CCs independently.
- Escape or PANIC stops voices. Changing modes/presets stops held notes.
- Use the shortcut row to jump to synthesis, quantum, effects, MIDI learn,
  generator, composer or session. The instrument remains mounted.
- Quantum bypass changes live timbre modulation, not the generator's own
  independent simulated state streams.

## 3. Generate and compose

Load Lattice Dreams, hold D4, release to stop new events. For a finite
composition, set the generator seed, scale, rhythm and rates plus arp tempo
and gate. Under Composer choose root (62 is D4), bars, harmony and mixer,
BUILD COMPOSITION, then PREVIEW. Editing composition controls invalidates the
plan. Preview is the dedicated offline lane renderer, not the live effects
rack. Stop Preview or play a live note to interrupt.

Export plan JSON, MIDI and individual WAVs, or click PRODUCTION ZIP for all
six files in one download. Extract it into a new private directory. The WAVs
are aligned stereo PCM16 at 22,050 Hz; live recording uses the audio context
sample rate and a 30-second cap. MIDI programs are approximate.

## 4. Save a session

Under Session use SAVE SESSION JSON. Include MIDI mappings only when desired:
port identifiers are browser/device-specific and may be private. Restore
validates the patch, optional MIDI profile and optional frozen composition
before applying changes. It stops playback, retains any completed recording
for manual export, restores the keyboard octave and restarts logical clocks
and seeds. It never requests hardware access or starts playback. No autosave,
recorded PCM, held notes, random cursor or external permissions in the file.
Standalone patch, MIDI profile and composition JSON files remain supported.

## 5. Research and validate locally

```bash
bun test tests/synth.test.js
bun test research/
vnu index.html
vnu --css style.css
bun research/lab.js inspect ~/spectral-exports
bun research/lab.js bundle ~/spectral-exports ~/spectral-research-bundle
bun research/lab.js verify ~/spectral-research-bundle
```

Bun is required only for tests and the offline research CLI. VNU is optional
for normal playing; local-file CSP informational messages are known and
must be distinguished from actual browser resource loading failures. Use a
new bundle destination. Do not commit private exports. See
[research/README.md](research/README.md) for its narrow evidence contract.

All historical application links remain on the header. Their individual
README files describe separate scientific and deterministic contracts.
The root live instrument simulates quantum states classically; no quantum
hardware, physical randomness or cross-browser bit-identical audio is claimed.

## 6. Glitch Lab (standalone)

Open `glitch.html` directly (or `xdg-open glitch.html`). Try D418 Digi and the 8580 Comparison, then Broken Register. See [GLITCH.md](GLITCH.md). It does not load the quantum workstation engines or change their sessions. Stop playback before switching pages.
