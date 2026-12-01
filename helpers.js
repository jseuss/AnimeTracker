// helpers.js
// Small functions that several pages need. Every page that uses them loads this
// file right after supabase-client.js, before its own script.

// The database stores "plan_to_watch"; people should see "Plan to watch".
// An object works like a dictionary: STATUS_LABELS["on_hold"] gives "On hold".
// Used by list.js (cards) and anime.js (the anime page).
const STATUS_LABELS = {
    watching: "Watching",
    completed: "Completed",
    plan_to_watch: "Plan to watch",
    on_hold: "On hold",
    dropped: "Dropped"
};

// Turns an empty input into null (= "no value" in the database).
// Without this, an empty rating would be sent as "" and the database would reject it.
// Used by the Add popup (add-anime.js) and the Edit popup (list.js).
function valueOrNull(input) {
    return input.value === "" ? null : input.value;
}

// If you're logged in, adds the "logged-in" class to <body>.
// The CSS uses it to show owner-only buttons (Add, Edit, Delete).
// Used by search.js and list.js. (The home page's app.js has its own,
// bigger version, showLoginStatus(), because it also fills the login bar.)
async function markIfLoggedIn() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        document.body.classList.add("logged-in");
    }
}
