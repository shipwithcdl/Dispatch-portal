# Flash drive helper

Small program for Denis's laptop. It saves files from the portal (rate cons, BOLs, paystubs, RTS reports)
into `D:\Safety and Compliance\...`. It never deletes anything.

1. Install Node.js (LTS) from nodejs.org.
2. Copy this `helper` folder to the laptop, e.g. `C:\DispatchHelper`.
3. Create `helper.config.json` next to the script:
   ```json
   { "portalUrl": "https://YOUR-PORTAL-ADDRESS", "token": "HELPER_TOKEN value" }
   ```
4. Test: open Command Prompt in the folder and run `node flash-drive-helper.mjs`.
5. Start with Windows: Task Scheduler > Create Task > Trigger "At log on" > Action "Start a program":
   `node` with argument `C:\DispatchHelper\flash-drive-helper.mjs`.

If the flash drive is unplugged, files wait in the portal and are saved the next time it is plugged in.
