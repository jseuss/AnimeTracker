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