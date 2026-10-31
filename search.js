const params = new URLSearchParams(window.location.search);
const q = params.get("q");

const queryText = document.getElementById("query-text");
const fullResults = document.getElementById("full-results");

queryText.textContent = q;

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

        fullResults.appendChild(card);
    });
}

fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
        query: query, variables: { search: q }
    })
})
.then(res => res.json())
.then(data => showResults(data.data.Page.media));