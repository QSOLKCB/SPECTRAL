# SPECTRAL

**The Quantum Workstation — v3.0.0 release candidate.** Browser-native quantum-state synthesis, generative composition, deterministic sonification, creative audible geometry, spectral analysis and reproducible source-stem generation.

[Open the workstation](https://qsolkcb.github.io/SPECTRAL/) · [Glitch Lab](glitch.html) · [Getting started](GETTING_STARTED.md) · [Research laboratory](research/README.md) · [Release qualification](RELEASE-v3.0.0.md)

[![Workstation checks](https://github.com/QSOLKCB/SPECTRAL/actions/workflows/workstation.yml/badge.svg)](https://github.com/QSOLKCB/SPECTRAL/actions/workflows/workstation.yml)

[![DOI: Spectral Algebraics](https://zenodo.org/badge/DOI/10.5281/zenodo.21308248.svg)](https://doi.org/10.5281/zenodo.21308248)
[![DOI: Collective Modes v1.2](https://zenodo.org/badge/DOI/10.5281/zenodo.21293821.svg)](https://doi.org/10.5281/zenodo.21293821)
[![DOI: Collective Modes v1.0](https://zenodo.org/badge/DOI/10.5281/zenodo.21292906.svg)](https://doi.org/10.5281/zenodo.21292906)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

SPECTRAL is an experimental research and development repository by **Trent Slade / QSOL-IMC**. It explores deterministic, replay-aware, and explicitly creative mappings between data, symbolic structures, mathematical symmetry, signal synthesis, time-frequency analysis, three-dimensional visualization, and audible perception.

The repository combines a root quantum instrument prototype, six existing zero-install browser applications with Python research scripts, reproducible audio artifacts, visualization experiments, and provenance-oriented workflows. The browser applications run directly from their folders without a server, build system, package manager, cloud service, or network connection.

## Project areas

| Area | Description |
|---|---|
| [Quantum Instrument](index.html) | Root browser-native SYNTH-009 workstation with independent qubit, qutrit and two-qubit joint modes, industrial synthesis, generative performance, finite composition, portable sessions and production ZIP export. Polyphonic Web Audio synthesis controlled by a simulated qubit; continuous rotation, FM, distortion, presets, optional Web MIDI and live waveform. No physical quantum hardware or deterministic audio-export claim. |
| [APP](APP/) | Browser-native **SPECTRAL Deterministic Sonification Workbench 2.0**. Open `APP/index.html` directly. No server, Node, npm, build system, or network connection required. Supports Canonical Strict and Replay Safe determinism modes, WAV export, fingerprints, manifests, hashes, and derivative-lineage documentation. |
| [E8/APP](E8/APP/) | Browser-native **SPECTRAL E8 Geometry Studio 1.0**. A fast musical instrument for exploring all 240 E8 roots across an evolving eight-dimensional Cartan torus, with Canonical Deterministic, Replay-Safe, and explicitly Non-Deterministic Creative modes, long-form WAV rendering, scene morphing, spatial variants, and provenance bundles. |
| [E8](E8/) | E8-inspired signal generators, astronomical-data sonification, triality/φ mappings, QEC-oriented event mapping, WAV material, experimental visualization code, and the E8 Geometry Studio above. |
| [SMBH](SMBH/) | Browser-native **SPECTRAL Photon-Sphere Sonification Laboratory 1.0**. Sonifies photon-sphere and whispering-gallery mode relationships from a curved optical black-hole analogue, with a clearly separate Kerr 220 extension, Canonical Strict and Replay Safe modes, WAV/provenance export, and explicit scientific claim boundaries. |
| [QEC/APP](QEC/APP/) | Browser-native **SPECTRAL QEC Sonification Laboratory 1.0**. Uses a Render → Commit → Reveal protocol to sonify Bell, GHZ, W, qutrit, repetition, perfect, Steane, surface-code, and sparse QLDPC models or local QEC event datasets, with deterministic WAV, manifest, event-stream, observation-receipt, and bundle exports. |
| [rb-420](rb-420/) | Browser-native **RB-420 Acid Tracker Workstation 1.0**. An original dual-acid groovebox and algorithmic 808/909 rhythm workstation with a Pattern Master piano roll, deterministic and live 30-second PCM recording, an eight-channel Impulse-style tracker, seeded guitar/synth Sound Lab, WAV/recipe/project export, and no build or network requirements. |
| [OMI-ISA](OMI-ISA/) | OMI/XOR/E8 sonification experiments, including XOR-ring and fractal-cosmovirus mappings. |
| [PHOTOACOUSTIC](PHOTOACOUSTIC/) | Browser-native **SPECTRAL Photoacoustic Laboratory 2.0**. A deterministic light-to-sound model and music generator that maps synthetic or local WAV-derived light intensity through explicit optical, thermal, pressure, and resonator stages. |
| [research](research/) | Offline musical-invariant and artifact-consistency laboratory; isolated from browser runtime and development-only. |
| [archive](archive/) | Historical root-level audio, images, presets and experimental scripts, retained with their original Git blob identities. |
| [SONIFICATION](SONIFICATION/) | Scripts, datasets, audio, figures, and supporting material associated with the receipt-bound deterministic information-lattice sonification research cited below. |

## Quick start

### Browser applications

```bash
git clone https://github.com/QSOLKCB/SPECTRAL.git
cd SPECTRAL
```

Open any application directly in a modern browser:

```text
index.html                     Quantum Workstation (SYNTH-009 — v3.0.0 candidate)
APP/index.html                 Deterministic Sonification Workbench 2.0
E8/APP/index.html              E8 Geometry Studio 1.0
SMBH/index.html                Photon-Sphere Sonification Laboratory 1.0
QEC/APP/index.html             QEC Sonification Laboratory 1.0
rb-420/index.html              RB-420 Acid Tracker Workstation 1.0
PHOTOACOUSTIC/index.html       Photoacoustic Laboratory 2.0
```

The root instrument runs quantum mathematical checks at startup. See [SYNTH-002](#synth-002--the-living-oscillator) for performance controls and verification. The six existing applications retain their browser-native known-answer or contract suites:

```text
APP/tests/index.html
E8/APP/tests/index.html
SMBH/tests/index.html
QEC/APP/tests/index.html
rb-420/tests/index.html
PHOTOACOUSTIC/tests/index.html
```

See the [Workbench README](APP/README.md), [E8 Geometry Studio README](E8/APP/README.md), [Photon-Sphere Laboratory README](SMBH/README.md), [QEC Sonification Laboratory README](QEC/APP/README.md), [RB-420 README](rb-420/README.md), and [Photoacoustic Laboratory README](PHOTOACOUSTIC/README.md) for their mappings, determinism contracts, export artifacts, replay rules, privacy boundaries, and acceptance tests.

### Python experiments

Scripts have experiment-specific dependencies. Inspect the selected script before running it; commonly used packages include NumPy, SciPy, Matplotlib, Plotly, and SoundFile.

Example:

```bash
python3 E8/e8_triality_fractal_sonifier.py
```

## SYNTH-002 — The Living Oscillator

Open `index.html` in a modern browser or the GitHub Pages root. Enable audio, play with the mouse/touch or QWERTY piano keys, and load one of six factory patches. The existing six laboratories retain their URLs and independent contracts.

- **Quantum LFO:** signed X/Y/Z rates (turns/s) implement the combined Hamiltonian H/ℏ = π(rx X + ry Y + rz Z), with state evolution exp(−iH Δt/ℏ). For a constant rate vector this is one rotation around its normalized axis, not a sequence of three noncommuting gates. Control updates are approximately 30 Hz, elapsed time is capped at 100 ms per update, and hidden tabs pause. This is live control-rate simulation, not a deterministic render or audio-rate quantum computation.
- **Quantum depth:** scales the Bloch-coordinate mapping (Z oscillator blend, X cutoff, Y detune and stereo pan). Disable quantum modulation to isolate conventional synthesis. The mapping is invariant under global phase, to floating-point tolerance.
- **Sound design:** two waveforms, oscillator B detune, sine FM of oscillator A (ratio and deviation depth), and parallel dry/soft-clipped drive before the filter. ADSR settings are latched per note except release, which is read at note-off. Twelve voices including releasing tails are bounded; the master compressor is not a calibrated SPL limiter.
- **MIDI:** click Enable MIDI to request access without SysEx. All connected inputs are admitted; note-on/off, velocity, CC64 sustain, CC1 quantum depth, CC7 master, CC74 cutoff, CC120 immediate channel silence and CC123 channel note release are supported. CC1/7/74 are global mappings. Disabling, disconnection, window blur, hidden tabs and Panic protect against stuck notes. MIDI availability depends on browser permission and a supported secure context. Mouse and QWERTY operation do not require MIDI. Pitch bend and other controllers are not implemented.
- **Presets:** loading a factory patch clears held notes and resets the qubit; the default First Sound patch retains the original sound. The visible keyboard stays near the top of larger viewports. The Bloch sphere supports pointer dragging, with rotation buttons as an accessible alternative.
- **Boundary:** all synthesis is local and live. No physical quantum hardware, quantum advantage, cross-runtime PCM identity or recording/export is claimed. Factory patches are not recorded performance receipts.

Run `bun test tests/synth.test.js` for pure quantum/MIDI and mocked audio lifecycle checks. No application dependency or build step is required. Browser and physical MIDI qualification remain separate from these tests.

## SYNTH-003 — The Third State

The root instrument retains SYNTH-002's qubit engine and adds an independent three-complex-amplitude pure qutrit state. Choose Qutrit in the state engine selector or load Qutrit Acid, Gell-Mann Prism or Ternary Machine. Switching dimensions silences notes, stops motion and preserves the independent state of each engine; loading a preset resets the selected state.

- **SU(3):** eight conventional Gell-Mann generators with exact elementary rotations U = exp(−i θ λ/2). Continuous evolution uses the **one selected generator**, at θ = 2π rate Δt, rather than falsely presenting a sequence of noncommuting operations as a combined Hamiltonian. X₃ cyclic shift, Z₃ phase, F₃ discrete Fourier transform and its inverse are available as unitary gates.
- **Measurement:** computational or Fourier basis, seeded Born-rule sampling and collapse into the corresponding eigenstate. The triangle shows computational populations, not a complete generalized Bloch sphere; complex amplitudes and all eight expectation values are displayed separately.
- **Sound:** three oscillator gains are (1−d+dP₀, dP₁, dP₂), where d is quantum depth; disabling quantum modulation restores oscillator A. λ1 and λ2 expectations control cutoff and stereo/B detune, λ5 controls C detune. The same global-phase-invariant observables drive audio. The third oscillator exists only in qutrit mode; voice limit remains twelve including tails. Existing qubit mapping is unchanged.
- **MIDI learn:** enable MIDI, choose a parameter, click Learn Next CC, move a knob. Bindings are scoped to input ID, MIDI channel and controller; a learned controller overrides default CC1/7/74 for that source. CC64/120/123 remain reserved. Mappings are session-only, can be cleared, and survive a MIDI disable/re-enable in the same page.
- **Boundary:** classical pure-state simulation, not quantum hardware, mixed-state dynamics, audio-rate evolution or deterministic audio export. No new runtime dependency.

Run `vnu index.html`, `vnu --css style.css`, and `bun test tests/synth.test.js`. VNU local-file CSP informational diagnostics should be distinguished from browser failures. Real audio and hardware MIDI qualification are separate from pure and mocked tests.

## SYNTH-004 — Spooky Action

The third engine simulates a two-qubit pure state with four complex amplitudes in computational order 00, 01, 10, 11. Prepare any Bell state, apply local X/Y/Z/H or CNOT (A controls B), CZ and SWAP. Elementary Pauli-product evolution uses exp(−i θ P/2), θ = 2π rate Δt. Joint and subsystem projective measurement supports X and Z bases. The view shows joint probabilities, complex amplitudes, XX/YY/ZZ expectations, marginal Bloch vectors and pure-state bipartite von Neumann entropy in bits; the API exposes reduced density matrices as 2×2 arrays of [real, imaginary] pairs.

The four oscillator gains are (1−d+dP00, dP01, dP10, dP11); XX modulates cutoff, YY stereo/B detune, ZZ C detune, entropy adds up to 50 cents to D detune. This is a declared creative mapping, not an experimental test of nonlocality. Quantum bypass restores oscillator A, and the twelve-voice limit includes tails. D exists only in pair mode. Each state engine is independent; switching silences voices and stops evolution. Bell Cathedral, Spooky Action and Singlet Machine are new factory patches. No hardware quantum computation, audio-rate simulation or deterministic audio capture is claimed.

### Controller profiles

Save/load MIDI JSON provides explicit offline persistence; imports validate atomically (2 MiB, 512 bindings, known targets, unique source keys, no reserved CC64/120/123). Device IDs are browser-specific; use the factory profile on a new connected input. The owner-derived MK-425C profile applies to the selected input on channel 1: CC73 depth, CC72 cutoff, CC91 resonance, CC1 volume, CC93 detuneC, CC71 fmIndex, CC5 fmRatio, CC84 drive. Individual binding removal is supported. Soft takeover is optional: once a knob approaches or crosses the parameter value it stays engaged through range-step rounding. A manual edit or another controller changing that parameter requires pickup again; loading a patch or profile and toggling takeover reset pickup. Pitch bend is per input/channel, ±2 semitones including release tails. Wheel position remains synchronized while the tab is hidden, without enabling hidden-tab playback.

## SYNTH-005 — The Industrial Machine

The three mathematical engines and their existing modulation mappings remain unchanged. The root live instrument adds a fixed eight-harmonic additive oscillator A option, seeded looping noise, ring modulation at the existing FM modulator frequency, low/high/band-pass and notch filters, modulated-delay chorus, bounded feedback delay, generated convolution reverb, and amplitude quantization (31 levels, not sample-rate reduction). Effects default to dry/off. Panic silences the output gate until a new note; internal effects may retain a residual tail.

Three independent modulation routes add classical sine LFO or quantum observables (X/Y/Z, or pair entropy) to cutoff, pan, drive or FM depth. Quantum bypass disables the quantum sources but not classical modulation. Routes are bounded and combined without modifying base slider values. The arpeggiator uses held notes, up/down/bounce/played order, one/two octaves and live eighth-note steps at 40–240 BPM. It skips missed steps rather than generating a catch-up burst; this is not a sample-accurate sequencer or MIDI clock slave.

Save/load patch JSON preserves synthesis/routing controls, current pure states of all three engines, measurement choices and seed. Loading stops voices and restarts the seed and LFO; it is not a performance replay and does not embed MIDI profiles. Imports are bounded to 64 KiB and validated before applying.

Live recording taps post-master/post-panic-gate stereo PCM via ScriptProcessorNode (deprecated browser API retained for direct-file compatibility), up to 30 seconds at the context sample rate, 8–192 kHz. Stop/Save exports stereo PCM16 WAV; reaching the limit or hiding the tab stops capture and retains the take for explicit download. No network, microphone, deterministic audio identity or sample-accurate replay is claimed. Hardware/browser recording qualification is separate from automated tests.

Industrial Forge, Rust Cathedral and Machine Clock are new factory patches. Existing presets default to the original synthesis settings.

## SYNTH-006 — The Generative Engine

Hold a note (try D4) or chord with Generative mode enabled. The existing arpeggiator is mutually exclusive; both share its tempo and gate. Three independent seeded state streams operate at configurable 1–8 steps per beat. A evolves a qubit with Y rotation and samples its computational probabilities for bass intervals. B evolves a qutrit with alternating λ5/λ1 rotations and samples computational probabilities for scale degrees; phrase index changes the degree offset and octave. C evolves a separate pair with XX and IY rotations then measures in the joint Z basis; outcomes 00/01/10/11 select kick/hat/snare/tom. Each lane has a signed rotation rate. Density gates events using the lane's own seeded stream. The pure logical step API is repeatable for the same seed, configuration and admitted input sequence; playback timing, browser scheduling and captured audio are not deterministic.

Independent streams are separate from the live synth state: they do not collapse or modify the existing state engine, and continue to generate when the live timbre quantum-modulation checkbox is off. Lane readouts distinguish an allocator refusal from a scheduled event. Percussion is synthesized locally, with transient sources sharing the 12-voice allocation. The absolute grid emits at most one event per lane per animation frame, counts missed ticks and does not replay them; only admitted events advance logical state. Releasing all roots, panic, changing the generator controls or tempo, and mode/preset transitions restart streams. No new events without held notes; existing release tails may decay. The optional generative member in spectral.patch.v1 stores settings; old patches without that member load with generation disabled. PRNG cursor and live transport are not serialized. Factory instruments: Singularity, Lattice Dreams and Entropy Factory. No external dependencies or physical quantum randomness.

## SYNTH-007 — The Emergent Composer

The finite composition workstation is separate from the existing live generative instrument. Choose root MIDI note (62 = D4), 4/8/16 bars in 4/4, scale-degree progression, motif variation and accent probability. It uses the existing generator configuration and tempo/gate. Four arrangement sections (intro, verse, chorus, breakdown) shape rhythmic density and velocity; the first-bar melody motif is recalled with seeded variation in the chorus, with scale-derived chord voicings on chorus downbeats. Each lane retains independent simulated quantum streams. A frozen plan contains integer ticks at 840 PPQN, arrangement metadata, motif and note events. Build again after edits. Export JSON, or import and verify the entire plan against exact seeded reconstruction (field order is immaterial, 2 MiB cap). The same logical input yields the same plan in the tested environment; no cross-engine floating-point identity claim.

Dedicated composition mixer: independent bass/melody waveforms and ADSR, percussion attack/decay/release, volume/pan/mute/solo. The composition preview and offline PCM16 stereo WAV stems use a separate bounded sample renderer (22,050 Hz, same full length for every stem, half-second tail, maximum 97 seconds). They do not include the shared live industrial effects or live quantum timbre mapping. Percussion is generated from deterministic seeded noise and pitched decays; rendered audio is not asserted bit-identical across browser engines. Preview uses the existing Web Audio context after the live master; the live branch is muted during preview, and its own mixer controls level. PCM16 export and preview clip only at the output boundary; stems use fixed gain rather than independent peak normalization. Panic/hidden-tab/playing a live note stops preview. Format-1 SMF export has conductor tempo/time-signature plus bass, melody/harmony and channel-10 percussion tracks, mixer CC7/10 and approximate General MIDI programs; no embedded effects or ADSR. Muted/non-solo lanes export silent stems and no MIDI notes. Save each stem individually or the full mix. Patch JSON gains optional composer settings; prior patches remain valid and default composer settings on load. No live transport or playback cursor is serialized.

## SYNTH-008 — The Musical Invariant

The isolated [research laboratory](research/README.md) checks exact paired symbolic invariants, native MIDI correspondence, WAV stem reconstruction and SHA-256 bundle integrity. It is not loaded by the instrument. Its outputs are development-only, not prospective AIPAP results.

## SYNTH-009 — The Quantum Workstation

Final integration for the v3.0.0 release candidate. Sticky performance shortcuts jump to existing panels without remounting the controls; panic remains accessible from the playing surface. The composer displays a labelled bar strip. SAVE SESSION JSON stores the patch, keyboard octave, soft takeover, optional MIDI mappings and optional frozen composition; loading validates each part before applying it and restarts clocks/seeds. No autoplay, automatic storage, MIDI permission, recorded PCM, held notes or PRNG cursor is serialized. An omitted MIDI profile leaves existing mappings intact. Session imports/exports are capped at 4 MiB; old patch and MIDI formats remain unchanged.

PRODUCTION ZIP exports the six native composition/MIDI/WAV artifacts in a stored ZIP with fixed metadata and CRC32, without new dependencies or multiple automatic downloads. Extract locally and inspect using research/lab.js. The archive is not a signed custody bundle, and audio is not asserted bit-identical across engines. See [Getting started](GETTING_STARTED.md) and [release qualification](RELEASE-v3.0.0.md).

## Reproducibility

SPECTRAL prioritizes:

- hard separation between cross-runtime deterministic, runtime-bound replay, and explicitly non-deterministic creative synthesis;
- inspectable data-to-sound mappings;
- canonical hashes and provenance manifests;
- versioned engines and render contracts;
- reproducible PCM/WAV artifacts;
- clear separation between source artifacts and creative derivatives;
- explicit scientific and symbolic claim boundaries.

When citing or archiving a generated artifact, retain its application version, engine version, normalized parameters, source hash, recipe or manifest, contract hash, determinism mode, and runtime fingerprint whenever that mode requires one.

## Research scope and claim boundary

Terms such as *E8-inspired*, *Coxeter-inspired*, *triality*, *qutrit*, *Bell-state*, and *quantum-error-correction-style* describe mathematical, computational, or symbolic structures used by individual mappings.

Unless a specific experiment supplies and validates a separate physical method, these terms do **not** claim that generated audio performs physical quantum computation, exactly represents the complete E8 Lie group, proves a biomedical or cosmological hypothesis, or provides empirical evidence for a physical theory.

The SMBH application sonifies a curved optical black-hole analogue and a separately labelled Kerr fit. It does **not** simulate a merger, a gravitational-wave detector, laser gain dynamics, or the complete electromagnetic experiment. The E8 Geometry Studio uses E8 as a control and composition geometry; its audio is not presented as a physical E8 measurement.

The QEC Sonification Laboratory sonifies deterministic classical QEC models or supplied event datasets. Its render-bound observation protocol does **not** perform physical quantum measurement, state tomography, quantum-hardware access, or fault-tolerance validation.

## Publications and datasets

### Spectral Algebraics

[![DOI: 10.5281/zenodo.21308248](https://zenodo.org/badge/DOI/10.5281/zenodo.21308248.svg)](https://doi.org/10.5281/zenodo.21308248)

The primary publication dataset for the E8-inspired audible-geometry, signal-synthesis, spectral-analysis, and 3D-visualization work.

> Slade, T. (2026). *Spectral Algebraics: Audible Geometry via E8-Inspired Signal Synthesis and 3D Visualization* [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.21308248

The repository includes the paper as [spectral_algebraics.pdf](spectral_algebraics.pdf), together with related code, presets, analysis material, and demonstration artifacts.

### Collective Modes and Receipt-Bound Sonification

The [SONIFICATION](SONIFICATION/) materials accompany the following archived versions:

[![DOI: v1.2](https://zenodo.org/badge/DOI/10.5281/zenodo.21293821.svg)](https://doi.org/10.5281/zenodo.21293821)

> Slade, T. (2026). *Collective Modes, Stable Supports, and Observation-Dark Subspaces in Deterministic Information Lattices: Graph Dynamics and a Reproducible Protocol for Receipt-Bound Sonification* (Version v1.2). Zenodo. https://doi.org/10.5281/zenodo.21293821

[![DOI: v1.0](https://zenodo.org/badge/DOI/10.5281/zenodo.21292906.svg)](https://doi.org/10.5281/zenodo.21292906)

> Slade, T. (2026). *Collective Modes, Stable Supports, and Observation-Dark Subspaces in Deterministic Information Lattices: Graph Dynamics and a Reproducible Protocol for Receipt-Bound Sonification* (Version v1.0). Zenodo. https://doi.org/10.5281/zenodo.21292906

For new citations, prefer **v1.2** unless reproducing or discussing the earlier v1.0 release specifically.

## BibTeX

```bibtex
@dataset{slade_spectral_algebraics_2026,
  author    = {Slade, Trent},
  title     = {Spectral Algebraics: Audible Geometry via E8-Inspired Signal Synthesis and 3D Visualization},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.21308248},
  url       = {https://doi.org/10.5281/zenodo.21308248}
}

@misc{slade_collective_modes_v12_2026,
  author    = {Slade, Trent},
  title     = {Collective Modes, Stable Supports, and Observation-Dark Subspaces in Deterministic Information Lattices: Graph Dynamics and a Reproducible Protocol for Receipt-Bound Sonification},
  year      = {2026},
  version   = {v1.2},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.21293821},
  url       = {https://doi.org/10.5281/zenodo.21293821}
}

@misc{slade_collective_modes_v10_2026,
  author    = {Slade, Trent},
  title     = {Collective Modes, Stable Supports, and Observation-Dark Subspaces in Deterministic Information Lattices: Graph Dynamics and a Reproducible Protocol for Receipt-Bound Sonification},
  year      = {2026},
  version   = {v1.0},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.21292906},
  url       = {https://doi.org/10.5281/zenodo.21292906}
}
```

## Applications

Potential uses include scientific and engineering data sonification, accessibility-oriented data representation, deterministic source-stem generation, anomaly exploration, QEC-style event-stream monitoring, mathematical and curved-space education, audible-geometry composition, generative-audio research, provenance-aware creative production, installations, laboratory instruments, embedded systems, and physical devices.

## Creator

**Trent Slade**  
QSOL-IMC 
ORCID: [0009-0002-4515-9237](https://orcid.org/0009-0002-4515-9237)

## License

SPECTRAL is licensed under the [MIT License](LICENSE). It may be used, copied, modified, merged, published, distributed, sublicensed, sold, commercialized, and incorporated into software or physical systems, provided the copyright and permission notices are retained.

## Status

SPECTRAL is active experimental research software. Interfaces, engines, schemas, presets, and research claims may evolve. For archival work, use the cited Zenodo records and retain the exact versions and provenance artifacts associated with each render.

## SYNTH-010 — The Glitch Lab

A separate [glitch.html](glitch.html) instrument inspired by MOS SID $D418 volume-register digi playback. Three voices, shared four-bit mixer register, simplified 6581/8580 offset comparison, manual register steps, synthetic or local PCM16 sample writer, MIDI, patch files and a 30-second WAV recorder. No imported emulator code, ROMs or samples; not chip-accurate. Main workstation runtime remains unchanged. See [GLITCH.md](GLITCH.md).
