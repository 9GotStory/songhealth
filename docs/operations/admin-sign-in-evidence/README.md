# Admin sign-in evidence (Feature 016)

Images for the Ministry, showing that signing in to the site's administration (the EmDash Admin)
is protected at least as strongly as two-factor authentication. Signing in takes a passkey that
exists only on the Administrator's own computer (something they have), unlocked by Windows Hello
with their PIN (something they know). There is no password to steal or guess.

**Where they come from.** Two sets, both of the site under its real name,
`https://songhealth.moph.go.th`, reached from the Product Owner's Windows 11 computer through the
hosts file. Asked for in #457 comment 7182035030.

- **The Production host, 2026-12-03 (#466)**, under the Ministry's certificate: the first
  Administrator made through the Admin's own setup, then signed in. The Administrator's display
  name and email address are blanked wherever they show (P3, P4, P4b): the repository was public then.
- **The rehearsal machine, 2026-11-26 (#457)**, with a test certificate. The names shown are the
  rehearsal's made-up ones (`…@songhealth.invalid`; #457 comment 7184244548), not a real person's.

### The Production host (#466)

| # | Image | What it shows | Source for the claim |
|---|---|---|---|
| P1 | [`production-1-setup-passkey-step.png`](production-1-setup-passkey-step.png) | The setup's last step, "Secure your account", on the Production host: the account gets a passkey, and the setup offers no password. "Next, the Windows passkey prompt will open"; "EmDash never receives your PIN, password, or biometric information." | Windows run W6 (`docs/operations/windows-client-runbook.md` §4, §6 step 6) |
| P1b | [`production-1b-passkey-created.png`](production-1b-passkey-created.png) | After Windows Hello: "Passkey created", stored by the authenticator the Administrator chose in Windows' prompt. The Admin then listed one passkey, made on this computer and kept on it (`deviceType` singleDevice, not backed up). | W6; runbook §6 step 6 |
| P1c | [`production-1c-windows-security-save-passkey.png`](production-1c-windows-security-save-passkey.png) | Windows' own prompt while the passkey is being made, at the setup's "Create passkey": Windows Security, "Choose where to save your passkey", "Passkey for songhealth.moph.go.th". It offers "This Windows device", Microsoft Password Manager, "iPhone, iPad, or Android device" and "Security key". After the Product Owner's PIN, the Admin's list showed the passkey kept on this computer alone (singleDevice, not backed up), not in a password manager. Captured by the Product Owner. | W6; runbook §6 step 6 |
| P2 | [`production-2-sign-in-screen.png`](production-2-sign-in-screen.png) | The Production host's sign-in screen: "Sign in with Passkey", and no password field. | as image 2 below |
| P3 | [`production-3-choose-a-passkey.png`](production-3-choose-a-passkey.png) | The first sign-in in Chrome: Windows Security, "Choose a passkey", "Passkey for songhealth.moph.go.th". The first entry is the Administrator's; its account name, an email address, is blanked. The second, `po-rehearsal@songhealth.invalid`, is the rehearsal's made-up account: its passkey was still in Windows' list at this sign-in, and was gone by the end of the checks (#466's record, criterion 5). Captured by the Product Owner. | W7 |
| P4 | [`production-4-signed-in.png`](production-4-signed-in.png) | After Windows Hello's PIN: the Administrator is in the Admin, whose Dashboard counts one user. Taken before the content model's update step (`production-foundation.md` §7.4), so the sidebar still shows EmDash's own Categories and Tags, which that step removed. | Windows run W7 |
| P4b | [`production-4b-welcome-administrator.png`](production-4b-welcome-administrator.png) | Right after that first sign-in: EmDash's welcome, "Your account has been created successfully", "Your Role: Administrator". The display name, in the title and at the top right, is blanked. Captured by the Product Owner. | W7 |

The account also holds a second passkey, made on the Administrator's phone through the browser's
cross-device sign-in and used for a real sign-in (runbook §6 step 8; #466 comment 7377830281).

### The rehearsal machine (#457)

| # | Image | What it shows | Source for the claim |
|---|---|---|---|
| 1 | [`1-setup-passkey-step.png`](1-setup-passkey-step.png) | The Admin's own setup of the first Administrator, at its last step, "Secure your account": the account gets a passkey, and the setup offers no password. "Create passkey" opens Windows' passkey prompt; "EmDash never receives your PIN, password, or biometric information." | EmDash 1.1.0's setup ends with the passkey step and signs in by passkey only with no email provider (`docs/agents/emdash-1.1.0.md`, "Authentication and setup"); Windows run W6 (`docs/operations/windows-client-runbook.md` §4) |
| 2 | [`2-sign-in-screen.png`](2-sign-in-screen.png) | The Admin's sign-in screen: "Sign in with Passkey", and no password field. Its "Sign in with email link" is refused, since the site has no email sender (`503 EMAIL_NOT_CONFIGURED`), so a passkey is the only way in from the sign-in screen (the recovery link below is made on the server). | `docs/agents/emdash-1.1.0.md`, "Authentication and setup" (no email provider; the email link's route); `scripts/rehearsal-admins.ts` preflight P6 on the rehearsal machine |
| 3 | [`3-sign-in-windows-hello-pin.png`](3-sign-in-windows-hello-pin.png) | A sign-in in Chrome: Windows Security's "Sign in with a passkey" names the account and "Passkey for songhealth.moph.go.th" and asks for the PIN. The passkey is on this computer, and only its PIN releases it. | Windows run W7 and W8 (`docs/operations/windows-client-runbook.md` §4, §5) |
| 4 | [`4-signed-in.png`](4-signed-in.png) | After the PIN: the Administrator is in the Admin, at `songhealth.moph.go.th/_emdash/admin`. | Windows run W7 |

**The passkey works only under `songhealth.moph.go.th`.** Image 3 shows the name Windows binds the
passkey to. The site sets that name from its configured address, never from the address a visitor
typed, so a passkey made here is refused anywhere else (`docs/agents/emdash-1.1.0.md`,
"Authentication and setup", the first fact). On the rehearsal machine, a look-alike site
(`songhealth-moph.example`) and a site reached by its numeric address asked a browser for this
site's passkey, and the browser refused both with `SecurityError` before any passkey was offered
(`scripts/rehearsal-admins.ts` admins A7; asked for a passkey of their own name instead, they got
none). This is what protects an Administrator from a
look-alike sign-in page: there is no password or code to type into it.

**The one way in without a passkey.** For the day every Administrator's passkeys are lost, a
recovery link signs one Administrator in once, within 15 minutes, so that they make a new passkey.
It is not on the sign-in screen and nobody can ask for it from the site: it is made on the server
itself, by someone signed in there over the private network, and only with the Operator's approval
(`docs/operations/administrator-recovery.md`; the Product Owner's decision, #457 comment
7184244548).

**Not shown.** Windows Hello's PIN entry itself on the Production host. Image 3 shows it on the
rehearsal machine; P1c and P3 show the Windows prompts that lead to it.

The repository was public when these were taken: no image here shows a Windows account name, a real email address, a
private-network address, a tailnet name or a key.
