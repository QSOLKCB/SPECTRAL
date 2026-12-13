# SYNTH-008 — THE MUSICAL INVARIANT

**Development-only research laboratory.** This directory is not loaded by the synth.
No existing repository path, browser application, release, MIDI mapping, patch,
historical laboratory or frozen AIPAP protocol is modified.

## Run offline

Use Bun (no installation of packages). Put the six native SYNTH-007 exports in
one private directory. Do not commit recordings, prospective materials or
generated bundles.

```bash
bun test research/
bun research/lab.js inspect "$HOME/spectral-exports"
bun research/lab.js bundle "$HOME/spectral-exports" "$HOME/spectral-research-bundle"
bun research/lab.js verify "$HOME/spectral-research-bundle"
```

The bundle command requires a nonexistent destination and copies the exact
six input bytes into it, with a SHA-256 manifest. Verification recomputes
the hashes, symbolic controls, MIDI correspondence and PCM residuals.
Inspect returns failures, including full-scale sample positions (possible
clipping, not proof of clipping) and differences larger than one PCM unit;
failed bundles are not created. PASS refers to artifact consistency and
applicable controls, not an informative motif; eligibility is reported separately. This is a local integrity
receipt, not a signed custody record or a PROVENANCE-native package.
The JSON encoding is version-specific pretty JSON plus LF, **not RFC 8785**.
File names are fixed to the native export names. The MIDI/WAV parsers
intentionally reject other encodings; no external decoding, resampling or
normalization is performed. A bundle may contain private music: keep it
outside the repository.

## Exact symbolic contract

Event identity is the index of a canonical frozen composition event; lane and
cardinality remain fixed. Unlike INV-011's strictly increasing time lists,
this extension admits simultaneous onsets with a fixed ordering. If the
first and last onset are distinct, equality of every normalized coordinate
is necessary and sufficient for one positive affine change of the onset
clock (same elementary endpoint proof, including repeated coordinates).
Rational coordinates are reduced exactly with BigInt. An independent
cross-product oracle checks the same relation. Coincident-only or empty
onset collections are ineligible. Two distinct anchors alone cannot
establish an informative motif.

For pitched lanes A/B, equality of integer semitone differences from
the first pitched event characterizes uniform integer MIDI transposition
within the allowed range. Lane C carries fixed drum identities, **not**
transposable pitches. A single pitched event has a vacuous pitch match.
Event durations, velocities, timbre, arrangement labels and unobserved
inter-event behavior are not part of this invariant. No event
correspondence is discovered; it is supplied by the frozen plan. Deletion
breaks correspondence and yields an ineligible comparison rather than
claiming an unequal invariant. Positive controls transform the frozen
event list directly; no rebuilding at another BPM. Local timing and pitch
perturbations are negatives; nonapplicable controls remain explicit.

## Evidence boundaries and upstream references

- SPECTRAL merged SYNTH-007: commit `37050ea200b2b090e24583cc8d31ffc039357f62`,
  tree `4248bb4ece9c419793cd4063ddae721f9b274bc8`.
- INVARIANT: `a6a96ad9404faf25bdec37422140d72c27f4921b`,
  `invariants/INV-011.md`. Independent implementation of the elementary
  identity; no source copied or external runtime dependency.
- PROVENANCE: `2db834540e2f585ceda3be7ff7e46286c15d8b6c`, README
  and research provenance documentation. Local hashes distinguish raw
  artifacts and derived symbolic records. Native custody integration is
  deferred; no signature, chronology or authenticity claim.
- AIPAP: `4411ab47994a50f54756a7d29090b1641076779c`,
  `research/musical_ii/manuscript.md` and `protocol.md`. Prior retrieval
  failures remain: four non-affine synthetic false hits, all three real
  development abstentions, and distractors winning the secondary search.
  Frozen prospective digest
  `06606b21c5b1c877e68b4b5dd3543595f6d8625e263b886fbb71d7285853abc5`.
  This laboratory does not modify, execute or tune that experiment.
  All outputs are development-only and ineligible for its held-out cohort.

The parser validates bounded score events and export correspondence, not
the full seeded composer reconstruction; the native composer has its own
replay gate. Audio reconstruction is a test of these four files, not a
universal theorem that separately quantized stems always agree within one
LSB (three independent rounding errors can sum to two). Acoustic retrieval,
motif discovery in unknown mixtures, instrument substitution and external
generation remain separate future experiments. No audio model or external
service is invoked. AI-assisted implementation and review.
