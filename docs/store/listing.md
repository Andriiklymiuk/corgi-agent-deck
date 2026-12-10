# Marketplace listing

Paste these into Maker Console. Plain text, English.

## Name

Corgi Agent Deck

## Short description

Every Claude Code session on your Mac on its own key.

## Description

Run several Claude Code sessions and you spend the day checking which one stopped to ask you something. Corgi Agent Deck puts each session on a key, so you can see it without looking for it.

A key is indigo while its session works, amber when it needs you, green when it is done and red when the account hit its limit. The bar along the bottom is how full its context window is. Press a key and that session's editor window and terminal tab come to the front. Hold it to pin the session to that key.

Six kinds of key:

- Session: one per Claude Code session. Drag as many as you want a board of; a +N key pages through the rest.
- Talk: when a session asks for permission, the key becomes Allow. Press to allow, hold to deny. Otherwise press to dictate and press again to send.
- Prompt: a line you type often (continue, run the tests, /compact). A press types it into the session in front.
- Budget: one account's usage. The five-hour window is a ring, the week is a bar, with the time it resets.
- Reviews: the pull requests that wait for you, yours that are ready to merge first. A press opens the one on the key.
- Mute: no sound, toast or push for an hour.

Requirements: macOS 12 or newer, and corgi, a free open-source command line tool that tracks the sessions (github.com/Andriiklymiuk/corgi). Install it with Homebrew, start it and turn tracking on:

brew install andriiklymiuk/homebrew-tools/corgi
corgi agent install
corgi agent track enable

The plugin sends nothing anywhere. It reads the board corgi keeps on your Mac and runs corgi commands when you press a key.

## Links

- Source and setup: https://github.com/Andriiklymiuk/corgi-agent-deck
- Support: https://github.com/Andriiklymiuk/corgi-agent-deck/issues
- corgi: https://github.com/Andriiklymiuk/corgi

## Release notes (0.9.0)

- New Reviews key: the pull requests that wait for you, with the first one named on the key. Press to open it.
- Every key has its own icon in the action list.
- The Talk key's recording text fits the key.
- Settings pages work offline.

## Note to the reviewer

The keys stay dim until corgi runs on the Mac. To see them live: run the three commands above, then `corgi agent install`, and open a Claude Code session in a terminal. No account or payment is needed. docs/media/store/demo.mp4 shows every key in use.
