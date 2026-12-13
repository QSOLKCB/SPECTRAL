# SPECTRAL v3.0.0 — THE QUANTUM WORKSTATION

Release candidate gate. Do not tag or publish until the owner confirms the
exact candidate head and tree; a changed tree needs fresh qualification.

## Preserved baseline

SYNTH-008 merged commit: `4d2d7d605fa359325bd200b637e74f02299e8aa4`.
Tree: `be397ede5ec2c34603407e6970c7e11c783a4161`.
Protect all historical applications, research directory, audio engine,
quantum engine and published metadata. No DOI or historical Zenodo metadata
rewrite is part of this milestone.

```bash
git status --short
git rev-parse HEAD HEAD^{tree}
git diff --exit-code 4d2d7d605fa359325bd200b637e74f02299e8aa4 -- \
  APP E8 QEC SMBH PHOTOACOUSTIC rb-420 archive SONIFICATION OMI-ISA samples \
  research js/audio.js js/quantum.js .zenodo.json spectral_algebraics.pdf
bun --version
bun test tests/synth.test.js
bun test tests/glitch.test.js
bun test research/
vnu index.html
vnu --css style.css
vnu glitch.html
vnu --css glitch.css
```

## Owner browser qualification (not automatically satisfied by unit tests)

- [ ] Open root index.html locally, confirm style/scripts load and 190 mathematics checks.
- [ ] Open all six historical lab entrypoints.
- [ ] Play First Sound and Lattice Dreams using the physical MIDI keyboard;
      check sustain, pitch bend, learned CCs, release and panic.
- [ ] Navigate between panels while playing; verify narrow-window and keyboard focus.
- [ ] Export a live PCM take, confirm the 30-second cap remains unchanged.
- [ ] Build and preview an eight-bar composition, stop it, interrupt with a note.
- [ ] Export production ZIP; unzip -t, extract into a fresh private directory;
      inspect with research/lab.js. A residual beyond the research gate must
      remain visible, not be normalized away.
- [ ] Save/restore session including a frozen plan and optional mappings;
      test omitted mappings, invalid session rejection, old patch import.
- [ ] Open standalone glitch.html; audition D418 Digi and 8580 Comparison, manual register steps, physical MIDI/sustain/panic, local sample, patch and recording export. Verify the normal workstation stays unchanged.
- [ ] Record exact commit/tree, native test logs and owner PASS in the review.
- [ ] Verify merged tree matches qualified tree; tag v3.0.0 only after acceptance.

No merge, tag, release publication, external generation or research upload
is performed by this gate. Native browser/audio and DAW checks remain
separate from mocked tests. ZIP CRC is a transport check, not cryptographic
authenticity; the research lab provides independent SHA-256 receipts.
