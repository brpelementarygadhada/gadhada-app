# BLOCK : GADHADA

## 1. Database (Google)
1. Create a new Google Sheet (keep it PRIVATE: it holds passwords).
2. Extensions > Apps Script. Paste `Code.gs`. Save.
3. Add `People.gs` as a second script file, run `loadPeople` > allow permissions.
4. Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**. Copy the URL.

## 2. App (GitHub)
1. Put the URL in `config.js`.
2. New repository > upload all files.
3. Settings > Pages > Deploy from branch > main > Save. Open the link; on phone choose "Add to Home screen".

## Logins and data
Block ID 242804, cluster ID (10 digits), school ID (11 digits), teacher code. First password = ID.
**Change the Block password immediately.**
`People.gs` (private, never upload to GitHub) loads 9 clusters, 149 schools and 1177 teachers.
Later changes: log in as Block > Users > Update school or teacher data.

## Adding links
- Form: add a short question "School ID". Use "Get pre-filled link", type {ID} in it, and paste that as Link.
  Paste the form's edit link too, so filled status and answers are read automatically.
- Sheet: share "Anyone with link: Editor", with a School ID column. Note every school can see all rows.
- Cluster users: share your form/sheet (Editor) with the Google account that owns this app.
- Albums: share the Drive folder "Anyone with link: Viewer".

## Icon
Replace `icon.png` (512x512) with your own, same name.

## After editing Code.gs
Deploy > Manage deployments > Edit > New version.

## File uploads
Files are saved privately in the owner's Drive folder "GADHADA uploads" (5 MB each).

## Updating from the older version
Replace Code.gs, run `setup` once (adds mobile and email columns), deploy a New version, upload the new files to GitHub. Do not run `loadPeople` again; use Users > Update school or teacher data.
