/** Stands in for `@_linked/server-utils/utils/Server`: the cases give a store its url, and only a store without one calls this. */
export const Server = {
  call() {
    throw new Error('A store without a url calls the backend of its own app, which the wire contract does not have.');
  },
};
