/**
 * The first-visit welcome of /admin opens by itself on a fresh device. Tests about anything else
 * start as a returning user: every guide key reads as already seen, whatever the account id.
 */
export const guideSeen = (context) =>
  context.addInitScript(() => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      const value = read.call(this, key);
      return value === null && String(key).startsWith('ezaati:tour:')
        ? '{"status":"done","at":1}'
        : value;
    };
  });
