`shapes/quadstores/RemoteDataset.js` is the store of `@_linked/server` as that package publishes it, copied without a change: the wire contract records what it sends, and core cannot depend on the package, which depends on core. `../store.ts` names the version and checks the hash of the file. To take a newer version, replace the file with the one of the package, state the version and hash there, and run `npm run contract:update`.

`package.js` and `server-utils.js` stand in for what it imports beside core.
