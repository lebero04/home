# Owen Home — interactive room UI

A no-build, GitHub Pages-ready personal home dashboard. The illustrated room is the navigation surface; the kitchen table currently opens **Dinner Schedule** and **Shopping List**.

## Private by design

The code here is public, but none of the data is. Menus, shopping lists and the closet live in Supabase
(project `life-dashboard`), and row-level security only returns them to Owen's signed-in account.
`auth.js` shows an email sign-in link screen, then loads the data and starts `app.js` and `closet.js`.

The Supabase key in `auth.js` is a publishable key: it is meant to be public and can't read anything by itself.

To add or change a month, update the `site_months` table in Supabase (ask Claude).
