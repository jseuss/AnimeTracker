const params = new URLSearchParams(window.location.search);
const q = params.get("q");

const queryText = document.getElementById("query-text");
const fullResults = document.getElementById("full-results");
const searchAgainInput = document.getElementById("search-again-input");

// q is null when the address has no ?q=, so show "" instead of the word "null".
queryText.textContent = q || "";
searchAgainInput.value = q || "";      // put the current search in the box, ready to change

const query = `
query ($search: String) {
  Page(perPage: 20) {
    media(search: $search, type: ANIME) {
      id
      title { romaji english }
      coverImage { medium }
    }
  }
}`;

function showResults(animeList) {
    fullResults.innerHTML = "";

    animeList.forEach(function(anime) {
        const card = document.createElement("div");
        card.classList.add("result-card");

        const title = anime.title.english || anime.title.romaji;

        card.innerHTML = `
            <img src="${anime.coverImage.medium}" alt="${title}">
            <p>${title}</p>
            <button type="button" class="add-btn">Add</button>
        `;

        // Find the Add button inside THIS card and make it open the form
        // for THIS anime. Each card gets its own listener.
        const addButton = card.querySelector(".add-btn");
        addButton.dataset.anilistID = anime.id;
        addButton.addEventListener("click", function() {
            openAddForm(anime, title, addButton);
        });

        fullResults.appendChild(card);
    });

    // All the Add buttons exist now, so check which anime are already saved.
    // (Calling it earlier would find zero buttons.)
    markAlreadyAdded();
}

// Only ask AniList when there's something to search for.
if (q) {
    fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            query: query, variables: { search: q }
        })
    })
    .then(res => res.json())
    .then(data => showResults(data.data.Page.media));
} else {
    fullResults.textContent = "Type an anime name in the box above.";
}


// The Add popup (openAddForm, saveEntry, markAlreadyAdded) is in add-anime.js,
// shared with the homepage. search.html loads it before this file.

// ---------- Login status ----------
async function markIfLoggedIn() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        document.body.classList.add("logged-in");
    }
}

markIfLoggedIn();
