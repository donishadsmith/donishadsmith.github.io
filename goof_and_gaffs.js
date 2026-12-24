const GOOFS_AND_GAFFS = document.getElementById("goofs_and_gaffs");
const THEME_TOGGLES = document.querySelectorAll("button.theme_toggle");

THEME_TOGGLES.forEach((button) => {
  button.addEventListener("click", () => {
    let size = parseInt(getComputedStyle(GOOFS_AND_GAFFS).fontSize, 10);
  
    if (size < 150) {
      size += 20;
      GOOFS_AND_GAFFS.style.fontSize = size + "px";
    }
  });
});