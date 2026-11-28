# Banger Radar 📡

Fresh dropshipping bangers and rising videos, hunted by Claude on Instagram.
No Apify, no paid API keys. Claude does the hunting on the burner laptop and sends finds here.

## Labels
- 🔥 **Banger**: already blowing up (about 12 hrs to 7 days old, 50K+ views, 80+ comments, strong like/comment rates, has a concept)
- 📈 **Rising**: under about 12 hrs old and growing fast (about 1K+ views/hour), could become a banger
- 🧊 **Cooled off**: a rising video that stalled (set automatically when a rising video isn't re-checked for 24 hrs and is over a day old)

The hunting playbook for the Banger Radar bot chat is in `HUNTER.md`.

## Railway setup
1. Variable **HUNT_KEY**: any long secret. Claude sends it with every find.
2. **Volume** mounted at **/data** so finds survive redeploys.
3. You can delete the old `APIFY_TOKEN` and `ANTHROPIC_API_KEY` variables. They're not used anymore.

## API (for the hunter)
All writes need the header `x-hunt-key: <HUNT_KEY>`.

`POST /api/finds` with `{ "finds": [ ... ] }`. Each find:
```json
{
  "url": "https://www.instagram.com/reel/ABC123/",
  "label": "banger | rising | cooled",
  "score": 87,
  "product": "Light-up dog raincoat",
  "postedAt": "2026-11-27T14:00:00Z",
  "views": 412000, "likes": 38100, "comments": 2240, "shares": 5100,
  "niche": "Dogs", "audience": "Small-dog owners, 25-45",
  "hook": "Dog owners this is for you",
  "why": "Comments full of link requests...",
  "variants": ["Light-up cat harness"],
  "saturation": "1 other page", "us": "US store handle",
  "handle": "pawsyfinds", "caption": "...", "thumb": "", "query": "dog owners this is for you",
  "burner": "burner 1"
}
```
Sending the same reel again updates its numbers (growth is tracked) and can upgrade it from rising to banger.

`POST /api/hunt` logs a hunt: `{ startedAt, endedAt, burners, checked, liked, found, upgraded, notes }`

`DELETE /api/finds/:id` removes a find.

`GET /api/finds` returns everything the site shows. Add `?demo` to see example data, or open `/?demo`.

## Run
```
npm start
```
