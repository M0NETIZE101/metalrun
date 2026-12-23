#!/usr/bin/env bash
# Prepares a music track for the game: matches its loudness to the other tracks (about -19 LUFS, so it sits under the
# sound effects), fades the first / last milliseconds (no click when the loop restarts) and encodes a small MP3.
# Needs ffmpeg.
#
#   bash tools/prepare-music.sh <input.mp3> <output.mp3> [trim_seconds]
#
# trim_seconds: cut the track here. Use it for tracks that end in silence or a long fade-out, so the loop
# restarts right after the last note (find the time by listening, or with: ffmpeg -i in.mp3 -af silencedetect -f null -)
# Then add the output file to MUSIC_TRACKS in src/config.js (several tracks play one after another, one per run).
set -euo pipefail
IN="${1:?input file}"; OUT="${2:?output file}"; TRIM="${3:-}"

LUFS=$(ffmpeg -nostats -i "$IN" -af ebur128 -f null - 2>&1 | grep -E '^\s+I:' | tail -1 | awk '{print $2}')
GAIN=$(awk -v l="$LUFS" 'BEGIN { printf "%.1f", -19 - l }')
FILTERS="volume=${GAIN}dB,afade=t=in:st=0:d=0.03"
ARGS=()
if [ -n "$TRIM" ]; then
  FILTERS="$FILTERS,afade=t=out:st=$(awk -v t="$TRIM" 'BEGIN { printf "%.3f", t - 0.12 }'):d=0.12"
  ARGS=(-t "$TRIM")
fi
ffmpeg -y -v error -i "$IN" "${ARGS[@]}" -af "$FILTERS" -ar 44100 -ac 2 -c:a libmp3lame -b:a 112k "$OUT"
echo "measured ${LUFS} LUFS -> applied ${GAIN} dB -> $(du -h "$OUT" | cut -f1) written to $OUT"
