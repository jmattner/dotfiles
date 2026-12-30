hl.on("hyprland.start", function()
    hl.exec_cmd("dbus-update-activation-environment --systemd WAYLAND_DISPLAY XDG_CURRENT_DESKTOP")
    hl.exec_cmd("nm-applet")
    hl.exec_cmd("cd ~/.config/waybar && sass style.scss style.css --no-source-map && waybar")
    hl.exec_cmd("hypridle")
    hl.exec_cmd("hyprpaper")
    hl.exec_cmd("aa-notify -p -s 1 --vansafe") -- apparmor notifications
end)
