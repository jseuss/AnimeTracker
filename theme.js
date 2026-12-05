// theme.js
// Light mode / dark mode for every page. Dark is the default.
//
// Loaded in the <head> of every page, BEFORE the page is drawn. That way the saved
// choice is applied first, and a light-mode user never sees a dark flash (or the other way round).
//
// How it works:
//   - style.css has all colours as variables: dark values by default,
//     light values when <html> has data-theme="light".
//   - This file sets or removes that data-theme, and remembers your choice in
//     localStorage (a small storage space in the browser that survives closing the tab).

const THEME_KEY = "animetracker-theme";     // the name the choice is saved under

// "light" → put data-theme="light" on <html>. Anything else → dark (remove it).
// document.documentElement = the <html> element. dataset.theme = its data-theme attribute.
function applyTheme(theme) {
    if (theme === "light") {
        document.documentElement.dataset.theme = "light";
    } else {
        delete document.documentElement.dataset.theme;
    }
}

function currentTheme() {
    return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

// Runs RIGHT AWAY (this file is in <head>): use the saved choice. Nothing saved yet → dark.
applyTheme(localStorage.getItem(THEME_KEY));

// The button in the page header (#header-actions). It shows the mode you'd switch TO:
// ☀ in dark mode (→ light), ☾ in light mode (→ dark).
// "\uFE0E" after the symbol asks for the plain text version, not a colourful emoji.
function updateThemeButton(button) {
    const isLight = currentTheme() === "light";
    button.textContent = isLight ? "☾\uFE0E" : "☀\uFE0E";
    const label = isLight ? "Switch to dark mode" : "Switch to light mode";
    button.setAttribute("aria-label", label);    // what a screen reader says
    button.title = label;                        // hover text
}

// The button can only be added once the page's <body> exists, so wait for it.
// DOMContentLoaded = "the HTML has been read, every element is there".
document.addEventListener("DOMContentLoaded", function() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-toggle";
    updateThemeButton(button);

    button.addEventListener("click", function() {
        const next = currentTheme() === "light" ? "dark" : "light";
        applyTheme(next);
        localStorage.setItem(THEME_KEY, next);   // remember it for every page and next visit
        updateThemeButton(button);
    });

    // In the header, at the end of the buttons on the right. (No header? Then at the end of the page.)
    const spot = document.getElementById("header-actions") || document.body;
    spot.appendChild(button);
});
