# Kitchen Stock

Food stock tracker for the Parker household: what's in each cupboard, how much, and when it goes off. Claude reads it to plan meals.

**App:** https://kaiser6464.github.io/KitchenStock/ (open on your phone → browser menu → *Add to Home screen*)

## One-off setup (Phil)

### 1. Let the app see the `kitchen` tables
Supabase dashboard → **Household Money** → Project Settings → **Data API** → *Exposed schemas* → add **`kitchen`** → Save.

### 2. Turn on Google sign-in
1. Google Cloud Console → APIs & Services → Credentials → open the OAuth client you use for **Nookable**.
2. Under *Authorised redirect URIs* add `https://kdxvfeukjzyaudcwuwvt.supabase.co/auth/v1/callback` → Save. Copy the *Client ID* and *Client secret*.
3. Supabase → Household Money → **Authentication → Sign In / Providers → Google** → enable, paste the Client ID and secret → Save.
4. Supabase → Authentication → **URL Configuration** → add `https://kaiser6464.github.io/KitchenStock/` under *Redirect URLs*.

### 3. Turn on GitHub Pages
GitHub → KitchenStock → Settings → **Pages** → *Source*: **GitHub Actions**.

## NFC stickers
Settings → a space → **NFC link** (copies it) → NFC Tools app → Write → Add a record → URL → paste → Write → hold the phone to the sticker.

## Development
```
npm ci
npm test
npm run dev
```
Pushing to `main` builds and deploys automatically.

## Android app
The app is a Trusted Web Activity (`android/`): it opens the site in Chrome, full screen, and stickers open it directly.
- Verification file: `https://kaiser6464.github.io/.well-known/assetlinks.json` (repo `kaiser6464.github.io`).
- Signing key: GitHub secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` (keep the `.keystore` backup safe).
- Release: bump the version, edit `android/release-notes.txt`, then `git tag android-vX.Y.Z && git push origin android-vX.Y.Z`. GitHub builds the APK and publishes a release; the app's "update ready" prompt picks it up.
- Web-only changes (most updates) don't need a new APK: they arrive with a "Reload" bar.
