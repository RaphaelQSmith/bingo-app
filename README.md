# Little Bingo

A lightweight, self-contained bingo card that runs in a browser. Edit any of the 25 squares, and the text automatically resizes to fit while keeping 15% padding around it. Your card is saved in this browser on this device.

Select **Done designing** to enter play mode. Click a square to mark it correct, then click it again to unmark it. Select **Edit card** to return to editing; this clears the play marks.

When all five squares in a row, column, or diagonal are marked correct, a fireworks **BINGO** animation appears until you select **Continue**.
The center square is always free: it counts as marked correct in play-mode win detection but keeps its neutral appearance and cannot be clicked.

Use **Save** to download all 25 tile texts as a local CSV backup. Use **Load** to import a saved file and restore the card. Loading resets play marks and returns to design mode.

The top-right counter tracks current winning lines. Completing a line adds a Bingo; unmarking a tile from a winning line subtracts one.

## Run it

Open `index.html` in a browser. No install or build step is needed.

## Start a Git repository later

Open a terminal in this folder and run:

```sh
git init
```
