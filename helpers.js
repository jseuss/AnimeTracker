// helpers.js
// Small functions that several pages need. Every page that uses them loads this
// file right after supabase-client.js, before its own script.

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
