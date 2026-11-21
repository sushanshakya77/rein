# Rein

Your phone as a trackpad, keyboard and remote for your Mac. You can also watch and tap the Mac's screen, run a terminal, and press your own buttons and Shortcuts, all over your Wi-Fi.

## Requirements

- A Mac with Apple Silicon running macOS 14 or later
- iPhone with iOS 16.4 or later, or an Android phone, on the same Wi-Fi as the Mac

## Install on the Mac

1. Open **Rein.dmg** and drag **Rein** into **Applications**.
2. Open Rein from Applications. Rein isn't notarized by Apple (that needs a paid developer account), so macOS blocks the first launch.
   1. Click **Done** on the warning.
   2. Open **System Settings › Privacy & Security**, scroll down and click **Open Anyway** next to Rein.
   3. Enter your password and click **Open**.

   Alternatively, run `xattr -dr com.apple.quarantine /Applications/Rein.app` once in Terminal before opening it.
3. The Welcome window walks you through the rest:
   - **Accessibility** (required): lets Rein move the pointer, click and type.
   - **Screen Recording** (optional): powers the Screen view. If macOS offers to *Quit & Reopen* Rein, accept; the window picks up where it left off.
   - **Connect your phone**: scan the QR code with your phone's camera.
   - **Open at Login**.

Rein then lives in the menu bar as a dial icon. If it's hidden behind the notch, open Rein again from Applications or Spotlight to bring the window back.

## Set up the phone

The QR code opens a setup page on your Mac. The first time, it asks the phone to trust Rein's certificate, which lets the remote use a secure (HTTPS) connection on your network:

- **iPhone (Safari):**
  1. Download the profile.
  2. Go to **Settings › Profile Downloaded › Install**.
  3. Go to **Settings › General › About › Certificate Trust Settings** and turn it on.
- **Android:** download the certificate, then **Settings › search "CA certificate" › Install**.

The page notices when you're done and opens the remote. Then add it to your Home Screen: in Safari, **Share › Add to Home Screen**. The Home Screen app keeps its own storage, so enter the 6-digit code once more there.

Prefer a native app? The iPhone app in `app/ios` finds your Mac with Bonjour and needs no certificate. It's built with Xcode and a free Apple ID.

### About the certificate

Rein uses [mkcert](https://github.com/FiloSottile/mkcert) to create a certificate authority that exists only on your Mac. Its key is in `~/Library/Application Support/mkcert`. A phone that trusts this CA will trust any certificate made with that key, so keep the folder private. To undo it, remove the profile on the phone (**Settings › General › VPN & Device Management**).

## Using it

- **Control**: the trackpad, or switch to **Screen** to see and tap the Mac. ⌨ opens the phone keyboard with an extra-key bar.
- **Remotes**: Media, Slides, Browser.
- **Actions**: your own buttons (keys, text, links/apps, shell commands), your Mac's Shortcuts, and apps. Recent ones sit on top.
- **Assistant**: ask in plain words ("set the volume to 20", "make a button that locks the Mac"). Anything that clicks, types, quits or runs something asks you first.
- **Terminal**: a real shell on the Mac.
- **More**: Clipboard, Power, Keyboard, plus **Customize** (tabs, panels, keys, accent, density, left-handed), **Settings** and **Gestures & help**.

## AI

The Assistant needs one of these:

- **Apple Intelligence** (free): on Macs that support it with macOS 26 or later, the assistant runs on Apple's on-device model. Nothing leaves the Mac.
- **Your own API key**: Anthropic, OpenAI, Google or OpenRouter. On the Mac, click Rein in the menu bar, then **AI…**, and paste the key. Keys stay in the Mac's keychain and never reach the phone. Cloud models are smarter and can look at your screen; your messages and screenshots go to the provider you chose, and you pay them for what you use.

**Coding agents.** If you use Claude Code or Codex on the Mac, **AI…** also shows a one-line command that lets them see your screen and use Rein's controls through a local MCP server (localhost only, with a private token). In the Terminal tab, **Start Remote Control** hands a Claude Code session to the Claude app on your phone.

## Build from source

Requirements: Node 22 with pnpm, Xcode Command Line Tools, and `brew install mkcert` (its binary is copied into the app).

```sh
pnpm install
pnpm build:mac   # builds, installs to /Applications/Rein.app and opens it
pnpm build:dmg   # builds build/Rein.dmg to share
pnpm dev         # server + PWA from the terminal, without the Mac app
```

## Uninstall

1. Quit Rein from its menu.
2. Delete `/Applications/Rein.app` and `~/.rein`. API keys are in Keychain Access under `com.sushanshakya.rein.ai`.
3. Remove Rein under **System Settings › Privacy & Security › Accessibility** and **Screen & System Audio Recording**.
4. On the phone, remove the certificate profile.
