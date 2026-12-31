// only those that persist get the toggle
const GOOFS_AND_GAFFS = document.getElementById("goofs_and_gaffs");
const REAL_TOGGLE = document.getElementById("real_toggle");
const OPACITY = [0, 20, 40, 60, 75, 85, 100];

let goof_count = Number(localStorage.getItem("goof_count")) || 0;
let current_opacity = OPACITY[goof_count];

function show_goof() {
  current_opacity = OPACITY[goof_count] / 100;
  REAL_TOGGLE.style.opacity = current_opacity;
  REAL_TOGGLE.disabled = OPACITY[goof_count] === 0;

  GOOFS_AND_GAFFS.style.fontSize = `min(${Math.min(40 + 20 * goof_count, 150)}px, 20vw)`;
  GOOFS_AND_GAFFS.showModal();

  goof_count = Math.min(goof_count + 1, OPACITY.length - 1);

  localStorage.setItem("goof_count", goof_count);
}

document.querySelectorAll(".theme_toggle").forEach((button) => {
  button.addEventListener("click", show_goof);
});

REAL_TOGGLE.addEventListener("mouseenter", () => {
    if (current_opacity === 0) {
      REAL_TOGGLE.disabled = false;
      REAL_TOGGLE.style.opacity = 1;
    }
});


REAL_TOGGLE.addEventListener("mouseleave", () => {
  REAL_TOGGLE.disabled = current_opacity === 0;
  REAL_TOGGLE.style.opacity = current_opacity;
});
