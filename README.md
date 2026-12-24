# SUIZLET

A study site for your own terms: flashcards, Learn, tests, spaced review and games. It runs entirely in the browser. There is no account, no server and nothing to install.

## Put it online with GitHub Pages

1. Open **Settings > Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
3. After a minute or two the site is at `https://slmonsays.github.io/SUIZLET/`.

On a free GitHub account, Pages needs the repository to be public. Your sets are never part of the repository, so making it public shares the code and nothing you study.

On an iPhone, open the site in Safari, tap Share, then **Add to Home Screen**. Do this before you add sets, because the Home Screen app can keep its own separate storage.

## Get your terms in

Open **Import terms** and paste. It reads Quizlet exports, text copied from a set page, spreadsheet columns, lists with almost any separator, question-and-answer lists and class notes. You see every card, and can edit it, before anything is saved.

To get a set you made out of Quizlet: open it on quizlet.com, then **••• > Export > Copy text**. Quizlet only offers Export to the person who made the set.

## What's in it

- **Study:** Flashcards (with sorting, autoplay and hints), Learn, Test, Spaced review
- **Games:** Match, Blocks, Blast, Charms
- **Sets:** formatting, images, recorded audio, diagrams, your own wrong answers, stars, folders with tags, combine, copy, print, export, share by link
- **From notes:** study guides, and practice tests that mix sets and notes with an optional time limit
- **Progress:** mastery per term, streaks, calendar, badges, test-date countdown

## Your data

Everything is saved in the browser on the device you use. It doesn't sync, and clearing the browser's site data deletes it. **Settings > Download a backup** saves it all to a file you can restore on any device.

## For developers

Plain HTML, CSS and JavaScript modules with no build step. To run it locally: `python3 -m http.server`, then open `http://localhost:8000`.

```
node --test tests/unit.test.mjs tests/games.test.mjs
```

If you add or rename a file, update the `FILES` list in `sw.js` so it works offline. Bundled libraries are listed in `vendor/LICENSES.md`.

SUIZLET is a personal study project. It isn't made by, connected to or endorsed by Quizlet.
