// Placeholder popup script: in future iterations this will surface advanced
// clipping modes. Keeping the scaffold so the bundler has an entry point.

function init() {
  const radios = document.querySelectorAll<HTMLInputElement>("input[name='captureMode']");
  radios.forEach((radio) => {
    radio.addEventListener("change", () => {
      console.debug("Capture mode changed", radio.value);
    });
  });
}

document.addEventListener("DOMContentLoaded", init);
