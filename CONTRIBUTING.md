# Contributing

1. Inspect existing modules before modifying architecture or state contracts.
2. Keep dependencies lightweight and avoid loading heavy language runtimes on initial page render.
3. Never claim a language supports execution unless a real sandboxed runtime is wired and tested.
4. Run all verification checks before submitting changes:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
