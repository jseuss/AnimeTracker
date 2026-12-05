# AnimeTracker

This is my personal anime list. I used to keep track of what I was watching in my phone's notes app, which got messy pretty fast, so I decided to build my own site for it. It's also my excuse to actually learn web development instead of just watching tutorials about it.

**Live site:** https://jseuss.github.io/AnimeTracker/

## What it does

- Search for any anime (the data comes from AniList) and add it to my list with a status, a rating, start and finish dates, and a review
- The home page shows my top 10 favorites and whatever I'm currently watching
- Every anime has its own page with a bigger cover and my review. Some of my reviews get long, so they needed their own space
- An "All anime" page with the full list. You can sort it (rating, title, newest, recently finished) and filter it by status
- Export the whole list to a JSON file. This is mostly a backup in case I break something, which has happened
- It works on phones too

Anyone can look at the list and read the reviews. Only I can log in and add, edit, or delete things.

## Built with

- Plain HTML, CSS and JavaScript. No React, no frameworks, no build step. I wanted to understand the basics before picking up anything bigger
- [Supabase](https://supabase.com) for the database and the login
- The [AniList](https://anilist.co) GraphQL API for anime titles and cover images
- GitHub Pages for hosting

Everything runs on free plans.

## How it works (short version)

I didn't write a backend. The browser talks to Supabase directly.

You might notice there's a Supabase key in `supabase-client.js`. That's the public "publishable" key, and it's meant to be in frontend code. What actually protects the data is Row Level Security on the table: there's a policy that lets everyone read, and only my account is allowed to insert, update, or delete. Public sign-ups are turned off, so nobody else can make an account.

## Files

| File | What it's for |
|---|---|
| `index.html` + `app.js` | Home page: search, statistics, top 10 favorites, currently watching |
| `search.html` + `search.js` | Full search results |
| `list.html` + `list.js` | All anime: sort, filter, export, edit, delete |
| `anime.html` + `anime.js` | One anime's own page with the review |
| `stats.js` | The Statistics box on the home page: total, a coloured bar split by status, scores (mean, rated, highest, lowest), favorites, a score chart and a finished-per-year chart, with a Year filter |
| `login.html` + `login.js` | The login page (just for me) |
| `add-anime.js`, `edit-anime.js` | The Add and Edit popups, shared between pages |
| `helpers.js` | Small functions a few pages need |
| `theme.js` | Light and dark mode (dark is the default), with the toggle button in the corner |
| `supabase-client.js` | Connects the site to Supabase |
| `style.css` | All the styling |
| `.github/workflows/keep-supabase-awake.yml` | A GitHub Action that pings Supabase every 3 days so the free project doesn't pause |

The code has a lot of comments. That's on purpose, since I'm still learning and I want to remember why I did things.

## Running it locally

There's nothing to install. Clone the repo and open `index.html` with the Live Server extension in VS Code (or any local server).

It's connected to my Supabase project, so you'll see my list. If you want your own version, make a Supabase project with an `anime_entries` table (`id`, `created_at`, `user_id`, `anilist_id`, `title`, `cover_url`, `rating`, `status`, `start_date`, `finish_date`, `is_favorite`, `review`), turn on Row Level Security, and put your own URL and key in `supabase-client.js`.

## What's next

- Another round of mobile fixes

## Credits

Anime info and cover art come from [AniList](https://anilist.co). I don't own any of the artwork.
