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


// ---------- My List ----------
const myList = document.getElementById("my-list");
const listMessage = document.getElementById("list-message");

// The database stores "plan_to_watch"; people should see "Plan to watch".
// An object works like a dictionary: STATUS_LABELS["on_hold"] gives "On hold".
const STATUS_LABELS = {
    watching: "Watching",
    completed: "Completed",
    plan_to_watch: "Plan to watch",
    on_hold: "On hold",
    dropped: "Dropped"
};

// Reads every saved anime from Supabase and shows them as cards.
async function loadMyList() {
    // Clear the old cards first. This function also runs again after
    // an edit, and without this every card would appear twice.
    myList.innerHTML = "";
    listMessage.textContent = "Loading...";

    const { data, error } = await supabaseClient
        .from("anime_entries")                        // which table
        .select("*")                                  // all columns
        .order("created_at", { ascending: false });   // newest first

    if (error) {
        listMessage.textContent = "Couldn't load the list: " + error.message;
        return;
    }

    // data is an array of rows. Each row is an object like
    // { id: 9, title: "Naruto", status: "watching", rating: 9, ... }
    if (data.length === 0) {
        listMessage.textContent = "No anime yet.";
        return;
    }

    listMessage.textContent = "";                     // remove "Loading..."
    data.forEach(function(entry) {
        myList.appendChild(makeListCard(entry));
    });
}

// Builds the card for ONE row and returns it (it doesn't add it to the page itself).
function makeListCard(entry) {
    const card = document.createElement("div");
    card.classList.add("list-card");

    // innerHTML only builds the empty "skeleton" of the card.
    // The real values are filled in below with textContent (see the lesson for why).
    card.innerHTML = `
        <img class="list-cover" alt="">
        <div class="list-info">
            <h4 class="list-title"></h4>
            <p class="list-meta">
                <span class="status-badge"></span>
                <span class="list-rating"></span>
            </p>
            <p class="list-dates"></p>
            <p class="list-notes"></p>
            <div class="card-actions">
                <button type="button" class="edit-btn">Edit</button>
                <button type="button" class="delete-btn">Delete</button>
            </div>
        </div>
    `;

    // Cover (the Test row has no cover, so only set it if there is one)
    if (entry.cover_url) {
        card.querySelector(".list-cover").src = entry.cover_url;
    }

    card.querySelector(".list-title").textContent = entry.title;

    // Status: show the friendly label, and add a class like "status-watching"
    // so the CSS can give each status its own colour.
    const badge = card.querySelector(".status-badge");
    badge.textContent = STATUS_LABELS[entry.status] || entry.status;
    badge.classList.add("status-" + entry.status);

    // Rating: null means you didn't give one.
    const ratingText = entry.rating === null ? "Not rated" : "★ " + entry.rating + " / 10";
    card.querySelector(".list-rating").textContent = ratingText;

    // Dates: only show the ones that are filled in.
    const dateParts = [];
    if (entry.start_date) dateParts.push("Started " + entry.start_date);
    if (entry.finish_date) dateParts.push("Finished " + entry.finish_date);
    card.querySelector(".list-dates").textContent = dateParts.join(" · ");

    // Notes: remove the empty paragraph if there are none.
    const notesEl = card.querySelector(".list-notes");
    if (entry.notes) {
        notesEl.textContent = entry.notes;
    } else {
        notesEl.remove();
    }

    // Edit button: opens the popup for THIS entry (a closure, like the Add buttons).
    card.querySelector(".edit-btn").addEventListener("click", function() {
        openEditForm(entry);
    });

    card.querySelector(".delete-btn").addEventListener("click", function() {
        deleteEntry(entry);
    });

    return card;
}


// ---------- Edit popup ----------
const editDialog = document.getElementById("edit-dialog");
const editForm = document.getElementById("edit-form");
const editCover = document.getElementById("edit-cover");
const editTitle = document.getElementById("edit-title");
const editStatus = document.getElementById("edit-status");
const editRating = document.getElementById("edit-rating");
const editStart = document.getElementById("edit-start");
const editFinish = document.getElementById("edit-finish");
const editNotes = document.getElementById("edit-notes");
const editMessage = document.getElementById("edit-message");
const editSave = document.getElementById("edit-save");
const editCancel = document.getElementById("edit-cancel");

// Remembers which row the popup is open for, so saveEdit() knows which one to change.
let editingEntry = null;

// Fills the popup with the entry's SAVED values and opens it.
function openEditForm(entry) {
    editingEntry = entry;

    if (entry.cover_url) {
        editCover.src = entry.cover_url;
    } else {
        editCover.removeAttribute("src");     // no cover: show the grey box, not a broken image
    }
    editTitle.textContent = entry.title;

    // "??" means "if the left side is null, use the right side instead".
    // Inputs can't show null, so a missing rating/date/note becomes "" (empty).
    editStatus.value = entry.status;
    editRating.value = entry.rating ?? "";
    editStart.value = entry.start_date ?? "";
    editFinish.value = entry.finish_date ?? "";
    editNotes.value = entry.notes ?? "";

    editMessage.textContent = "";
    editSave.disabled = false;
    editDialog.showModal();
}

// Turns an empty input into null (= "no value" in the database).
// Same helper as in search.js. Each page only loads its own script, so app.js needs its own copy.
function valueOrNull(input) {
    return input.value === "" ? null : input.value;
}

async function saveEdit(event) {
    event.preventDefault();                   // stop the form from reloading the page

    // Only the columns you can change. id, user_id, anilist_id, title and cover stay the same.
    const changes = {
        status: editStatus.value,
        rating: valueOrNull(editRating),
        start_date: valueOrNull(editStart),
        finish_date: valueOrNull(editFinish),
        notes: valueOrNull(editNotes)
    };

    editSave.disabled = true;
    editMessage.textContent = "Saving...";

    const { data, error } = await supabaseClient
        .from("anime_entries")
        .update(changes)                      // set these columns...
        .eq("id", editingEntry.id)            // ...but ONLY on the row whose id matches
        .select();                            // and send back the rows that changed

    if (error) {
        editMessage.textContent = "Error: " + error.message;
        editSave.disabled = false;
        return;
    }

    // RLS doesn't give an error when it blocks an update. It just changes 0 rows.
    // .select() above gives back the changed rows, so an empty list means "blocked".
    if (data.length === 0) {
        editMessage.textContent = "Nothing was saved. Are you logged in?";
        editSave.disabled = false;
        return;
    }

    editDialog.close();
    loadMyList();                             // reload the list so the card shows the new values
}

async function deleteEntry(entry) {
    const sure = confirm('Delete "' + entry.title + '" from your list?');
    if (!sure) return;

    const { data, error } = await supabaseClient
        .from("anime_entries")
        .delete()
        .eq("id", entry.id)
        .select();

    if (error) {
        alert("Error: " + error.message);
        return;
    }

    if (data.length === 0) {
        alert("Nothing was deleted. Are you logged in?");
        return;
    }
    loadMyList();
}

editForm.addEventListener("submit", saveEdit);
editCancel.addEventListener("click", function() {
    editDialog.close();
});

loadMyList();                                            // run once when the page loads