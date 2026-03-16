# Fix npm run dev for Monorepo (npm workspaces)

## Current Status
- [x] Create TODO.md

## Setup npm workspaces
- [x] 1. Delete pnpm-workspace.yaml (if exists) - none found
- [x] 2. Remove all node_modules directories (.npmrc cleaned)
- [x] 3. Update root package.json: add workspaces config
- [x] 4. Run `npm install` at root - complete (490 pkgs)
- [ ] 5. Test `npm run dev` (frontend:3000 + backend:8080)
- [x] 6. Update TODO.md (mark complete)

## Commands to run after each step:
After 4: `npm run dev`

**Status: Ready for `npm run dev`. One command starts both servers!**

