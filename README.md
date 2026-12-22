# HomeTube

![HomeTube](resources/svg/logo.svg)

English | [日本語](README.ja.md)

HomeTube is a webapp which provides YouTube-ish UI and features for your videos in your local storage and local network. Even though it's a "webapp", no one prepared it for you because it loads your local files. You should run your own instance on your machine.

## Install

**CAUTION:** HomeTube is still pretty early beta versoin. It's not recommended to try if you don't understand what this introduction explains exactly.

### Requirements

-   `ffmpeg` v4 or later
    -   Install FFmpeg on the server with `libx264` support for MP4 conversion. We tested FFmpeg 9.1.
-   Node.js 26 or later. Node.js 26 LTS is recommended.

### List of commands you may want to run on your Mac

Followings are _examples_ of commands on Mac. You should consider which ones you actually need to run and even you should consider any options to add.
Currently HomeTube is tested on Mac and Linux. It doesn't work on Windows certainly. (Supporting Windows is on the TODO list)

```
$ brew install ffmpeg
$ brew install nvm
$ nvm install 26
$ nvm use 26
$ npm -g install @otchy/home-tube
$ home-tube
```

(Assuming Linux users can understand what to do by above 😉)

## Development

Use fictional paths, folder names and file names in examples, tests and snapshots. Before pushing to this public repository, check every outgoing commit for local data, including usernames, machine names and private network addresses. Keep local configuration, logs and credentials out of Git. See [the sample folder tree](sample-tree-data.json) for an example.

### Initial setup

Development uses Node.js 26.15.1, npm 12.2.3 and TypeScript 6.0.3. Run these commands from the repository root. `nvm install` reads `.nvmrc`. During `npm ci`, npm installs TypeScript from the lockfile and runs `prepare` to build the web app and server.

```
$ nvm install
$ npm install --global npm@12.2.3
$ npm ci
$ git config --local core.hooksPath .githooks
```

### Checks and local development

```
$ npm run lint
$ npm run typecheck
$ npm test -- --runInBand
$ npm run build
```

Run `npm start` after the build to start HomeTube on port 8080 with its bundled API dependency on port 8210. For frontend development, start HomeTube API separately on port 8210 and run `npm run dev` on port 8080. Rebuild before switching back to `npm start`.

After changing translation keys, run `npm run i18next` and review both catalogs in `src/locales`.
