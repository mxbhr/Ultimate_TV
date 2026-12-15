# iPhone ↔ Fire TV

Three building blocks, from simplest to most custom.

## 1. Remote control: Fire TV app

Install **Amazon Fire TV** from the App Store, on the same Wi-Fi as the stick.
It gives you a touch remote, a keyboard for search fields, and a list of the stick's apps to launch.

## 2. Show iPhone apps on the TV: AirPlay with AirScreen

1. On the stick, open the Appstore, search **AirScreen**, install it and open it once.
2. On the iPhone: Control Center → **Screen Mirroring** → pick the stick.
   For a video only, use the AirPlay button inside the app instead (better quality, phone stays free).

## 3. iPhone notifications on the TV (iOS 27)

Requires PiPup on the stick: `scripts/notifications.sh <fire-tv-ip>`.
Then create one automation per app you want on the TV.

1. **Shortcuts** → **Automation** → **+** → **Notification**.
2. **App**: pick the app (Messages, WhatsApp, Uber Eats, your doorbell...).
   Optional: filter on title or text.
3. **Run Immediately**, turn off **Notify When Run**, then **Next** → **New Blank Automation**.
4. Add the action **Get Contents of URL**:
   - URL: `http://<fire-tv-ip>:7979/notify`
   - Method: **POST**
   - Request Body: **JSON**, with these fields:

     | Key | Type | Value |
     | --- | --- | --- |
     | `title` | Text | the notification's **Title** (Shortcut Input variable) |
     | `message` | Text | the notification's **Body** (Shortcut Input variable) |
     | `id` | Text | the app name, e.g. `whatsapp` (a new message replaces the previous pop-up) |
     | `duration` | Number | `8` |
     | `position` | Number | `0` (top right) |
     | `backgroundColor` | Text | `#E6141820` |

5. Test it: send yourself a message. The pop-up appears on the TV within a second or two.

Optional: add **Get Contents of URL** with an image URL as `media` → `image` → `uri`
to show a picture (camera snapshot, album art...).

### Limits

- The iPhone and the stick must be on the same Wi-Fi. Away from home, the request fails silently.
- iOS does not fire the automation for every single notification. Fine for comfort, not for critical alerts.
- PiPup has no authentication: any device on your Wi-Fi can show a pop-up on the TV.
  Keep it on your home network, not on a shared or guest network.
- Reserve the stick's IP address in your router, or the automations break when it changes.

## Send notifications from a computer or a script

```bash
scripts/tv-notify.sh 192.168.1.42 "Build finished" "Ultimate_TV deployed" --id ci --position 2
```
