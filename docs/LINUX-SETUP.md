# Linux setup (Debian + GNOME)

1. Install Node.js 22 or newer (24 is what CI uses). Debian 12 and 13 package older versions, so use nodejs.org, NodeSource or nvm.
2. Install the PowerPoint tools and fonts (Carlito and Caladea stand in for Calibri and Cambria, Noto covers Arabic):

       sudo apt install libreoffice-impress poppler-utils python3 xdg-utils fonts-noto-core fonts-crosextra-carlito fonts-crosextra-caladea

3. In Files, right-click `Start-Linux.sh` and choose **Run as a Program**, or run `./Start-Linux.sh` in a terminal. Keep the window open.
4. Phones and TVs on the same network open the `Phone:` address it prints. If you use a firewall: `sudo ufw allow 8080/tcp`. If the wrong address is picked, start with `LAN_IP=192.168.x.x ./Start-Linux.sh`.

Slides become still images, as on Windows. Fonts that are not installed are substituted, so copy any special school fonts to `~/.local/share/fonts`.

## TV player

On a Linux machine: `cd desktop && npm ci && npm run dist:linux`. This makes two packages in `desktop/release/`:

- `...-amd64.deb` for normal Intel/AMD PCs
- `...-arm64.deb` for ARM computers

Install the right one with `sudo apt install ./EzaatiPlayer-linux-1.0.0-amd64.deb`. The player adds itself to GNOME autostart on first run. For other distributions, `npm run dist:appimage` makes an AppImage, which needs FUSE 2.
