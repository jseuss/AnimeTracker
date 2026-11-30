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

fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
        query: query, variables: { search: q }
    })
})
.then(res => res.json())
.then(data => showResults(data.data.Page.media));


// ---------- Add anime form ----------
const addDialog = document.getElementById("add-dialog");
const addForm = document.getElementById("add-form");
const addCover = document.getElementById("add-cover");
const addTitle = document.getElementById("add-title");
const addStatus = document.getElementById("add-status");
const addRating = document.getElementById("add-rating");
const addStart = document.getElementById("add-start");
const addFinish = document.getElementById("add-finish");
const addNotes = document.getElementById("add-notes");
const addMessage = document.getElementById("add-message");
const addSave = document.getElementById("add-save");
const addCancel = document.getElementById("add-cancel");

// Remembers which anime the form is currently open for,
// so saveEntry() knows what to save.
let selectedAnime = null;

// Fills the form with the chosen anime and opens the popup.
function openAddForm(anime, title, button) {
    selectedAnime = { anime: anime, title: title, button: button };

    addCover.src = anime.coverImage.medium;
    addTitle.textContent = title;
    addForm.reset();                 // clear values from the last anime
    addMessage.textContent = "";
    addSave.disabled = false;

    addDialog.showModal();
}

// Turns an empty input into null (= "no value" in the database).
// Without this, an empty rating would be sent as "" and the database would reject it.
function valueOrNull(input) {
    return input.value === "" ? null : input.value;
}

async function saveEntry(event) {
    event.preventDefault();          // stop the form from reloading the page

    // Who is logged in? The database needs your user ID on every row,
    // because the RLS policy only allows rows where user_id = you.
    const { data } = await supabaseClient.auth.getSession();
    if (!data.session) {
        addMessage.textContent = "You need to log in to add anime.";
        return;
    }

    // One object = one row. The keys must match the column names exactly.
    const newEntry = {
        user_id: data.session.user.id,
        anilist_id: selectedAnime.anime.id,
        title: selectedAnime.title,
        cover_url: selectedAnime.anime.coverImage.medium,
        status: addStatus.value,
        rating: valueOrNull(addRating),
        start_date: valueOrNull(addStart),
        finish_date: valueOrNull(addFinish),
        notes: valueOrNull(addNotes)
    };

    addSave.disabled = true;
    addMessage.textContent = "Saving...";

    const { error } = await supabaseClient
        .from("anime_entries")       // which table
        .insert(newEntry);           // add this row

    if (error) {
        if (error.code === "23505") {
            // 23505 = unique violation: this anilist_id is already saved
            addMessage.textContent = "This anime is already in your list.";
        }
        else {
            addMessage.textContent = "Error: " + error.message;
        }
        addSave.disabled = false;
        return;
    }

    // Saved! Mark the button so you can see it was added, then close.
    selectedAnime.button.textContent = "Added ✓";
    selectedAnime.button.disabled = true;
    addDialog.close();
}

async function markIfLoggedIn() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        document.body.classList.add("logged-in");
    }
}

// Changes the Add button to "Added ✓" for every anime already in the list.
async function markAlreadyAdded() {
    const { data, error } = await supabaseClient
        .from("anime_entries")
        .select("anilist_id");                          // only the IDs, nothing else

    if (error) return;                                  // not important enough to show an error

    const savedIds = data.map(row => row.anilist_id);   // e.g. [20, 1]

    // dataset values are always text ("20"), so Number() turns it into 20 before comparing.
    document.querySelectorAll(".add-btn").forEach(function(button) {
        if (savedIds.includes(Number(button.dataset.anilistID))) {
            button.textContent = "Added ✓";
            button.disabled = true;
        }
    });
}

addForm.addEventListener("submit", saveEntry);
addCancel.addEventListener("click", function() {
    addDialog.close();
});

markIfLoggedIn();