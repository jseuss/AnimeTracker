const searchInput = document.getElementById("search-input");
const searchButton = document.getElementById("search-btn");
const searchResults = document.getElementById("search-results");

const query = `
query ($search: String) {
  Page(perPage: 5) {
    media(search: $search, type: ANIME) {
      id
      title { romaji english }
      coverImage { medium }
    }
  }
}`;

// fetches suggestions (used while typing)
function searchAnime() {
    fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            query: query, variables: {search: searchInput.value}
        })
    })
    .then(res => res.json())
    .then(data => showResults(data.data.Page.media));
}

function showResults(animeList) {
    searchResults.innerHTML = "";   // wipe old results

    animeList.forEach(function(anime) {
        const card = document.createElement("div");
        card.classList.add("anime-card");

        const title = anime.title.english || anime.title.romaji;

        card.innerHTML = `
            <img src="${anime.coverImage.medium}" alt="${title}">
            <p>${title}</p>
            <button type="button" class="add-btn">Add</button>
        `;

        // Same as on the search page: this card's Add button opens the popup
        // for THIS anime. (openAddForm is in add-anime.js. The CSS hides
        // .add-btn from visitors, so only you see it.)
        const addButton = card.querySelector(".add-btn");
        addButton.dataset.anilistID = anime.id;
        addButton.addEventListener("click", function() {
            openAddForm(anime, title, addButton);
        });

        searchResults.appendChild(card);
    });

    // The buttons exist now: turn the ones already in your list into "Added ✓".
    markAlreadyAdded();
}

// sends the user to the full results page
function goToResults() {
    const text = searchInput.value.trim();
    if (text === "") return;
    window.location.href = "search.html?q=" + encodeURIComponent(text);
}

// listeners
searchButton.addEventListener("click", goToResults);

let timer;
searchInput.addEventListener("input", function() {
    clearTimeout(timer);

    if (searchInput.value.trim() === "") {
        searchResults.innerHTML = "";
        return;
    }

    timer = setTimeout(searchAnime, 300);
});

// Pressing Enter in the search box does the same as clicking Search.
// "keydown" fires for every key, so we only react when the key is "Enter".
searchInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        clearTimeout(timer);            // cancel a suggestion search that's still waiting
        goToResults();
    }
});

// ---------- Login status ----------
const authStatus = document.getElementById("auth-status");
const loginLink = document.getElementById("login-link");
const logoutButton = document.getElementById("logout-btn");   // the "Logout" button in index.html

// Checks if you're logged in, then shows/hides the right parts of the auth bar.
async function showLoginStatus() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        // You're logged in: show your email + Logout button, hide the login link.
        document.body.classList.add("logged-in");
        authStatus.textContent = "Logged in as " + data.session.user.email;
        loginLink.style.display = "none";
        logoutButton.style.display = "inline";
    } else {
        // Visitor: show only the login link, hide the Logout button.
        authStatus.textContent = "";
        loginLink.style.display = "inline";
        logoutButton.style.display = "none";
    }
}

// Logs you out, then reloads the page so it switches to "visitor" mode.
async function handleLogout() {
    // "await" makes the page wait until Supabase has fully logged you out.
    // Without it, the reload can happen first and you'd still be logged in.
    await supabaseClient.auth.signOut();
    window.location.reload();
}

showLoginStatus();                                       // run once when the page loads
logoutButton.addEventListener("click", handleLogout);    // run handleLogout when Logout is clicked


// ---------- Cover boxes: Top 10 Favorites + Currently Watching ----------
const favoritesGrid = document.getElementById("favorites-grid");
const favoritesMessage = document.getElementById("favorites-message");
const watchingGrid = document.getElementById("watching-grid");
const watchingMessage = document.getElementById("watching-message");

// Builds a small "cover card": the cover, the title under it, then the rating.
// Favorites get a ★ in the corner of the cover. Both boxes use this.
// The whole card is a link (<a>) to the anime's own page.
function makeCoverCard(entry) {
    const card = document.createElement("a");
    card.classList.add("cover-card");
    card.href = "anime.html?id=" + entry.id;          // e.g. anime.html?id=13

    card.innerHTML = `
        <div class="cover-wrap">
            <img class="cover-img" alt="">
        </div>
        <p class="cover-title"></p>
        <p class="cover-rating"></p>
    `;

    if (entry.cover_url) {
        card.querySelector(".cover-img").src = entry.cover_url;
    }
    card.querySelector(".cover-title").textContent = entry.title;
    card.querySelector(".cover-rating").textContent =
        entry.rating === null ? "Not rated" : entry.rating + " / 10";

    if (entry.is_favorite) {
        const star = document.createElement("span");
        star.classList.add("fav-star");
        star.textContent = "★";
        star.title = "Favorite";                      // tooltip when you hover it
        card.querySelector(".cover-wrap").appendChild(star);
    }

    return card;
}

// Fills ONE box with Supabase's answer. Both boxes do exactly the same thing
// after the answer arrives, so it's written once and given the box's parts:
//   grid      → where the cards go
//   message   → the <p> for "Loading...", errors, or the empty text
//   emptyText → what to say when there are no rows
function showCoverGrid(grid, message, data, error, emptyText) {
    grid.innerHTML = "";

    if (error) {
        message.textContent = "Couldn't load: " + error.message;
        return;
    }

    if (data.length === 0) {
        message.textContent = emptyText;
        return;
    }

    message.textContent = "";
    data.forEach(function(entry) {
        grid.appendChild(makeCoverCard(entry));
    });
}

// Shows up to 10 favorites, best rated first.
async function loadFavorites() {
    const { data, error } = await supabaseClient
        .from("anime_entries")
        .select("*")
        .eq("is_favorite", true)                      // only favorites
        .order("rating", { ascending: false, nullsFirst: false })   // 10 → 0, unrated last
        .order("created_at", { ascending: false })    // tie-breaker: same rating → newest first
        .limit(10);                                   // at most 10 rows

    showCoverGrid(favoritesGrid, favoritesMessage, data, error,
        "No favorites yet. Tick ★ Favorite when you add or edit an anime.");
}

// Shows everything you're watching right now, the one you started most recently first.
async function loadWatching() {
    const { data, error } = await supabaseClient
        .from("anime_entries")
        .select("*")
        .eq("status", "watching")                     // only "Watching"
        .order("start_date", { ascending: false, nullsFirst: false })   // latest start first, no date last
        .order("created_at", { ascending: false });   // tie-breaker: newest added first

    showCoverGrid(watchingGrid, watchingMessage, data, error,
        "Not watching anything right now.");
}

// Reloads everything on the home page that shows saved anime.
// Used on page load and after adding from a search suggestion.
function refreshHome() {
    loadFavorites();
    loadWatching();
}

// add-anime.js sends "anime-added" after saving from a search suggestion,
// so the boxes update right away (Favorites if ticked, Watching if that status was picked).
document.addEventListener("anime-added", refreshHome);

refreshHome();                                           // run once when the page loads
