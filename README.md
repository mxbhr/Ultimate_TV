# Ultimate_TV

Tools to clean up, customize and extend an Amazon Fire TV Stick running Fire OS (Android-based).
Tested target: Fire TV Stick HD (2024), Fire OS 7. Vega OS devices are not supported.

## 1. Debloat over ADB

Disables Amazon telemetry, ads and unused preinstalled apps. No root needed.
Packages are disabled for user 0, never uninstalled, so everything can be undone.

### Enable ADB on the stick

1. Settings → My Fire TV → About: press OK on the device name 7 times.
2. My Fire TV → Developer options → turn on **ADB debugging**.
3. My Fire TV → About → Network: note the IP address.

### Run

```bash
# Preview only, nothing changes
scripts/debloat.sh 192.168.1.42

# Apply, then reboot
scripts/debloat.sh 192.168.1.42 --apply
adb -s 192.168.1.42:5555 reboot
```

Add optional lists after the IP:

| List | What it disables | Who should use it |
| --- | --- | --- |
| `telemetry-ads.txt` (default) | Advertising ID, sponsored content, shopping overlays, content recognition, metrics and loggers | Everyone |
| `amazon-apps.txt` | Freevee, IMDb, Music, Silk, Kids, GameHub, tutorials | If you don't use these apps |
| `alexa.txt` | Alexa media, alerts, skills and audio hooks | Only if you never use the voice button |

```bash
scripts/debloat.sh 192.168.1.42 --apply telemetry-ads.txt amazon-apps.txt
```

Each run saves the device state in `backups/<date>/` before changing anything.

### Undo

```bash
scripts/restore.sh 192.168.1.42 backups/<date>/disabled-by-firetv-kit.txt
```

### Limits

- Fire OS protects some packages (the home screen, a few metrics services). They are reported as `protected` and left alone, so some home screen ads remain.
- Fire OS updates can re-enable packages. Run the script again after an update.
- Amazon Photos and the Amazon screensaver are kept, so the photo screensaver keeps working.

## 2. Custom home screen (Projectivy Launcher)

Replaces Amazon's ad-filled home screen with [Projectivy Launcher](https://github.com/spocky/miproja1):
custom rows, wallpapers, no ads. Amazon's launcher stays installed because it also hosts Settings.

```bash
scripts/launcher.sh 192.168.1.42          # download, install, hook the Home button
scripts/launcher.sh 192.168.1.42 --check  # show the current state
scripts/launcher.sh 192.168.1.42 --undo   # back to Amazon's home screen
```

One step can't be scripted: in Projectivy, long-press OK → Settings → General →
turn on **Override current launcher**.

Then unplug the stick for 30 seconds and plug it back in to check the setup survives a cold boot.

- **Stuck?** Long-press Home on the remote, or run `--undo`.
- **After a Fire OS update**, Amazon may reset the Home hook. Run the script again (the app stays installed).
- Pin another version with `PROJECTIVY_VERSION=4.xx scripts/launcher.sh <ip>`.

## 3. iPhone integration and TV notifications

- Control the TV, mirror iPhone apps with AirPlay, and show iPhone notifications on the TV: see [docs/iphone.md](docs/iphone.md).
- Notifications rely on [PiPup](https://github.com/mhoogenbosch/PiPup), a small app that shows pop-ups sent over Wi-Fi.

```bash
scripts/notifications.sh 192.168.1.42          # install PiPup, grant permissions, send a test pop-up
scripts/tv-notify.sh 192.168.1.42 "Title" "Message" --id demo
```

## 4. TV dashboard

A full-screen dashboard for the TV, also usable as the screensaver: clock, weather, calendar,
live tram departures (CTS Strasbourg) and a photo slideshow.

![Dashboard](docs/dashboard.jpg)

- **Weather**: [Open-Meteo](https://open-meteo.com), no account needed.
- **Calendar**: any iCalendar link (iCloud public calendar, Google "secret address in iCal format"...).
- **Trams and buses**: CTS SIRI-lite API. Ask CTS for a free token (open-data@cts-strasbourg.fr).
- **Photos**: pictures pushed to the stick, browsed with left / right on the remote.

The app is a WebView around `dashboard/web`. GitHub Actions builds the APK on every push
and publishes it as the `dashboard-latest` release.

```bash
scripts/dashboard.sh 192.168.1.42                                  # install or update
cp dashboard/config.example.json dashboard/config.json             # then edit it
scripts/dashboard.sh 192.168.1.42 --config dashboard/config.json   # send the settings
scripts/dashboard.sh 192.168.1.42 --photos ~/Pictures/TV           # send photos
scripts/dashboard.sh 192.168.1.42 --screensaver                    # use it as screensaver
scripts/dashboard.sh 192.168.1.42 --restore-screensaver            # undo
```

Your settings (calendar links, CTS token) stay on your computer and the stick:
`dashboard/config.json` is ignored by git.

Preview in a browser, in demo mode:

```bash
cd dashboard/web && python3 -m http.server 8000   # then open http://localhost:8000
```
