# SYNTH-010 — THE GLITCH LAB

Open glitch.html directly in a modern Web Audio browser. It uses the unchanged
shared style.css plus glitch.css and its own js/glitch.js. The quantum
workstation does not load any of this DSP or state. No dependencies, network,
ROMs, emulator code or preloaded samples.

## The mechanism

Inspired by the MOS 6581 volume-register trick: the low nibble of $D418
scales a mixer with an offset. Writing 0–15 can therefore generate audible
steps even with the carrier voices silent. Rapid writes yield a 4-bit digi.
The later 8580 has a much smaller offset. See the historical C=Hacking #20
"The C64 Digi" (Harbron / Harsfalvi / Judd) and C64-Wiki MOS 6581.
The implementation here is original and uses an illustrative linear model:

    y = (carrier + offset_strength * model_offset) * register / 15

Model offsets .65 and .025 are creative constants, not calibrated voltages.
A first-order 20 Hz DC blocker removes sustained DC. Output is bounded.
Hybrid mode deliberately multiplies all carrier voices by the same
time-varying register; digi-only removes the carrier. This is not simply a
bitcrusher, and it is not a chip emulator. No cycle timing, SID nonlinear
DAC, physical filter, ADSR bug or combined-waveform accuracy is asserted.

## Play

- Choose Three Voices, D418 Digi, 6581 Hybrid, Broken Register, 8580
  Comparison or Sample DAC. Z–M / Q–U, mouse/touch or physical MIDI.
- Three shared-register voices; oldest or releasing voice stolen at capacity.
  The newest note drives the writer. A surviving held note may restart it.
- In synth mode the manual register changes gain and the DC step. In digi or
  hybrid mode automatic writes override it while a note drives the writer.
  STEP REGISTER toggles 0/15 without a carrier. Output may click intentionally.
- Set writer rate 1–16 kHz (limited by audio context sample rate), offset,
  seeded jitter, waveform, pulse width, ADSR and carrier lowpass.
- Enable MIDI explicitly; default CC1 offset, CC7 volume, CC74 cutoff.
  Learn is per port/channel/CC, with sustain, pitch bend ±2 semitones,
  CC120/123, disconnect and panic. Mappings are session-only.
- Import local PCM16 mono/stereo 8–96 kHz WAV up to 10 s / 16 MiB. Downmix to
  mono; nearest-sample rate conversion is intentionally crude. C4 plays at
  original pitch, other notes transpose. At sample end the writer holds
  midpoint until retrigger; release stops the voice. No sample embedded in
  patch. The WAV recorder captures up to 30 s, mono duplicated into stereo.
- Save/load spectral.glitch.v1 settings and keyboard octave. Escape, panic,
  window blur and hidden tab silence playback; hidden tab ends recording.

Web Audio uses ScriptProcessorNode for direct-file compatibility, a deprecated
main-thread API; glitches under load are possible but not part of the intentional
model. The seeded DSP is repeatable for the same admitted input sequence and
runtime; real MIDI/browser scheduling and cross-engine PCM identity are not
guaranteed. MIDI access depends on browser permissions.

## Verify

    bun test tests/glitch.test.js
    vnu glitch.html
    vnu --css glitch.css

Owner browser and physical controller checks are separate from unit/mock tests.
No research or existing workstation format is changed.
