# @adamhl8/pi-footer

A footer for [Pi](https://pi.dev) that wraps onto more lines when it runs out of room, so nothing gets hidden. It replaces Pi's own footer.

```sh
pi install npm:@adamhl8/pi-footer
```

## What it shows

- The model and its thinking level
- The git branch
- How full the context is. When Pi compacts on its own, the bar fills up at the point where that happens, not at the end of the model's context window. It changes color at 50% and again at 80%.
- The cost of the session
- Whatever other extensions show in the footer

## Other extensions

It changes how a few of them look:

- [`@narumitw/pi-github-pr`](https://www.npmjs.com/package/@narumitw/pi-github-pr): colors the pull request's checks and reviews.
- [`pi-plan-limits`](https://www.npmjs.com/package/pi-plan-limits): swaps the reset symbol for a [Nerd Font](https://www.nerdfonts.com) icon, so your terminal needs one of those fonts. It also hides today's tokens and cost, which `/usage` shows too.

## Credits

Based on [`pi-context-bar`](https://github.com/Pringled/pi-extensions/tree/main/packages/pi-context-bar) by Thomas van Dongen, which keeps the footer on one line.

## License

[MIT](LICENSE)
