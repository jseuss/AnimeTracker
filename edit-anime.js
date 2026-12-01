// edit-anime.js
// The "Edit anime" popup, shared by the All anime page (list.html) and each
// anime's own page (anime.html). Same idea as add-anime.js: the code exists once.
//
// Each page needs:
//   - the <dialog id="edit-dialog"> HTML (same ids as below)
//   - <script src="helpers.js"></script> and then <script src="edit-anime.js"></script>
//     BEFORE its own script (list.js / anime.js)
// After saving it sends an "anime-edited" event; the page listens and reloads what it shows.

const editDialog = document.getElementById("edit-dialog");
const editForm = document.getElementById("edit-form");
const editCover = document.getElementById("edit-cover");
const editTitle = document.getElementById("edit-title");
const editStatus = document.getElementById("edit-status");
const editRating = document.getElementById("edit-rating");
const editFavorite = document.getElementById("edit-favorite");
const editStart = document.getElementById("edit-start");
const editFinish = document.getElementById("edit-finish");
const editReview = document.getElementById("edit-review");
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
    editFavorite.checked = entry.is_favorite;    // true = ticked, false = empty
    editStart.value = entry.start_date ?? "";
    editFinish.value = entry.finish_date ?? "";
    editReview.value = entry.review ?? "";

    editMessage.textContent = "";
    editSave.disabled = false;
    editDialog.showModal();
}

// valueOrNull() (empty input → null) is in helpers.js, loaded before this file.

async function saveEdit(event) {
    event.preventDefault();                   // stop the form from reloading the page

    // Only the columns you can change. id, user_id, anilist_id, title and cover stay the same.
    const changes = {
        status: editStatus.value,
        rating: valueOrNull(editRating),
        is_favorite: editFavorite.checked,
        start_date: valueOrNull(editStart),
        finish_date: valueOrNull(editFinish),
        review: valueOrNull(editReview)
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

    // Tell the page "an anime was edited". Each page decides what to reload:
    // list.js reloads the list, anime.js reloads the anime page.
    document.dispatchEvent(new Event("anime-edited"));
}

editForm.addEventListener("submit", saveEdit);
editCancel.addEventListener("click", function() {
    editDialog.close();
});
