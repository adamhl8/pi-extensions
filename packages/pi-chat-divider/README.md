# pi-chat-divider

A line between the chat and the input in [Pi](https://pi.dev). It uses your theme's accent color, and fades into the terminal's background at both ends.

```sh
pi install npm:pi-chat-divider
```

## Keep the line on top

Pi shows the widgets above the input in the order their extensions load. To keep the line above all of them, put this package first under `packages` in `~/.pi/agent/settings.json`:

```json
{
  "packages": ["npm:pi-chat-divider", "npm:some-other-package"]
}
```

Extensions in `~/.pi/agent/extensions` always load before packages, so their widgets still show above the line.

In a terminal that doesn't tell Pi its background color, the line is one plain color.

## License

[MIT](LICENSE)
