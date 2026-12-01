// add-anime.js
// The "Add anime" popup, shared by the homepage (index.html) and the search page (search.html).
// Both pages load this file, so the code exists only ONCE. Fix it here and both pages get the fix.
//
// Each page needs:
//   - the <dialog id="add-dialog"> HTML (same ids as below)
//   - <script src="add-anime.js"></script> BEFORE its own script (app.js / search.js)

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
// (app.js's Edit popup uses it too. It works because this file is loaded first.)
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

    // Tell the page "an anime was added". The homepage listens for this and
    // reloads My List. The search page doesn't listen, so nothing happens there.
    document.dispatchEvent(new Event("anime-added"));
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
