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
        `;

        searchResults.appendChild(card);
    });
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

// ---------- Login status ----------
const authStatus = document.getElementById("auth-status");
const loginLink = document.getElementById("login-link");
const logoutButton = document.getElementById("logout-btn");   // the "Logout" button in index.html

// Checks if you're logged in, then shows/hides the right parts of the auth bar.
async function showLoginStatus() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        // You're logged in: show your email + Logout button, hide the login link.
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