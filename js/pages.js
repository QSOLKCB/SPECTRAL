/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";
  if (!["http:", "https:"].includes(location.protocol)) return;

  // Some Pages responses were HTTP 200 with no body. A load event alone
  // cannot distinguish one of those from a working stylesheet or script.
  const css = document.querySelector('link[rel="stylesheet"]');
  const startup = document.getElementById("startup");
  const hasStyles = () => Boolean(css.sheet?.cssRules.length);
  function retry(path, ready, insert) {
    if (ready()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const fail = () => reject(new Error(path));
      insert(path + "?retry=1", () => ready() ? resolve() : fail(), fail);
    });
  }
  function script(path, ready) {
    return retry(path, ready, (src, loaded, failed) => {
      const tag = document.createElement("script");
      tag.onload = loaded;
      tag.onerror = failed;
      tag.src = src;
      document.head.append(tag);
    });
  }

  retry("style.css", hasStyles, (href, loaded, failed) => {
    css.onload = loaded;
    css.onerror = failed;
    css.href = href;
  }).catch(() => {
    const warning = document.createElement("p");
    warning.setAttribute("role", "alert");
    warning.textContent = "Stylesheet unavailable. Reload the page to restore the keyboard layout.";
    document.body.prepend(warning);
  });

  // The real keyboard replaces the startup notice. Never initialise twice
  // or overwrite a failed mathematical self-test with a delivery error.
  if (!startup || document.getElementById("tests").textContent !== "Mathematics: pending") return;
  async function recover() {
    const missingDependency = !globalThis.SpectralPair || !globalThis.SpectralAudio;
    if (!missingDependency && globalThis.SpectralWorkstation) return;
    startup.textContent = "Retrying missing workstation files…";
    await Promise.all([
      script("js/quantum.js", () => globalThis.SpectralPair),
      script("js/audio.js", () => globalThis.SpectralAudio)
    ]);
    // app.js captures the engines at evaluation time, so reload it last.
    await script("js/app.js", () => !document.getElementById("startup"));
  }
  recover().catch(error => {
    startup.textContent = "Could not load " + error.message + ". Reload or open the offline copy.";
    const tests = document.getElementById("tests");
    if (tests.textContent === "Mathematics: pending") tests.textContent = "Mathematics: not run";
  });
})();
