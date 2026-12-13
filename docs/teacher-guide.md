# Give a pupil a Yardbird lesson

**Try this first.** Open [Half Step, bar 5](https://hugolytics.github.io/yardbird/flute/#/offbeat). Choose **Both**, press Play and listen to the entrance in bar 6. Switch to **Band** and ask your pupil to play it. Did they leave the first eighth empty? Have them record one take on the beat and another on the “and”.

You can send that public link today. For your own music, the following walkthrough creates a separate, invitation-only classroom on your Cloudflare account. The teacher needs a computer for setup. Pupils only need a browser and email. The computer can sleep after deployment.

Give your agent this assignment and let it follow the steps below.

> Install Yardbird and build a private class library. My flute pupil rushes syncopated entrances. Make a short lesson with a listening example, a two-bar loop and a version to play from memory. Show me the lesson locally before you deploy. Ask me to sign in to Cloudflare and confirm who to invite.

## 1. Prepare an assignment

Follow the [installation steps](../README.md#run-it-locally). Stop the demo with Ctrl-C. From the repository directory, run the following once for a new class.

```sh
npm run lesson:new -- flute-week-one half-step
npm run lesson:new -- alto-week-one
```

Edit each `lesson.json` under `my-lessons/` or give your agent [a brief](agent-guide.md). Keep your source material local. For the flute assignment, try changing the last slide to “Play bars 1–4. Answer with four bars of your own. Keep the A to A♭ move. Bring one recording where I can hear it clearly.”

```sh
npm run lesson:check -- flute-week-one
npm run lesson:check -- alto-week-one
npm run lesson:build -- flute-week-one alto-week-one
npm run preview -- --outDir dist-classroom
```

Open the local address printed by Vite. Verify both lessons, the loop and the student view. Stop with Ctrl-C. The build replaces `dist-classroom/` with the selected library. It copies referenced media from the named folders, removes comments and skips unrelated files. Review the output before uploading, including links, names and media rights. Use distinct filenames for different recordings or scores. [Cloudflare limits individual static assets to 25 MiB](https://developers.cloudflare.com/workers/platform/limits/).

**Every invited reader can see every lesson on that site.** For separate classes with different access, use separate Worker names, Access apps and invite checkers. A link to one exercise is a shortcut, not a permission boundary.

## 2. Deploy your own private library

You need a Cloudflare account with Workers, Durable Objects and Zero Trust Access. Review your plan and usage limits. The public GitHub Pages showcase is a separate site and has no classroom authentication.

1. Copy [`wrangler.example.jsonc`](../wrangler.example.jsonc) to `wrangler.jsonc` in the checkout. Preserve any existing deployment config. Set `name` to a fresh Worker name, for example `river-music-studio`. Set `assets.directory` to `./dist-classroom`. Keep `run_worker_first` enabled, `preview_urls` disabled and both Durable Object bindings in place.
2. Set `vars.OWNER_EMAIL` to the email you use for teaching. Leave `READER_EMAILS` empty for invite-only readers. Leave `ACCESS_ISSUER` and `ACCESS_AUD` empty for the first deployment. Without those settings the Worker denies requests. Use the included samples for setup.
3. Sign in and deploy from the repository root.

```sh
npx wrangler@4 login
npx wrangler@4 deploy --config wrangler.jsonc
```

4. Save the resulting `https://…workers.dev` link. In Cloudflare, [enable Access for the production Worker URL](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev). Open its application under **Zero Trust → Access controls → Applications**. Enable [one-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) for email sign-in. Start with an **Allow** policy including only your teacher email. Remove any broader default allow rule. Keep other applications separate.
5. Put your Access team origin, e.g. `https://your-team.cloudflareaccess.com` with no trailing slash, in `vars.ACCESS_ISSUER`. Copy the application’s **Audience (AUD) tag** to `vars.ACCESS_AUD`. If desired, choose [one month for the application session](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/) and let its policy inherit that duration.
6. Repeat the deploy command. Sign in at the production URL. Verify you see **Edit** and **Invite**. In a private browser, opening `/lessons/flute-week-one.json` or `/media/relay.mp3` must require sign-in too.

## 3. Let invited pupils through Access

Choose one method. Both keep the owner as the only editor.

**Small class, no second Worker.** Add each pupil’s exact email to the application's [Allow policy](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/). Then use Yardbird’s **Invite** action below. Both checks must pass. To revoke access, remove that address from the policy and revoke its active Access session.

**Manage the list from Yardbird.** Deploy the included [invite checker](../hosting/invite-check.mjs) once. It answers Cloudflare’s signed identity challenge by looking up the email in the classroom’s reader directory.

1. Copy [`wrangler.invites.example.jsonc`](../wrangler.invites.example.jsonc) to `wrangler.invites.jsonc`. Give the checker its own unique `name`. Set `script_name` to the main Worker name and use the same `ACCESS_ISSUER`.
2. Run the following in a terminal that supports pipes. It sends a new signing key directly to the checker’s Worker secret. Keep this key private. Run the key command once per checker.

```sh
npx wrangler@4 deploy --config wrangler.invites.jsonc
node -e "const c=require('node:crypto'); const {privateKey}=c.generateKeyPairSync('rsa',{modulusLength:2048}); process.stdout.write(JSON.stringify({...privateKey.export({format:'jwk'}),kid:c.randomUUID(),alg:'RS256'}))" | npx wrangler@4 secret put EVALUATION_KEY --config wrangler.invites.jsonc
```

3. Open `https://YOUR-CHECKER-HOST/keys`. It should return a public key. The checker must be reachable by Cloudflare. Keep the lesson library protected.
4. In the **library’s** Allow policy, keep the teacher email and add an **Include → External Evaluation** alternative. Use the checker’s root URL including the final `/` as the evaluation URL and `https://YOUR-CHECKER-HOST/keys` as the keys URL. Use exactly `/keys` without a final slash. [Cloudflare setup guide](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/external-evaluation/).
5. Save and test with a second email you control. The current directory supports grants. For revocation, use a Cloudflare **Block** policy for the address and revoke its session. There is no revoke button in Yardbird yet.

## 4. Send the assignment

1. Open the library as the owner. Choose **Invite**, enter the pupil’s email and select **Create invitation**.
2. Choose **Copy link** or **Open email draft**. You send the message. Yardbird does not automatically email the pupil.
3. To open on the exact exercise, use your site URL followed by `/?lesson=flute-week-one#/offbeat`. For example, “Choose Both. Play bar 6 three times with the model, then three times on Band. Bring me the take with the clearest rest.”
4. The pupil signs in with the invited address and an email code. Check that they see **Start** without **Edit** or **Invite**. On iPad, use Safari’s **Share → Add to Home Screen** and enable **Open as Web App** when offered.

## 5. Update the class

Build the full list of lessons you want to keep and deploy to the same Worker. The app serves the exported files and keeps owner edits and invitations in Durable Objects. The saved browser edit for a lesson ID can take precedence over a fresh export. Give substantially revised assignments a new ID if you want to retain the old version.

Keep `my-lessons/`, `dist-classroom/`, both local Wrangler configs, source recordings and pupil data out of public Git. The repository ignores those local folders and configs. [Back to Yardbird](../README.md)
