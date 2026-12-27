# MMM-CalDAV-Tasks

MagicMirror module for CalDAV task lists, including long-press task completion and multi-instance support.

## Screenshots

![Overview](img/screenshot.png)


## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/HeikoGr/MMM-CalDAV-Tasks
cd MMM-CalDAV-Tasks
npm ci --omit=dev
```

## Update

```bash
cd ~/MagicMirror/modules/MMM-CalDAV-Tasks
git pull
npm ci --omit=dev
```

### Switching From `master` to `main`

The default branch is now called `main`. If you installed the module before the rename, your copy
still follows `master`. It keeps getting updates for now, but the module shows a hint on the mirror
until you switch once:

```bash
cd ~/MagicMirror/modules/MMM-CalDAV-Tasks
git remote set-branches origin main
git fetch origin
git switch main
```

Restart MagicMirror afterwards.

## Configuration

```js
{
    module: "MMM-CalDAV-Tasks",
    config: {
        webDavAuth: {
            url: "<CalDAV_URL>",
            username: "<CalDAV_APP_USERNAME>",
            password: "<CalDAV_APP_PASSWORD>",
        },
        includeCalendars: [],
        // Default is 10 minutes. Task lists change on a scale of minutes and the
        // long-press toggle triggers its own refresh, so a shorter interval only
        // adds traffic.
        updateInterval: 10 * 60 * 1000,
    },
},
```

## Documentation

User-facing documentation now lives in the project wiki:

- [Wiki Home](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki)
- [Installation](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Installation)
- [Update](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Update)
- [Nextcloud Preparation](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Nextcloud-Preparation)
- [Quick Start](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Quick-Start)
- [Configuration](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Configuration)
- [CLI Debug](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/CLI-Debug)
- [Troubleshooting](https://github.com/HeikoGr/MMM-CalDAV-Tasks/wiki/Troubleshooting)

Technical and development documentation remains in `docs/`:

- [docs/README.md](docs/README.md)
- [docs/CLI-DEBUG.md](docs/CLI-DEBUG.md)
- [docs/CLI-DEBUG_DE.md](docs/CLI-DEBUG_DE.md)
- [docs/DEVCONTAINER.md](docs/DEVCONTAINER.md)