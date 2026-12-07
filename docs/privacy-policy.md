# AI Usage Control privacy policy draft

Publisher review is pending. The Store listing will link to the approved public version of this policy.

## Data the app uses

AI Usage Control reads usage percentages and reset times from the compatible local CLI tools you configure. It uses those figures to display your current and weekly limits and decide when to refresh them. Codex readings are kept in app memory. Claude readings are saved on the current computer as a local snapshot of the percentages and reset times.

If you configure the optional Claude Code status line, Claude Code passes its status-line payload to the local helper. The helper extracts the usage fields for the snapshot. The remaining fields in the payload are discarded during that read.

## Provider requests

Codex CLI and Claude Code use the provider accounts you configure. Those tools handle their own authentication and requests to their respective services. Consult the provider's privacy information for how it handles those requests. AI Usage Control uses the results for the local tray display and has no publisher-operated usage analytics service.

## Local storage and controls

The Claude snapshot is stored in `~/.ai-usage-bar/claude-usage.json` (on Windows, `%USERPROFILE%\.ai-usage-bar\claude-usage.json`). The app replaces this file when valid readings arrive, and it can remain after the app closes or is uninstalled. Access to the file follows your operating system's user permissions. You can open or delete it from your user account.

To stop background queries, quit AI Usage Control from the tray. If you added the optional Claude Code status line, remove the AI Usage Control command from your Claude Code settings to stop that helper from writing the snapshot. On Windows, use **Settings… → Start with Windows** to manage whether the app starts at sign-in.

## Contact

Use the publisher's support contact on the Store listing for questions about this policy. The project's [public issue tracker](https://github.com/MarcosRochaGPM/ai-usage-control/issues) is available for general app questions.
