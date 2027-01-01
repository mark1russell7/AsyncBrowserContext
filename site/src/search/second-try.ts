/** A time longer than the second for which `memoizePromise` of the site kit keeps a rejection, in milliseconds. */
const SECOND_TRY_MS = 1100;

/**
 * This function starts `load`. After a failure, it waits until the promise store has dropped the rejection, and then it
 * starts `load` one more time. The first failure can be older than the call: for example, the pointer on a button
 * starts a load before the click.
 */
export async function loadWithSecondTry<T>(load : () => Promise<T>) : Promise<T> {
    try {
        return await load();
    } catch {
        await new Promise<void>((resolve) => { setTimeout(resolve, SECOND_TRY_MS); });
        return load();
    }
}
