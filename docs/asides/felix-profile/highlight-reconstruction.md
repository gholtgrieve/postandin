# Highlight reconstruction log

Use the current published full clip as the reference for cuts, framing, and
markers. Earlier edit notes can describe a different draft. The source times
below are elapsed times in the named file. Positions and radii use a reference
frame of 1280 × 720 unless specified otherwise. Circle centers are measured from
the top left of the cropped frame. Keep original and generated videos outside
the public repository.

For a 1440p refresh, export full playback from the source and compare the first
and last moving frames, every freeze frame, and the total frame count against
the published version. Reuse the published lightweight hover preview and poster
when they continue to match the edit. Record the replacement media version
when published.

The draft exports use H.264 at 30 fps with the `medium` preset, CRF 22, and
`+faststart`. Single-angle drafts are 2560 × 1440 unless a lower target is
listed. Crop rectangles below are in source pixels unless described as
fractions. The export can be larger than
the retained source crop, especially with a tight zoom or two-angle layout.
The timing notes describe the published edit and the settings used for the
draft reconstruction. A crop recovered by matching frames is approximate.

## September 19 vs. Tacoma

- Highlight: `2026-09-19-neutral-zone-primary-assist`, published reference `v1`.
- Source: `2026-09-19_vs-tacoma.mp4`, 2736 × 1536.
- Cut: 03:18.000–03:31.000, full frame. Opening pause: 53 frames at 30 fps.
- Opening circle: center approximately (458.5, 227), radius 65, stroke 8.
- Checked the opening and ending against the published clip. The draft full
  export is 2560 × 1440, 443 frames at 30 fps, about 14.767 seconds.

## September 27 vs. Utah

- Highlight: `2026-09-27-utah-d-zone-breakout-sog`, published reference `v4`.
- Source: `2026-09-27_vs-utah.mp4`, 2736 × 1536.
- Cut: 47:39.000 through the last matching source frame at about 48:11.200,
  full frame. The earlier 48:16 out point belongs to a longer draft.
- Opening circle: center approximately (546.5, 276), radius 65, stroke 8.
- Second circle: center approximately (1066.5, 194), radius 65, stroke 8.
  Its source frame is about 47:57.233. The visible pause begins at about
  00:20.000 on the playback clock.
- Reconstruction uses 53 opening and 38 secondary pause frames at 30 fps.
  The input trim is 32.234 seconds. The 2560 × 1440 draft matches the
  published 1058-frame count and was checked against both pauses and the end.

## October 18 vs. Sno-King

- Highlight: `2026-10-18-goal-from-the-slot`, published reference `v5`.
- Primary: `2026-10-18_vs-sno-king.mp4`, formerly
  `vs Sno-King 101826.mp4`, 2736 × 1536. Saved edit starts at 01:12:29 and
  ends at 01:12:38. Matched primary crop: 1514 × 852 at offset (588, 332).
- Secondary: `2026-10-18_vs-sno-king_behind-net.mp4`, formerly
  `GX124606.MP4`. Verified 3840 × 2160. The saved sync point at 02:09.638
  matches the lower panel’s opening frame. The draft uses a lower crop of
  3046 × 1714 at source offset (596, 154).
- The published split is two stacked 16:9 panels, 1280 × 720 each, with
  primary audio and a two-second opening freeze. The circle is on the top
  panel only, centered approximately at (1048, 270), radius 50.
- The 2560 × 2880 export keeps the two-panel layout. The primary panel
  is upscaled from its crop, while the GoPro panel is downscaled. The
  published audio is copied. The 330-frame video lasts 11.000 seconds,
  and the audio brings the container duration to 11.007 seconds. Both
  panels were compared at five points from the opening freeze to the end
  of the cut.

## October 24 vs. Tacoma

- Power-play goal: `2026-10-24-power-play-goal-from-the-point`. The saved
  wide-angle excerpt retains all six seconds at 3840 × 1536. Frame matching
  recovered a crop of 1444 × 812 at source offset (2392, 338). The tight crop
  limits native detail in the 1080p export.
  Opening circle: center approximately (923, 522.5), radius 86, stroke 8.
  Rebuilt from the six-second excerpt with a two-second opening pause and
  the published audio. Use a 1920 × 1080 release candidate for this game.
  It matches the published 240-frame runtime.
- Tipped-shot assist: `2026-10-24-primary-assist-on-tipped-point-shot`. The
  source starts near 00:27 in its download. The saved four-second excerpt
  matches the angle and is 1920 × 1080 before cropping. The published
  opening circle is approximately (587, 338), radius 72, stroke 8. The
  published clip has 180 video frames and about 6.020 seconds of playback.
  The owner confirmed that 1080p is the highest available source resolution
  for this angle. Retain the published assist edit.
- The exact vendor filenames are in `Tacoma-source-notes.md` alongside the
  private review exports. The team file is also 1920 × 1080.

## October 31 vs. Tri-Cities

- Highlight: `2026-10-31-stickhandling-to-centering-pass`, published reference
  `v1`.
- Source: `GX024610.MP4`, the 3840 × 2160 behind-the-net GoPro recording
  at 60000/1001 fps. Cut: 352.617–365.384 seconds, full frame. The last
  matching source frame is at approximately 365.363 seconds.
- Opening pause: 53 frames at 30 fps. Circle center (450, 170), radius
  0.07 of frame height, and stroke width 8 at the reference size.
- The 2560 × 1440 export matches all 436 reference frames in order,
  including the opening pause, marker removal, and last frame. Runtime
  is 14.533 seconds. The original published audio stream is copied.

## November 1 vs. Spokane

The shot-block clip was removed from the highlights library and sitemap, and
its watch page was retired. The reconstruction notes below preserve the edit.

- Highlight: `2026-11-01-high-slot-shot-block`. The original `v1` edit
  served as the reconstruction reference for the `v2` full clip.
- Source: `2026-11-01_vs-spokane.mp4`, formerly `vs Spokane 110126.mp4`.
- Cut: 20:35.000–20:39.000. Crop fractions `x = 0.20, y = 0.16,
  width = 0.60, height = 0.60`. Opening circle center is `(0.458, 0.29)`
  of the cropped width and height, with radius 0.07 of the cropped height.
- The source is 2736 × 1536. The 2560 × 1440 draft matches the approved
  173-frame runtime (about 5.767 seconds), with the first, last, and
  intermediate frames checked against the published edit.

## December 5 vs. New Mexico

- Highlight: `2026-12-05-defensive-shift` (“Angles and Finishes”).
- Source: `2026-12-05_vs-new-mexico.mp4`, 3840 × 2160. The published
  `v1` edit covers 33:59–34:30 and runs 34 seconds with two marker pauses.
- The `v2` full clip preserves playback through 00:28, including the opening
  circle and the second circle at 00:23. At 00:28 it rejoins the source at
  34:24 and plays through 34:32 for 36 seconds total.
- Tail reframing starts at playback 00:28.3 and eases to its final position
  at 00:32.5. The source crop moves from 3456 × 1944 at (192, 144) to
  2560 × 1440 at (0, 320), keeping the near-left corner and goal in view.
  The glass and post briefly obscure the play in the source recording.
- The tail uses the approved audio through 00:33.85 and a 50 ms crossfade to
  source audio beginning at 34:29.8. The `v2` release includes a silent
  640 × 360 hover preview with the same 36-second cut and uses the existing
  `v1` poster, which matches the opening frame.

## December 17, 2026 media release

The drafts are in the private `postandin/media/felix-clips/1440p-review`
folder. The filename normally matches the clip ID plus `.mp4`. Use the
`-1080p.mp4` draft for the October 24 power-play goal and keep its public
filename identical to the prior version.

| Highlight | Full playback | Published media version |
| --- | --- | --- |
| September 19 Tacoma neutral-zone assist | 2560 × 1440 | `v2` |
| September 27 Utah breakout | 2560 × 1440 | `v5` |
| October 18 Sno-King goal | 2560 × 2880 | `v6` |
| October 24 Tacoma power-play goal | 1920 × 1080 | `v2` |
| October 31 Tri-Cities centering pass | 2560 × 1440 | `v2` |
| November 1 Spokane shot block | 2560 × 1440 | `v2` |

For future refreshes:

1. After approval, check that the candidate keys are unused and upload only
   the full playback MP4s. Keep the existing poster, hover preview, and watch
   poster URLs.
2. Confirm that each public object matches the local MP4 by hash. Check
   `Content-Type: video/mp4`, immutable caching, and an HTTP 206 byte-range
   response for each URL.
3. Update the manifest and watch-page metadata with the actual publication
   times for the new full clip URLs. Record the released versions in this
   log and run the profile tests and diff checks again before deploying.
4. After deployment, verify the live watch pages reference the released full
   clips. To roll back, revert the site's media URL and date changes. The
   former full clips are still at their original versioned URLs.
