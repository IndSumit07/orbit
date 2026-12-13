# Orbit

[![Orbit for Windows](website/public/social.jpg)](https://indsumit07.github.io/orbit/)

[Product website](https://indsumit07.github.io/orbit/) · [Try a workspace preview](https://indsumit07.github.io/orbit/#workspaces) · [Get Orbit](https://github.com/IndSumit07/orbit/releases/latest)

Orbit is a Windows workspace launcher. Press **Ctrl + Shift + Space**, choose a folder, and Orbit opens its enabled items in order. Workspaces can combine installed apps, Windows shortcuts, websites, local documents, and directories.

## Install

[Download Orbit 1.3.1 for Windows x64](https://github.com/IndSumit07/orbit/releases/download/v1.3.1/Orbit-Setup-1.3.1-x64.exe) · [Release notes and SHA-256 checksum](https://github.com/IndSumit07/orbit/releases/tag/v1.3.1)

The installer is unsigned, so Windows may show a publisher warning. Compare the file's SHA-256 hash with the one on the release page before running it. In PowerShell, from your download folder, run `Get-FileHash .\Orbit-Setup-1.3.1-x64.exe`.

Run **Orbit-Setup-1.3.1-x64.exe** on a 64-bit Windows PC. The installer supports per-user installation. Launch **Orbit** from Start. On the first scan, Orbit matches starter entries to installed desktop apps, Windows shortcuts, and Store apps. This applies to existing 1.0 starter folders as well. Items without a match keep their original website. Custom website addresses and scheduled workspaces keep their configured destinations.

Orbit starts in dark mode. Open **Settings → Appearance** for light mode, the Windows system theme, accent colors, folder size, grid density, transparency, and reduced motion. Windows 11 build 22621 and later can use native acrylic. Other supported Windows builds use the layered renderer background. This release is unsigned.

## Use the launcher

| Action | Control |
| --- | --- |
| Show or hide Orbit from another app | Ctrl + Shift + Space |
| Search your library | Start typing in the search field, or press Ctrl + K |
| Choose and launch a result | Arrow keys, then Enter |
| Launch a workspace | Click its folder |
| Preview items or open a single item | Click the folder’s three-dot button |
| Edit, pin, duplicate, or delete | Right-click the folder |
| Reorder workspaces | Drag a folder to its new position |
| Create a workspace | Ctrl + N |
| Open settings | Ctrl + comma |
| Dismiss a panel, clear search, or hide the launcher | Esc |

Select **App library** on the main screen to search or launch a desktop app directly. Use **Add app or shortcut** or drag a Windows shortcut or executable onto the list to keep it in your library. Installed web apps such as YouTube and Spotify use their original Windows shortcuts, preserving the app window and browser profile. Search for **VS Code** to find Visual Studio Code.

**New workspace** opens the editor. Choose a name, color, and icon. Use **App library** to search, select several apps, switch between list and grid views, or browse for a shortcut or executable. Drop files or shortcuts from Explorer into the editor or onto an existing workspace.

In **Launch sequence**, drag an item by its handle to change its order. Its settings also provide move-up and move-down buttons. Configure delays in seconds and enable or disable individual items. Executables support a working directory and arguments entered one per line. For example, add your installed `Code.exe` and enter a project directory as one argument to open that VS Code project. A Windows shortcut uses its saved target, arguments, and working directory.

**Skip if running** checks accessible running executable paths and resolved shortcut targets. **Focus mode** minimizes eligible top-level windows before a workspace launch. It preserves Explorer and known workspace applications and skips minimization when an associated application cannot be identified.

Use **Automation** in the editor to assign a workspace hotkey or a daily launch time. Scheduled launches run while Orbit is running and the PC is awake. The shortcut settings report conflicts and preserve the previous binding when a replacement fails.

## Window layouts

1. Edit a workspace, add apps and websites, then open **Layout**. Choose **Focus** for a large left window and two stacked windows on the right. Split, Stack, Columns and Grid are also available.
2. Use the numbered menus to pick any three items for Focus. Choosing an item that already has a zone swaps assignments. Choose **Empty** to leave space free. **Maximize other apps and websites** opens the remaining supported windows behind the tiles. Turn it off to leave their sizing to the apps.
3. For a custom arrangement, start from any preset or **Custom**. Select a zone and use **Split right** or **Split below**. Drag dividers or focus them and press arrow keys. The undo button reverses the last change in this editing session.
4. Give the layout a name. **New layout** copies the current arrangement so you can save alternatives. Choose the active one from the menu and save the workspace. **Off** keeps your saved layouts and restores normal launching. Each workspace holds up to 16 layouts of up to 12 zones.

Orbit uses the primary display's work area. Each tiled site gets its own browser window. Unassigned sites with the same explicit Chrome profile still open together between delays. For reliable placement, select a Chrome profile or use a supported default browser (Chrome, Edge, Brave, Vivaldi or Firefox). Orbit can launch the next app while Windows arranges an earlier one. Requests for the same executable or Store app wait for the preceding placement to prevent window mix-ups. Your configured delays still apply.

**Greyed-out options** still launch normally when enabled. Orbit skips known launchers, fixed-size windows and installed browser shortcuts when assigning zones or maximizing other windows. To tile an installed web app such as YouTube, add its website with the desired Chrome profile. Files, folders, disabled items and apps skipped by duplicate prevention are never arranged.

**Recheck** clears placement history for the workspace's apps on this PC and inspects open windows again. Orbit also checks apps as they start, so it can learn about minimum sizes and windows it cannot identify in advance. Try a larger zone when prompted. Two consecutive missed or blocked placements disable that app for layouts. A previous 1.3.0 placement failure can also disable an app when its name identifies a single target. Check **Settings → Activity** for details. Saved layouts keep their assignments and skip incompatible placements at launch.

## Chrome profiles for websites

Orbit groups untiled websites by Chrome profile when a workspace launches. With one Coding site and three Personal sites, Chrome receives two requests. The three Personal URLs travel together in their saved order. Each group launches at the first matching site. An explicit delay starts a new group so a later site never bypasses a wait. Sites set to Default browser and installed app shortcuts launch individually.

1. Right-click a workspace and select **Edit workspace**, or press **Ctrl + N**.
2. Select **Website**, enter the address, and choose a **Chrome profile** by its display name. The folder beside each name helps distinguish similar profiles.
3. Select **Add website**. Repeat for other sites, then save the workspace.

For example, choose your coding profile for LeetCode and GeeksforGeeks, then your personal profile for WhatsApp Web. To change a saved website, click its name in the launch sequence, edit the address or profile and select **Save changes**. Choose **Default browser** to use Windows’ regular browser selection.

Orbit reads profile names from the standard Google Chrome installation on the current Windows account. Use the refresh button beside the picker after adding or renaming profiles in Chrome. Orbit stores a profile folder ID per website. If a profile is missing, Orbit reports that item and continues the sequence. When importing a workspace on another PC, check each assignment because Chrome folder IDs are local to that PC.

## Windows integration

- Orbit indexes Start Menu and desktop shortcuts for the current user and shared locations. It also discovers supported packaged applications and caches icons locally.
- The system tray menu provides quick launch, creation, settings, restart, and quit. Closing the launcher hides it by default.
- On first launch of the installed app, Orbit enables startup at sign-in with the launcher hidden. Both settings are configurable. Development runs and isolated test profiles leave the sign-in registration alone.
- **Settings → Activity** contains per-launch success counts, skipped items, and individual errors. A missing application does not interrupt the remaining sequence.
- Workspaces and preferences live in `%APPDATA%\Orbit\orbit.json`. The application index is stored alongside it. Orbit uses no account, telemetry service, or external backend.
- **Settings → Data** exports and imports versioned JSON workspace definitions. Imports append copies and present a review of paths and arguments. Imported schedules and hotkeys start cleared. Exported paths refer to files on the originating computer.

## Develop and build

Use Windows x64, Node.js 22.12 or newer, and npm. The Windows build compiles the window helper with the .NET Framework 4.x C# compiler under Microsoft.NET/Framework64. The lockfile pins dependencies. The first installation needs internet access for npm dependencies and the matching Electron runtime. The first distribution build may download Windows installer tools.

```powershell
npm ci
npm run dev
```

The development command starts Vite on the loopback interface and opens Electron. Quit from Orbit’s tray to exit the development session.

```powershell
npm run build
npm test
npm run test:desktop
npm run test:profiles
npm run test:layouts
npm run dist
```

- `build` type-checks the renderer and produces the Vite production assets in `dist`. Electron loads its main and preload files directly.
- `test` runs Node’s model and data validation tests.
- `test:desktop` runs Playwright against the production renderer in an isolated Electron profile. An available desktop session and an available default global hotkey are required. The test opens Orbit, indexes local applications, and launches Node to write a temporary verification file. Screenshots are saved under `test-results`.
- `node scripts/smoke.mjs --dev` runs the same desktop checks with Vite serving the renderer.
- `test:profiles` checks profile selection, editing, missing profiles, and same-URL search results. It uses a temporary Chrome data directory and a local test page to verify profile and window assignments with and without a layout.
- `test:layouts` checks disabled assignments and Recheck, edits and saves two layouts, launches a test desktop app and isolated Chrome windows, and checks window positions and maximization. With a packaged build it also tests a live fixed-size window.
- `dist` rebuilds the renderer and creates the x64 NSIS installer in `release`. The complete unpacked application is also available in `release/win-unpacked`. Keep that directory together when running its executable.

To run the desktop checks against the packaged application in PowerShell:

```powershell
$env:ORBIT_TEST_EXE = (Resolve-Path 'release/win-unpacked/Orbit.exe').Path
npm run test:desktop
Remove-Item Env:ORBIT_TEST_EXE
```

## Windows releases

The manual **Build Windows release draft** workflow runs tests and builds the x64 installer from main on Windows. It creates an unpublished release tagged with the version in `package.json` and attaches a SHA-256 file. Review the artifacts and add release notes before publishing. Update the website download version after the release is live.

## Product website

The [Orbit site](https://indsumit07.github.io/orbit/) is a standalone React and Vite app under `website/`. The demo uses sample data and never launches local software. The Windows download points to a versioned GitHub release.

After installing dependencies in the repository root, run `npm run site:dev` and open the local URL ending in `/orbit/`. Use `npm run site:build` for a type-checked production build in `website/dist/` and `npm run site:preview` to serve it locally. GitHub Actions deploys the site when its source changes on main.

With Google Chrome installed, run `npm run site:test` after the production build to check narrow and wide layouts, video playback, workspace previews, navigation, FAQs and download URLs.

Vercel builds from the repository root using `vercel.json` and serves only `website/dist/`. To test the root-path deployment locally, run `npm run site:build -- --mode vercel` followed by `npm run site:test -- --vercel`. The default build keeps the GitHub Pages path `/orbit/`.

The demo video uses footage of Orbit 1.2 on Windows. The site serves Inter locally under the [SIL Open Font License](website/public/fonts/LICENSE.txt).

## Project layout

| Directory | Contents |
| --- | --- |
| `src/` | React and TypeScript launcher, editor, app picker, preferences, visual components, and Zustand store |
| `electron/main.mjs` | Window lifecycle, validated IPC, launch orchestration, scheduling, and data transfer |
| `electron/Layout.cs`, `electron/placement.mjs`, `electron/layout-support.mjs` | Window detection, concurrent placement and local compatibility checks |
| `electron/preload.cjs` | Sandboxed renderer bridge with individually exposed operations |
| `electron/windows.mjs`, `electron/*.ps1` | Local application discovery, icon extraction, process checks, focus mode, and native launching |
| `electron/model.mjs` | Data validation, starter workspaces, and import format |
| `electron/{storage,shortcuts,startup,tray}.mjs` | Persistence and Windows integration |
| `assets/`, `public/brands/` | Orbit application icons and offline brand artwork |
| `tests/`, `scripts/` | Model tests, desktop checks, asset generation, and development startup |

The renderer runs with context isolation, Chromium sandboxing, and Node integration disabled. The main process checks the sending frame, validates saved and imported data, restricts website protocols to HTTP(S), and launches executables with argument arrays. System helper scripts are bundled local files.

Brand artwork comes from the SVG Logos collection distributed through Iconify. The names and marks belong to their respective owners. [SVG Logos collection](https://github.com/gilbarbara/logos)
