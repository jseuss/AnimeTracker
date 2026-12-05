// stats.js
// The Statistics box on the home page (index.html).
//   D1: count how many anime have each status, plus the total.
//   D2: show those counts as ONE bar split into coloured blocks + a legend (plain HTML + CSS, no library).
//   D3: scores: mean score, how many are rated, highest and lowest rated.
//   D4: score distribution: a column chart of how many anime got each score.
//   D5: number of favorites, anime finished per year.
//   + Year dropdown: redo everything for the anime FINISHED in one year (finish_date).
// Loaded after app.js. Its names (statsMessage, loadStats...) must not be used in app.js too.

const statsMessage = document.getElementById("stats-message");
const statsTotal = document.getElementById("stats-total");
const statusChart = document.getElementById("status-chart");
const scoreTiles = document.getElementById("score-tiles");
const scoreDist = document.getElementById("score-dist");
const distChart = document.getElementById("dist-chart");
const yearSelect = document.getElementById("stats-year");
const finishedYears = document.getElementById("finished-years");
const finishedMessage = document.getElementById("finished-message");
const finishedChart = document.getElementById("finished-chart");

// Every anime, loaded ONCE. Picking a year only filters this list, no new Supabase request.
let allEntries = [];

async function loadStats() {
    // Only the columns the statistics need (no covers, no reviews):
    // status (D1/D2), rating (D3/D4), id + title (links), is_favorite + finish_date (D5, years).
    const { data: entries, error } = await supabaseClient
        .from("anime_entries")
        .select("id, title, status, rating, is_favorite, finish_date");

    if (error) {
        statsMessage.textContent = "Couldn't load statistics: " + error.message;
        return;
    }

    if (entries.length === 0) {
        statsMessage.textContent = "No anime yet, so nothing to count.";
        return;
    }

    statsMessage.textContent = "";
    allEntries = entries;

    fillYearDropdown();
    showStats();
}

// The year an anime belongs to = the year of its finish date. "2025-03-14" → "2025".
// No finish date → null (it only counts in "All time").
function finishYear(entry) {
    return entry.finish_date ? entry.finish_date.slice(0, 4) : null;
}

// Adds one option per year that has at least one finish date, newest first.
function fillYearDropdown() {
    // A Set keeps each value once, so 3 anime finished in 2025 give "2025" once.
    const years = new Set();
    allEntries.forEach(function(entry) {
        const year = finishYear(entry);
        if (year) years.add(year);
    });

    // Array.from turns the Set into a list; sort + reverse = newest year first.
    Array.from(years).sort().reverse().forEach(function(year) {
        const option = document.createElement("option");
        option.value = year;
        option.textContent = year;
        yearSelect.appendChild(option);
    });

    // Only "All time"? Then there's nothing to pick yet.
    yearSelect.disabled = years.size === 0;
}

// Draws the whole box for the year in the dropdown ("all" = every anime).
function showStats() {
    const year = yearSelect.value;
    const entries = year === "all"
        ? allEntries
        : allEntries.filter(entry => finishYear(entry) === year);

    const counts = countByStatus(entries);
    showTotal(entries.length, year === "all" ? "Total anime" : "Finished in " + year);
    showStatusChart(counts, entries.length);
    showScores(entries);

    // Finished per year compares the years with each other, so it only makes sense in "All time".
    if (year === "all") {
        showFinishedPerYear();
    } else {
        finishedYears.hidden = true;
    }
}

// Picking another year redraws the box.
yearSelect.addEventListener("change", showStats);

// Turns a list of rows into counts, e.g. { watching: 3, completed: 12, ... }.
// Every status starts at 0, so a status you have none of still shows "0".
function countByStatus(entries) {
    const counts = {};
    for (const status in STATUS_LABELS) {       // watching, completed, plan_to_watch, ...
        counts[status] = 0;
    }

    entries.forEach(function(entry) {
        counts[entry.status] = (counts[entry.status] || 0) + 1;   // add 1 to that status
    });

    return counts;
}

// Builds one tile: <div class="stat-tile ..."><span class="stat-number">10</span><span class="stat-label">Total anime</span></div>
// Used by the Total tile (D1) and the score tiles (D3).
// number = null → no big number, only the label (the Highest rated tile).
function makeStatTile(number, label, extraClass) {
    const tile = document.createElement("div");
    tile.className = "stat-tile " + extraClass;

    if (number !== null) {
        const numberEl = document.createElement("span");
        numberEl.className = "stat-number";
        numberEl.textContent = number;
        tile.appendChild(numberEl);
    }

    const labelEl = document.createElement("span");
    labelEl.className = "stat-label";
    labelEl.textContent = label;

    tile.appendChild(labelEl);
    return tile;
}

// D1: the dark "Total" tile. label = "Total anime", or "Finished in 2025" in a year view.
function showTotal(total, label) {
    const tile = makeStatTile(total, label, "stat-total");
    statsTotal.replaceChildren(tile);           // replace whatever was there (empty the first time)
}

// D2: ONE bar split into coloured blocks (one per status), with a colour legend under it.
// Fixed colour per status, always the same, so a status never changes colour.
// The real colours are CSS variables in style.css (--chart-watching etc.), so they
// switch between their light-mode and dark-mode versions with the theme.
const STATUS_COLORS = {
    watching: "var(--chart-watching)",            // blue
    completed: "var(--chart-completed)",          // orange
    plan_to_watch: "var(--chart-plan_to_watch)",  // aqua
    on_hold: "var(--chart-on_hold)",              // yellow
    dropped: "var(--chart-dropped)"               // pink
};

// A block thinner than this share of the bar (7%) has no room for its number,
// so that number goes in the legend instead.
const MIN_SHARE_FOR_NUMBER = 0.07;

function showStatusChart(counts, total) {
    const bar = document.createElement("div");
    bar.className = "segment-bar";

    const legend = document.createElement("ul");
    legend.className = "chart-legend";

    const spokenParts = [];      // for screen readers: "Watching 1, Completed 8, ..."

    for (const status in STATUS_LABELS) {        // same order as everywhere else on the site
        const count = counts[status];
        const label = STATUS_LABELS[status];
        const share = count / total;             // e.g. 8 / 10 = 0.8
        const percent = Math.round(share * 100); // 80
        // Does this block show its number? Only if it exists and is wide enough.
        const numberInBlock = count > 0 && share >= MIN_SHARE_FOR_NUMBER;

        spokenParts.push(label + " " + count);

        // The block. A status with 0 anime gets no block at all.
        if (count > 0) {
            const block = document.createElement("div");
            block.className = "segment";
            block.style.backgroundColor = STATUS_COLORS[status];
            // flex-grow shares out the width: a block with 8 gets 8 times the room of a block with 1.
            block.style.flexGrow = count;
            block.title = label + ": " + count + " anime (" + percent + "%)";   // hover text

            if (status === "on_hold") {
                block.classList.add("segment-dark-text");   // dark text on yellow in light mode (style.css)
            }
            if (numberInBlock) {
                block.textContent = count;
            }
            bar.appendChild(block);
        }

        // The legend entry: coloured square + name (+ the count, if the bar doesn't show it).
        const item = document.createElement("li");

        const swatch = document.createElement("span");
        swatch.className = "legend-swatch";
        swatch.style.backgroundColor = STATUS_COLORS[status];

        const nameEl = document.createElement("span");
        nameEl.textContent = label;

        item.append(swatch, nameEl);

        if (!numberInBlock) {
            const countEl = document.createElement("span");
            countEl.className = "legend-count";
            countEl.textContent = count;
            item.appendChild(countEl);
        }

        legend.appendChild(item);
    }

    // role="img" + aria-label: a screen reader reads the whole bar as one sentence.
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", "Anime per status: " + spokenParts.join(", "));

    statusChart.replaceChildren(bar, legend);
}

// ===== D3: scores =====

// How many titles the Highest / Lowest tiles show before you press "Show more".
const MAX_TITLES_SHOWN = 2;

function showScores(entries) {
    // Only the anime that HAVE a rating. Unrated ones (null) would mess up the maths.
    // .filter() keeps the items for which the function says true.
    const rated = entries.filter(function(entry) {
        return entry.rating !== null;
    });
    const unratedCount = entries.length - rated.length;

    // D5: Favorites tile. Always shown, even with no ratings.
    const favoriteCount = entries.filter(entry => entry.is_favorite).length;
    const favoritesTile = makeStatTile(favoriteCount, "Favorites ★", "score-tile");
    addNote(favoritesTile, "of " + entries.length + " anime");

    if (rated.length === 0) {
        addNote(favoritesTile, "No ratings yet, so no scores.");
        scoreTiles.replaceChildren(favoritesTile);
        scoreDist.hidden = true;                 // no ratings = no score chart
        return;
    }

    // Supabase may send ratings as text ("8.5") or numbers (8.5). Number() makes sure they're numbers.
    const ratings = rated.map(entry => Number(entry.rating));

    // Mean = add them all up, divide by how many.
    let sum = 0;
    ratings.forEach(function(r) { sum += r; });
    const mean = sum / ratings.length;            // e.g. 63 / 8 = 7.875

    const highest = Math.max(...ratings);
    const lowest = Math.min(...ratings);

    // Mean score: one decimal. toFixed(1) turns 7.875 into "7.9".
    const meanTile = makeStatTile(mean.toFixed(1), "Mean score", "score-tile");
    addNote(meanTile, "out of 10");

    // Rated: how many have a score, and how many don't yet.
    const ratedTile = makeStatTile(rated.length, "Rated", "score-tile");
    addNote(ratedTile, unratedCount === 0 ? "all rated" : unratedCount + " not rated yet");

    // Highest: no big number (it's your top score, no need to say it), just the anime.
    // "titles-tile" puts the label first, as a heading (see style.css).
    const highestTile = makeStatTile(null, "Highest rated", "score-tile titles-tile");
    // In a year view the top score can be lower than 10. Then it IS worth saying, e.g. "8.5 / 10".
    if (highest < 10) {
        addNote(highestTile, highest + " / 10");
    }
    addTitleLinks(highestTile, rated.filter(entry => Number(entry.rating) === highest));

    // Lowest: the score + the anime that have it (there can be ties).
    const lowestTile = makeStatTile(lowest + " / 10", "Lowest rated", "score-tile");
    addTitleLinks(lowestTile, rated.filter(entry => Number(entry.rating) === lowest));

    scoreTiles.replaceChildren(meanTile, ratedTile, highestTile, lowestTile, favoritesTile);

    // Only now are the tiles on the page, so only now can we measure if a title got cut off.
    updateShowMoreButtons();

    showDistribution(ratings);
}

// A small grey line at the bottom of a tile, e.g. "2 not rated yet"
function addNote(tile, text) {
    const note = document.createElement("span");
    note.className = "stat-note";
    note.textContent = text;
    tile.appendChild(note);
}

// Under the score: the anime's titles, each a link to its own page.
// Collapsed (the normal look): only the first MAX_TITLES_SHOWN, each cut to ONE line with "…".
// "Show more" expands the tile: every title, written out in full. "Show less" folds it back.
function addTitleLinks(tile, entries) {
    // A → Z, so the order is the same every time.
    // localeCompare compares two texts alphabetically.
    entries.sort((a, b) => a.title.localeCompare(b.title));

    const list = document.createElement("ul");
    list.className = "stat-titles";

    entries.forEach(function(entry, index) {
        const item = document.createElement("li");
        // Titles after the first few get "extra-title": CSS hides them until the tile is expanded.
        if (index >= MAX_TITLES_SHOWN) {
            item.classList.add("extra-title");
        }

        const link = document.createElement("a");
        link.href = "anime.html?id=" + entry.id;
        link.textContent = entry.title;           // textContent: a title is shown as plain text
        link.title = entry.title;                 // the full title on hover (desktop)
        item.appendChild(link);
        list.appendChild(item);
    });

    // The button. "hidden" for now: updateShowMoreButtons() decides if it's needed.
    const button = document.createElement("button");
    button.type = "button";
    button.className = "show-more-btn";
    button.textContent = "Show more";
    button.hidden = true;

    button.addEventListener("click", function() {
        // toggle() adds the class if it's missing, removes it if it's there,
        // and returns true when it was just added (= now expanded).
        const expanded = tile.classList.toggle("titles-expanded");
        button.textContent = expanded ? "Show less" : "Show more";
        button.setAttribute("aria-expanded", expanded);   // tells screen readers the state
    });

    tile.append(list, button);
}

// Shows "Show more" only on tiles where there IS more: hidden titles, or a title cut off with "…".
// A title is cut off when its full text (scrollWidth) is wider than the space it has (clientWidth).
function updateShowMoreButtons() {
    document.querySelectorAll(".score-tile").forEach(function(tile) {
        const button = tile.querySelector(".show-more-btn");
        if (!button) return;                                    // Mean / Rated tiles have no button
        if (tile.classList.contains("titles-expanded")) return; // expanded: keep "Show less"

        const hasHiddenTitles = tile.querySelector(".extra-title") !== null;
        const links = tile.querySelectorAll(".stat-titles a");
        const hasCutTitle = Array.from(links).some(link => link.scrollWidth > link.clientWidth);

        button.hidden = !(hasHiddenTitles || hasCutTitle);
    });
}

// Turning a phone or resizing the window changes which titles fit, so check again.
window.addEventListener("resize", updateShowMoreButtons);

// ===== Column charts (D4 score distribution + D5 finished per year) =====

// Draws a column chart into chartEl. columns = a list like
//   [{ label: "7", count: 2 }, { label: "8", count: 1 }, ...]
// Each column: [number on top] [blue bar] [label under it]. The biggest count gets the full height.
// spokenStart = the start of what a screen reader says, e.g. "Anime per score".
function drawColumnChart(chartEl, columns, spokenStart) {
    const biggest = Math.max(...columns.map(column => column.count));
    const spokenParts = [];

    chartEl.innerHTML = "";
    // One grid column per item (set here, because how many depends on the data).
    chartEl.style.gridTemplateColumns = "repeat(" + columns.length + ", 1fr)";

    columns.forEach(function(item) {
        spokenParts.push(item.label + ": " + item.count);

        const column = document.createElement("div");
        column.className = "dist-col";
        column.title = item.label + ": " + item.count + " anime";   // hover text, e.g. "7: 2 anime"

        // The bar area: the number sits on top of the bar, both at the bottom of this area.
        const plot = document.createElement("div");
        plot.className = "dist-plot";

        if (item.count > 0) {
            const valueEl = document.createElement("span");
            valueEl.className = "dist-value";
            valueEl.textContent = item.count;

            const bar = document.createElement("div");
            bar.className = "dist-bar";
            // "- 20px" leaves room above the tallest bar for its number.
            bar.style.height = "calc((100% - 20px) * " + (item.count / biggest) + ")";

            plot.append(valueEl, bar);
        }

        const labelEl = document.createElement("span");
        labelEl.className = "dist-label";
        labelEl.textContent = item.label;

        column.append(plot, labelEl);
        chartEl.appendChild(column);
    });

    chartEl.setAttribute("role", "img");
    chartEl.setAttribute("aria-label", spokenStart + ": " + spokenParts.join(", "));
}

// D4: one column per whole score. Half points go in the column below: Math.floor(7.5) = 7.
// Columns 1 → 10, plus a 0 column only if something was rated below 1.
function showDistribution(ratings) {
    const lowestColumn = Math.min(1, Math.floor(Math.min(...ratings)));   // 1, or 0 if needed

    const columns = [];
    for (let score = lowestColumn; score <= 10; score++) {
        // How many ratings land in this column?
        const count = ratings.filter(rating => Math.floor(rating) === score).length;
        columns.push({ label: score, count: count });
    }

    drawColumnChart(distChart, columns, "Anime per score");
    scoreDist.hidden = false;
}

// D5: one column per year, from the first year you finished something to the last.
// Years in between with nothing finished still get a column (with no bar), so the gaps show.
function showFinishedPerYear() {
    const years = allEntries.map(finishYear).filter(year => year !== null).map(Number);

    finishedYears.hidden = false;

    if (years.length === 0) {
        finishedMessage.textContent =
            "No finish dates yet. Add them with Edit (All anime page), then pick a year at the top.";
        finishedChart.innerHTML = "";
        return;
    }

    finishedMessage.textContent = "";

    const columns = [];
    for (let year = Math.min(...years); year <= Math.max(...years); year++) {
        const count = years.filter(y => y === year).length;
        columns.push({ label: year, count: count });
    }

    drawColumnChart(finishedChart, columns, "Anime finished per year");
}

loadStats();
