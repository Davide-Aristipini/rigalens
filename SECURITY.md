# Security policy

This policy covers the development tree, including the static application, local API, provider adapters and container configuration. There is no published support window for versioned releases.

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/Davide-Aristipini/rigalens/security/advisories/new) or select **Security → Report a vulnerability** in this repository. Sign in to GitHub first. Keep suspected vulnerabilities, leaked data and security fixes out of ordinary issues and pull requests. If you cannot reach the private form, withhold sensitive details until a private channel is confirmed.

Include only what is needed to reproduce the problem:

- The affected revision, mode and component.
- The expected protection, what happened and who could be affected.
- Minimal steps using invented data in an installation you control.
- Any immediate mitigation you have identified.

Exclude real credentials, personal information, private code, raw request headers, browser session files and unredacted logs. Stop testing if you encounter someone else's data. Do not copy it into a report.

## If a key was exposed

1. **Revoke the key at the provider immediately.** Clearing the field, forgetting the key or deleting a message cannot revoke a credential.
2. Check provider usage and billing for unexpected activity. Notify the account owner privately if the account is shared.
3. Stop distributing affected files or images. Identify where copies may remain, including history, build outputs, logs and backups. Coordinate cleanup privately.
4. Correct the cause before issuing a replacement. Limit its scope and spending permissions where the provider allows.

## Safe operating boundaries

- Use the local installation on a trusted, single-user machine. Keep the UI on loopback and the backend private. Other processes on the machine may still reach local services.
- Enter a provider key only in your own local installation. Avoid browser extensions, proxies or diagnostics that capture page contents or request headers.
- Check the destination before sending code. A local model server may delegate requests to a cloud service. Review [provider settings](docs/providers.md) and remove sensitive data first.
- Treat model output as untrusted. Inspect suggestions before applying them and protect reports and exports like the original source. Leave history disabled when you do not need it.

The [architecture guide](docs/architecture.md) describes request checks. The [privacy notice](PRIVACY.md) explains what may remain on disk and how to clear it.
