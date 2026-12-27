import { statSync } from 'node:fs'
const assets = {
  "public/images/club-1.webp": 368640,
  "public/images/club-2.webp": 495616,
  "public/images/gallery/champions.webp": 224256,
  "public/images/gallery/ground-opening.webp": 657408,
  "public/images/gallery/youth-1.webp": 335872,
  "public/images/stats/ecc-batting.webp": 344064,
  "public/images/stats/ecc-bowling.webp": 229376,
  "public/images/stats/ecc-catching.webp": 162816,
  "public/images/youth/beyond-the-boundary.webp": 432128,
  "public/images/youth/meeting-players.webp": 327680
}
let failed = false
for (const [file, limit] of Object.entries(assets)) {
  const bytes = statSync(file).size
  console.log(`${file}: ${Math.ceil(bytes / 1024)} KiB / ${limit / 1024} KiB`)
  if (bytes > limit) failed = true
}
if (failed) process.exitCode = 1
