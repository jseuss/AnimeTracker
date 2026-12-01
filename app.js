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


// ---------- My List ----------
const myList = document.getElementById("my-list");
const listMessage = document.getElementById("list-message");
const listCount = document.getElementById("list-count");

// The database stores "plan_to_watch"; people should see "Plan to watch".
// An object works like a dictionary: STATUS_LABELS["on_hold"] gives "On hold".
const STATUS_LABELS = {
    watching: "Watching",
    completed: "Completed",
    plan_to_watch: "Plan to watch",
    on_hold: "On hold",
    dropped: "Dropped"
};

// ---------- Sorting and filtering ----------
const sortSelect = document.getElementById("sort-select");
const statusFilter = document.getElementById("status-filter");

// Each "Sort by" option = which column to sort on, and in which direction.
// SORT_OPTIONS["rating_high"] gives { column: "rating", ascending: false }.
const SORT_OPTIONS = {
    newest:      { column: "created_at",  ascending: false },   // newest first
    rating_high: { column: "rating",      ascending: false },   // 10 → 0
    rating_low:  { column: "rating",      ascending: true },    // 0 → 10
    title:       { column: "title",       ascending: true },    // A → Z
    finished:    { column: "finish_date", ascending: false }    // latest finish first
};

// Reads the saved anime from Supabase (sorted/filtered) and shows them as cards.
async function loadMyList() {
    listMessage.textContent = "Loading...";

    const sort = SORT_OPTIONS[sortSelect.value];      // the chosen "Sort by" option

    // Build the request step by step. NOTHING is sent to Supabase yet...
    // (Not called "query": that name is already used for the AniList search at the top.)
    let listQuery = supabaseClient
        .from("anime_entries")                        // which table
        .select("*")                                  // all columns
        .order(sort.column, {
            ascending: sort.ascending,
            nullsFirst: false                         // unrated / no date always goes last
        })
        .order("created_at", { ascending: false });   // tie-breaker: same rating → newest first

    if (statusFilter.value !== "all") {
        listQuery = listQuery.eq("status", statusFilter.value);
    }

    // ...it's only sent here, at "await".
    const { data, error } = await listQuery;

    // Clear the old cards now (after the answer arrives, not before).
    // This function runs again after every edit/delete/sort change, and if two
    // runs overlapped, clearing earlier could leave every card on the page twice.
    myList.innerHTML = "";

    if (error) {
        listMessage.textContent = "Couldn't load the list: " + error.message;
        return;
    }

    listCount.textContent = " (" + data.length + ")";

    // data is an array of rows. Each row is an object like
    // { id: 9, title: "Naruto", status: "watching", rating: 9, ... }
    if (data.length === 0) {
        if (statusFilter.value !== "all") {
            listMessage.textContent = "No anime match this filter.";
        }
        else {
            listMessage.textContent = "No anime yet.";
        }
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

// valueOrNull() (empty input → null) is in add-anime.js, which index.html loads before this file.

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

// Added a working Exporting.. message when exporting and downloading the JSON file.
// ---------- Export to JSON ----------
const exportButton = document.getElementById("export-btn");

// Downloads the WHOLE list as a .json file you can keep as a backup.
async function exportList() {
    // Lock the button while waiting, so 5 quick clicks can't start 5 downloads.
    exportButton.disabled = true;
    exportButton.textContent = "Exporting...";

    // Ask Supabase for every row again. Not the cards on screen: those may be filtered.
    const { data, error } = await supabaseClient
        .from("anime_entries")
        .select("*")
        .order("created_at", { ascending: true });   // oldest first, like a diary

    if (error) {
        alert("Export failed: " + error.message);
        exportButton.disabled = false;               // unlock BEFORE leaving early,
        exportButton.textContent = "Export JSON";    // or it stays stuck on "Exporting..."
        return;
    }

    // Turn the array of rows into JSON text.
    // null, 2 = "indent with 2 spaces", so the file is readable instead of one long line.
    const json = JSON.stringify(data, null, 2);

    // A Blob is a file that only exists in memory. The browser can't download
    // a plain string, but it can download a Blob.
    const file = new Blob([json], { type: "application/json" });

    // Make an invisible link that points at the Blob, and "click" it from code.
    // The download attribute tells the browser: save this, don't open it.
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);           // a temporary "blob:..." address
    // Today's date in YOUR time zone, e.g. "2026-12-01".
    // (toJSON()/toISOString() use UTC, which can be a day off near midnight.)
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");   // getMonth() counts from 0 (January = 0)
    const day = String(now.getDate()).padStart(2, "0");          // 1 → "01"
    const today = now.getFullYear() + "-" + month + "-" + day;

    link.download = "anime-list-" + today + ".json";             // e.g. anime-list-2026-12-01.json
    link.click();

    URL.revokeObjectURL(link.href);                  // free the memory, the address isn't needed anymore

    // Done: unlock the button again.
    exportButton.disabled = false;
    exportButton.textContent = "Export JSON";
}

exportButton.addEventListener("click", exportList);

// Picking a different "Sort by" or "Status" option reloads the list.
sortSelect.addEventListener("change", loadMyList);
statusFilter.addEventListener("change", loadMyList);

// add-anime.js sends "anime-added" after saving from a search suggestion,
// so the new anime shows up in My List right away.
document.addEventListener("anime-added", loadMyList);

loadMyList();                                            // run once when the page loads