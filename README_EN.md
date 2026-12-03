![The tree after dark](public/cover.jpg)

# Hang the Year on the Tree · 把今年挂在树上

Choose a photograph you almost forgot you took. Give it a frame, hang it on a branch, and write down what was happening just outside the picture. When the room goes dark, touch the star. For a little while, the whole year lights up again.

[中文](README.md) · [Watch the tree in motion](screenshots/winter.mp4) · [Privacy](PRIVACY.md)

## A walk around the tree

The 2026 Christmas edition opens with four winter postcards already on the branches. Choose **欣赏示例圣诞树** to step into the sample scene. Drag to turn the tree, scroll or pinch to lean closer, then pick up a photograph and turn through the collection.

| Morning | After dark | Falling snow |
| --- | --- | --- |
| ![Morning room](screenshots/day.jpg) | ![Tree lights](screenshots/night.jpg) | ![Snowfall](screenshots/snow.jpg) |

![A framed winter photograph lifted from a branch](screenshots/pendant.jpg)

## Make it yours

1. Choose **制作我的年度圣诞树**. Drop in a batch of JPEG, PNG or WebP files, or choose a folder. Your first batch takes the place of the sample postcards.
2. Open the journal (**回忆手记**). Add captions, dates, places and notes. Pick one of six frames, adjust its position or let the tree arrange the photos. Browse by month, twelve at a time.
3. Choose from thirteen ornaments, change the snowfall, or turn on the music box. Five presents hide beneath the branches. The envelope holds a letter to your future self.
4. Open the archive (**收藏与备份**, top right) to name your tree. It saves automatically in this browser. Export a JSON backup to carry the whole work to another device, or a high-resolution PNG to keep a single view. The archive also lets you clear the tree or restore the sample.
5. Play back the year in date order or in your own sequence. Use the arrow keys to move through photos, Space to pause and Escape to return. Touch the star for the closing light ceremony.

| Adding pictures | Inside the journal |
| --- | --- |
| ![Photo picker](screenshots/upload.jpg) | ![Editing uploaded landscape pictures](screenshots/journal.jpg) |

## Run your own copy

The public demo is pending release. The full experience runs locally with Node.js 22.12 or later. From the project directory, run the following commands. On macOS, double-click the .command launcher. The release ZIP includes a built copy that the launcher serves with Python 3. In a source checkout the launcher uses npm.

```sh
npm ci
npm run dev
```

Open the address printed in the terminal (port 5186 by default). Return with the same browser and address to find your tree. The scene requires WebGL 2. Sound starts after interaction.

```sh
npm run build
npm run preview
```

Preview listens on port 4186. Deploy the contents of dist to any HTTPS static host, including a subdirectory. For GitHub Pages, select GitHub Actions in Settings → Pages, then run **Publish the tree** from the Actions tab. The workflow builds the site and sets the absolute social preview image URL. On another host, set og:image in the built HTML to the final cover URL.

## Inside the room

Three.js draws the needles, ribbons, frames and glass ornaments. Two generated room backdrops carry the scene from daylight into night. Web Audio synthesizes the music box and ambient sounds. The interface uses React and TypeScript, built with Vite. Photos are re-encoded on the device and stored in IndexedDB. Anyone sharing the same browser profile can open the tree. A JSON export contains its photos and notes in full. Keep backups somewhere private.

Original project work is available under MIT. Third-party notices ship with the static build. Future work includes keyboard selection of individual ornaments, translated controls and wider testing on physical phones. Contributions are welcome. [License](LICENSE) · [Credits and asset provenance](THIRD_PARTY_NOTICES.md) · [Contribution guide](CONTRIBUTING.md) · [Test notes](docs/TESTING.md)
