// ===============================
// Portfolio Website Script
// Pritom Kumar Sen Anom
// Version 1.0
// ===============================

const root = document.documentElement;

const themeToggle = document.getElementById("themeToggle");
const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
const toTop = document.getElementById("toTop");

// ===============================
// THEME
// ===============================

// Default = Dark Mode
let storedTheme = null;
try {
    storedTheme = localStorage.getItem("theme");
} catch (e) {
    // Storage can be blocked (some in-app browsers, private modes): fall back to dark.
}

if (storedTheme !== "light") root.dataset.theme = "dark";

function syncThemeButton() {
    themeToggle.setAttribute("aria-pressed", root.dataset.theme === "dark" ? "true" : "false");
}

function saveTheme(value) {
    try {
        localStorage.setItem("theme", value);
    } catch (e) {
        // Ignore: the theme still switches, it just won't be remembered.
    }
}

syncThemeButton();

// Toggle Theme
themeToggle.addEventListener("click", () => {

    if (root.dataset.theme === "dark") {

        delete root.dataset.theme;
        saveTheme("light");

    } else {

        root.dataset.theme = "dark";
        saveTheme("dark");

    }

    syncThemeButton();

});

// ===============================
// MOBILE MENU
// ===============================

function setMenu(open) {
    nav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
}

menuToggle.addEventListener("click", () => {

    setMenu(!nav.classList.contains("open"));

});

// Close menu after clicking a link
nav.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", () => {

        setMenu(false);

    });

});

// Escape closes the menu and returns focus to its button
document.addEventListener("keydown", (e) => {

    if (e.key === "Escape" && nav.classList.contains("open")) {
        setMenu(false);
        menuToggle.focus();
    }

});

// ===============================
// SCROLL SPY
// ===============================

const sections = document.querySelectorAll("section[id]");
const navLinks = nav.querySelectorAll("a");

function scrollSpy() {

    const scrollPosition = window.scrollY + 110;

    sections.forEach(section => {

        const top = section.offsetTop;
        const bottom = top + section.offsetHeight;
        const id = section.getAttribute("id");

        if (scrollPosition >= top && scrollPosition < bottom) {

            navLinks.forEach(link => {

                link.classList.toggle(
                    "active",
                    link.getAttribute("href") === "#" + id
                );

            });

        }

    });

    // Back To Top Button
    if (window.scrollY > 450) {

        toTop.classList.add("show");

    } else {

        toTop.classList.remove("show");

    }

}

window.addEventListener("scroll", scrollSpy, {
    passive: true
});

scrollSpy();

// ===============================
// BACK TO TOP CLICK
// ===============================

toTop.addEventListener("click", (e) => {

    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });

});

// ===============================
// SMOOTH PAGE LOAD
// ===============================

window.addEventListener("load", () => {

    document.body.classList.add("loaded");

});

// ===============================
// FOOTER YEAR
// ===============================

const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ===============================
// RESUME BUTTON
// Shown only when resume.pdf exists in the repo, so it can never be a dead link.
// ===============================

const resumeBtn = document.getElementById("resumeBtn");
if (resumeBtn) {
    fetch("resume.pdf", { method: "HEAD" })
        .then((res) => { if (!res.ok) resumeBtn.hidden = true; })
        .catch(() => { resumeBtn.hidden = true; });
}

// ===============================
// LAST UPDATED
// Date of the newest commit in this repo, read from the public GitHub API.
// ===============================

const lastUpdatedEl = document.getElementById("lastUpdated");
if (lastUpdatedEl) {
    fetch("https://api.github.com/repos/Anom-27/Anom-27.github.io/commits?per_page=1")
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("github"))))
        .then((commits) => {
            const date = new Date(commits[0].commit.committer.date);
            lastUpdatedEl.textContent = "Last updated " + date.toLocaleDateString("en-GB", {
                day: "numeric", month: "short", year: "numeric"
            });
            lastUpdatedEl.hidden = false;
        })
        .catch(() => { /* rate-limited or offline: simply don't show it */ });
}

// ===============================
// LIVE CP STATS
// ===============================
//
// Each stat row is filled from a public API. If a value can't be fetched:
//   1. a static fallback typed into the card is used (data-fb-rating="1200",
//      data-fb-maxrating, data-fb-contests, data-fb-solved), otherwise
//   2. the row is hidden, so the page never shows "N/A".

const MISSING = [undefined, null, "", "N/A"];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fallbackKey(field) {
    return "fb" + field.charAt(0).toUpperCase() + field.slice(1);
}

// Returns true when `value` came from the live API.
function setStat(card, field, value, isLive = true) {
    const el = card.querySelector('[data-field="' + field + '"]');
    if (!el) return false;

    const row = el.closest(".cp-detail-row");
    const hasValue = !MISSING.includes(value);
    const shown = hasValue ? value : card.dataset[fallbackKey(field)];

    if (shown === undefined) {
        if (row) row.hidden = true;
        return false;
    }

    el.textContent = shown;
    if (row) row.hidden = false;
    if (hasValue && isLive) card.dataset.live = "1";
    return hasValue && isLive;
}

// Footer line: only claim "Updated" when something really came from the API.
function finishCard(card, platformName) {
    const el = card.querySelector('[data-field="updated"]');
    if (!el) return;

    if (card.dataset.live === "1") {
        const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
        const asOf = card.dataset.solvedAsof;
        el.textContent = "Updated: " + today + " · " +
            (asOf ? "Solved count as of " + asOf : "Keep solving, keep improving.");
    } else {
        el.textContent = "Open the " + platformName + " profile for the latest figures.";
    }
}

// Codeforces allows about one request every two seconds, so calls are spaced
// out and a "call limit exceeded" answer is retried once.
async function cfGet(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(url);
        const data = await res.json();
        if (data.status === "OK") return data.result;
        if (!/limit/i.test(data.comment || "")) break;
        await sleep(2100);
    }
    throw new Error("codeforces request failed");
}

// Rating over time. Plain SVG, no library. The y-axis runs from the lowest to the
// highest rating (not from zero), and the caption states those numbers.
function renderRatingChart(card, history) {
    const box = card.querySelector('[data-field="chart"]');
    if (!box || history.length < 2) return;

    const ratings = history.map((h) => h.newRating);
    const min = Math.min(...ratings);
    const max = Math.max(...ratings);
    const span = Math.max(max - min, 1);
    const pad = 10; // percent kept free above and below the line

    const pts = ratings.map((r, i) => [
        (i / (ratings.length - 1)) * 100,
        pad + ((max - r) / span) * (100 - 2 * pad)
    ]);
    const line = pts.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join(" ");
    const [lastX, lastY] = pts[pts.length - 1];

    const fmt = (seconds) => new Date(seconds * 1000).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
    const latest = ratings[ratings.length - 1];
    const summary = "Codeforces rating over " + ratings.length + " contests: peak " + max +
        ", lowest " + min + ", latest " + latest + ".";

    box.innerHTML =
        '<div class="cp-chart-plot" role="img" aria-label="' + summary + '">' +
            '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
                '<line class="cp-chart-grid" x1="0" y1="' + pad + '" x2="100" y2="' + pad + '" vector-effect="non-scaling-stroke"/>' +
                '<line class="cp-chart-grid" x1="0" y1="' + (100 - pad) + '" x2="100" y2="' + (100 - pad) + '" vector-effect="non-scaling-stroke"/>' +
                '<polygon class="cp-chart-area" points="0,100 ' + line + ' 100,100"/>' +
                '<polyline class="cp-chart-line" points="' + line + '" vector-effect="non-scaling-stroke"/>' +
            '</svg>' +
            '<span class="cp-chart-dot" style="left:' + lastX.toFixed(2) + '%;top:' + lastY.toFixed(2) + '%"></span>' +
        '</div>' +
        '<div class="cp-chart-axis"><span>' + fmt(history[0].ratingUpdateTimeSeconds) + '</span>' +
        '<span>' + fmt(history[history.length - 1].ratingUpdateTimeSeconds) + '</span></div>' +
        '<p class="cp-chart-caption">Rating over ' + ratings.length + ' contests: peak ' + max +
        ', lowest ' + min + ', latest ' + latest + '.</p>';
    box.hidden = false;
}

async function loadCodeforces(card, handle) {
    // Solved count: the profile page shows more solves (private groups, gyms) than the
    // public API returns, so the profile figure is typed into data-solved-base and its
    // date into data-solved-asof. Update both when you want to refresh it.
    const base = Number(card.dataset.solvedBase);
    setStat(card, "solved", Number.isFinite(base) ? base : null, false);

    try {
        const [user] = await cfGet("https://codeforces.com/api/user.info?handles=" + encodeURIComponent(handle));
        setStat(card, "rating", user.rating ?? "Unrated");
        setStat(card, "maxrating", user.maxRating);
        setStat(card, "friends", user.friendOfCount);
    } catch (err) {
        setStat(card, "rating", null);
        setStat(card, "maxrating", null);
        setStat(card, "friends", null);
    }

    await sleep(2100); // stay under the API's one-request-per-two-seconds limit

    try {
        const history = await cfGet("https://codeforces.com/api/user.rating?handle=" + encodeURIComponent(handle));
        setStat(card, "contests", history.length);
        renderRatingChart(card, history);
    } catch (err) {
        setStat(card, "contests", null);
    }

    finishCard(card, "Codeforces");
}

async function loadAtcoder(card, handle) {
    try {
        const res = await fetch("https://atcoder.jp/users/" + encodeURIComponent(handle) + "/history/json");
        if (!res.ok) throw new Error("atc error");
        const history = await res.json();
        if (!Array.isArray(history) || history.length === 0) throw new Error("no history");
        const last = history[history.length - 1];
        setStat(card, "rating", last.NewRating);
        setStat(card, "maxrating", Math.max(...history.map((h) => h.NewRating)));
        setStat(card, "contests", history.length);
    } catch (err) {
        setStat(card, "rating", null);
        setStat(card, "maxrating", null);
        setStat(card, "contests", null);
    }

    try {
        const res = await fetch("https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=" + encodeURIComponent(handle));
        const data = await res.json();
        setStat(card, "solved", data.count);
    } catch (err) {
        setStat(card, "solved", null);
    }

    finishCard(card, "AtCoder");
}

document.querySelectorAll(".cp-detail-card").forEach((card) => {
    const platform = card.dataset.cp;
    const handle = card.dataset.handle;
    if (platform === "codeforces") loadCodeforces(card, handle);
    if (platform === "atcoder") loadAtcoder(card, handle);
});

// Highlights strip reads the same solved figure as the Codeforces card.
const hlSolved = document.getElementById("hlSolved");
const cfCard = document.querySelector('[data-cp="codeforces"]');
if (hlSolved && cfCard) {
    const base = Number(cfCard.dataset.solvedBase);
    if (Number.isFinite(base)) hlSolved.textContent = base + "+";
}

// ===============================
// END
// ===============================
