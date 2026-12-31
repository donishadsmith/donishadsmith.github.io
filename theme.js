const LIGHT_THEME = document.getElementById("light_theme");
const SAVED_THEME = localStorage.getItem("theme");
const SECRET_TOGGLE = document.getElementById("secret_toggle");

function apply_theme(theme) {
    LIGHT_THEME.media = theme === "light" ? "all": "not all";
} 

function process_click() {
    const current_theme = getComputedStyle(document.documentElement).colorScheme;
    const new_theme = current_theme === "dark" ? "light": "dark";

    apply_theme(new_theme);

    localStorage.setItem("theme", new_theme);
}

if (SAVED_THEME) {
    apply_theme(SAVED_THEME);
}

REAL_TOGGLE.addEventListener("click", () => {
    process_click()
});

SECRET_TOGGLE.addEventListener("click", () => {
    process_click()
});
