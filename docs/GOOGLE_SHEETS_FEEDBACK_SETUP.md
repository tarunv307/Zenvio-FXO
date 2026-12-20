# Google Sheets feedback setup

The feedback API writes to a Google Sheet through a Google Apps Script web app. Supabase is not required.

## 1. Create the sheet
1. Create a blank Google Sheet named **Zenvio FXO Feedback**.
2. Open **Extensions → Apps Script**.

## 2. Add the receiver
1. Replace the starter code with the contents of `google-apps-script/FeedbackReceiver.gs`.
2. Replace `REPLACE_WITH_A_LONG_RANDOM_SECRET` with a long random secret (at least 32 characters).
3. Save the Apps Script project.

## 3. Deploy it
1. Select **Deploy → New deployment**.
2. Choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Deploy and complete Google's authorization prompts.
5. Copy the Web app URL ending in `/exec`.

## 4. Configure Vercel
In the Zenvio FXO Vercel project, open **Settings → Environment Variables** and add:
- `GOOGLE_SHEETS_WEBHOOK_URL`: the Apps Script `/exec` URL.
- `GOOGLE_SHEETS_WEBHOOK_SECRET`: exactly the same secret used in Apps Script.

Apply the variables to Production (and Preview if needed), then redeploy.

## 5. Test
Open the Contact page, submit a test review, and confirm a new row appears in the sheet. The on-page thank-you popup appears after the server confirms the row was saved.

## Email thank-you (optional)
The on-page popup works without an email provider. To send a separate email, keep/configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in Vercel. The visitor must enter an email address.
