// login.js
// Handles the owner login form.

const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-btn");
const loginMessage = document.getElementById("login-message");

// "async" lets us use "await" inside, which means:
// "wait for Supabase to answer before running the next line".
async function handleLogin(event) {
    // By default a form reloads the page when submitted. Stop that.
    event.preventDefault();

    loginButton.disabled = true;          // stop double-clicks
    loginMessage.textContent = "Logging in...";

    const { error } = await supabaseClient.auth.signInWithPassword({
        email: emailInput.value.trim(),
        password: passwordInput.value
    });

    if (error) {
        // Wrong email/password, network problem, etc.
        loginMessage.textContent = error.message;
        loginButton.disabled = false;
        return;
    }

    // Success. Supabase saves the session in the browser for us,
    // so you stay logged in after a refresh. Go back to the home page.
    window.location.href = "index.html";
}

// If you're already logged in, there's no reason to see this page.
async function redirectIfLoggedIn() {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session) {
        window.location.href = "index.html";
    }
}

loginForm.addEventListener("submit", handleLogin);
redirectIfLoggedIn();
