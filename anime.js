// anime.js
// One anime's own page (anime.html?id=13). Shows everything saved about it, plus the review.

// Read the id from the address, the same idea as ?q= on the search page.
// Number() turns the text "13" into the number 13 (and junk like "abc" into NaN).
const params = new URLSearchParams(window.location.search);
const animeId = Number(params.get("id"));

const animeMessage = document.getElementById("anime-message");
const animeDetail = document.getElementById("anime-detail");
const detailCover = document.getElementById("detail-cover");
const detailTitle = document.getElementById("detail-title");
const detailStatus = document.getElementById("detail-status");
const detailRating = document.getElementById("detail-rating");
const detailFav = document.getElementById("detail-fav");
const detailDates = document.getElementById("detail-dates");
const detailReview = document.getElementById("detail-review");
const detailEditButton = document.getElementById("detail-edit-btn");

// The row currently shown. The Edit button hands it to openEditForm() (edit-anime.js).
let currentEntry = null;

// Loads the ONE row whose id matches, then shows it.
async function loadAnime() {
    // A real id is a whole number above 0. Anything else can't exist, so don't even ask.
    if (!Number.isInteger(animeId) || animeId <= 0) {
        showNotFound();
        return;
    }

    // .maybeSingle() = "I expect one row, or none". You get the row itself
    // (not a list), or null when no row has this id.
    const { data: entry, error } = await supabaseClient
        .from("anime_entries")
        .select("*")
        .eq("id", animeId)
        .maybeSingle();

    if (error) {
        animeMessage.textContent = "Couldn't load this anime: " + error.message;
        return;
    }

    if (entry === null) {
        showNotFound();
        return;
    }

    // First load only: fetch the sharp cover. (After an edit the cover hasn't changed.)
    const firstLoad = currentEntry === null;

    currentEntry = entry;
    showAnime(entry);

    if (firstLoad) {
        loadBigCover(entry.anilist_id);
    }
}

function showNotFound() {
    animeMessage.innerHTML = 'Anime not found. <a href="index.html">Go home</a>';
}

// Fills the page with one row. textContent everywhere: never innerHTML for things you typed.
function showAnime(entry) {
    document.title = entry.title + " - AnimeTracker";     // the browser tab's name

    // Small cover first; loadBigCover() swaps in a sharp one.
    // Only when there's no picture yet, so reloading after an edit doesn't swap back to the blurry one.
    if (entry.cover_url && !detailCover.getAttribute("src")) {
        detailCover.src = entry.cover_url;
    }
    detailCover.alt = entry.title;
    detailTitle.textContent = entry.title;

    // className REPLACES all classes. (classList.add would keep the old "status-..." after an edit.)
    detailStatus.textContent = STATUS_LABELS[entry.status] || entry.status;
    detailStatus.className = "status-badge status-" + entry.status;   // same colours as on the list

    detailRating.textContent = entry.rating === null ? "Not rated" : entry.rating + " / 10";
    detailFav.hidden = !entry.is_favorite;                   // show "★ Favorite" only for favorites

    const dateParts = [];
    if (entry.start_date) dateParts.push("Started " + entry.start_date);
    if (entry.finish_date) dateParts.push("Finished " + entry.finish_date);
    detailDates.textContent = dateParts.join(" · ");

    // Review: the text, or a grey "No review yet".
    // toggle(name, true/false) adds or removes the class, so it's right after an edit too.
    detailReview.textContent = entry.review || "No review yet.";
    detailReview.classList.toggle("detail-empty", !entry.review);

    animeMessage.textContent = "";
    animeDetail.hidden = false;                              // show the page
}

// The saved cover is small (it's blurry when shown big), so ask AniList for a large one.
// If that fails, nothing happens: the small cover just stays.
function loadBigCover(anilistId) {
    fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            query: "query ($id: Int) { Media(id: $id, type: ANIME) { coverImage { extraLarge } } }",
            variables: { id: anilistId }
        })
    })
    .then(res => res.json())
    .then(function(result) {
        const bigCover = result.data.Media.coverImage.extraLarge;
        if (bigCover) detailCover.src = bigCover;
    })
    .catch(function() {
        // No internet / AniList down: keep the small cover.
    });
}

// "Edit anime" opens the shared Edit popup (edit-anime.js) for the anime on this page.
detailEditButton.addEventListener("click", function() {
    openEditForm(currentEntry);
});

// edit-anime.js sends "anime-edited" after saving: load the row again so the page shows the new values.
document.addEventListener("anime-edited", loadAnime);

markIfLoggedIn();        // shows the Edit button if you're logged in (helpers.js)
loadAnime();
