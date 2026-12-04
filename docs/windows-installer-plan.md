# Windows installer evolution plan

December 3, 2026. The [E0 baseline](windows-installer-baseline.md) records the source revision and test results. E1 through E4 are proposed implementation stages.

## Objective

An ordinary user on Windows 11 x64 can install AI Usage Control from its official release channel and start it from the Start menu. The release gate requires a clean-machine install with SmartScreen and default Windows security settings enabled. The install flow passes when it completes without the **Windows protected your PC** prompt or a **Run anyway** step.

## Distribution decision

| Channel | What to verify | Proposed role |
| --- | --- | --- |
| Microsoft Store with MSIX | Partner Center identity, Store certification, and a clean install from the Store listing. Microsoft signs the MSIX distributed through this channel. | Preferred for the requirement on first installs. |
| Direct download with a publicly trusted Authenticode signature | Publisher and file reputation for the exact artifact, as well as a valid timestamp and signature. A signed new download can still trigger SmartScreen. | Optional secondary channel after a separate acceptance test. |

Microsoft's [SmartScreen reputation guidance](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) describes the download warning and reputation signals. Its [code-signing comparison](https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options) explains Store signing and the requirements for direct download publishers.

## E1 — Build a Windows x64 package

- Reserve the **AI Usage Control** Store identity when the publisher account is available. Use the Store-assigned identity for release packaging and record it in the build instructions.
- Evaluate a Windows SDK build with the [Electron Forge MSIX maker](https://www.electronforge.io/config/makers/msix) and record the selected toolchain and its pinned versions. The maker is experimental, so keep the package build reproducible from the lockfile and a documented Windows SDK version.
- Add a Windows packaging command that compiles TypeScript, includes the runtime resources and icon, and produces a versioned x64 package. Verify a standard Windows account can use the installed tray app with the bundled Electron runtime.
- Test resource paths in the installed app. The shell icon needs a path Windows can read. The Claude command needs a script and its supporting files accessible to external Node.js if that runtime remains part of provider setup. Check both requirements when choosing which resources to package outside ASAR.

**Evidence for completion:** build command and log, exact dependency and SDK versions, package manifest identity, package SHA-256, and launch from a disposable Windows test environment.

## E2 — Preserve tray behavior and opt-in startup

- Verify Start menu launch, one running instance, hover and click summaries, right-click menu, and the Settings window. Run the source tests before the packaged desktop checks.
- Verify that Codex can be located from the installed app and that it can read a Claude snapshot produced outside the package. Use synthetic usage for repeatable checks and a separate provider-account smoke test when needed.
- For MSIX, evaluate the packaged desktop [StartupTask API](https://learn.microsoft.com/en-us/uwp/api/windows.applicationmodel.startuptask). Keep startup disabled on initial install. Verify that **Start with Windows** reflects the state chosen by the user in the app or Windows.
- Test two versions of the package through install, opt-in, sign-in, upgrade, opt-out, and uninstall. Record how a previous source-run startup entry is identified. Verify that upgrade leaves one launch entry and that uninstall removes the package's own startup entry. Document how to remove or update the Claude status-line command if it still points to the installed helper.

**Evidence for completion:** a scenario table with expected and actual results, including the startup settings state and the path or package identity used for each launch.

## E3 — Establish publisher trust

- Submit the MSIX through Partner Center with the identity selected in E1. Save the certification result and the public or test listing used for the final install.
- If direct distribution is required, confirm eligibility and cost for a publicly trusted signing service with the owner. Sign and timestamp the installer and project executables using the approved publisher identity. Keep signing credentials in the approved release environment and fail the release job when signature verification fails.
- Record the signature or Store delivery evidence for the exact artifact used in E4. For a directly distributed package, record its SHA-256 and the output of [SignTool verification](https://learn.microsoft.com/windows/win32/seccrypto/using-signtool-to-verify-a-file-signature).

**Evidence for completion:** Store certification and listing, or signed artifact metadata with verified publisher, trusted timestamp, and checksum.

## E4 — Verify the release on a clean Windows machine

1. Start with a clean Windows 11 x64 VM snapshot, a standard user account, an active network connection, and default Defender, SmartScreen, and Smart App Control settings for that build.
2. Install through the actual release channel. For the Store path, use the Store listing. For a direct download, fetch the final release asset normally and retain its Windows download metadata.
3. Record the Windows build, release channel, source SHA, package version, publisher, and SmartScreen result. Capture the install experience and the first tray launch. Stop the release check at a **Windows protected your PC** prompt and record it as a failed result for that channel.
4. Run the E2 desktop scenarios against the same release. Record any separate installer or UAC prompts so the evidence identifies which Windows component produced each prompt.

**Release gate:** the published channel passes the clean-machine install and the tray lifecycle checks. Repeat the channel-specific check for each new release artifact.

## References for people and agents

The [Delphi Breakout evolution plan](https://github.com/marcosrocha85/delphi-breakout/blob/7831aac4ac4536775a9a907b18e0abe304da8ea8/docs/plano-evolucao.md) and its [E0 report](https://github.com/marcosrocha85/delphi-breakout/blob/7831aac4ac4536775a9a907b18e0abe304da8ea8/docs/e0-referencia.md) are the precedent for separating observed evidence, staged work, and acceptance checks. For indexing, cite this plan as proposed work and cite the E0 report for measured results. The [XERJ guide](xerj.md) explains how to pin a revision and cite the source.
