/**
 * Full-page moves the app starts itself (login, logout, save-and-reload)
 * should not show the refresh warning. Call allowPageLeave() immediately
 * before location.reload / replace / href.
 */
let skipRefreshWarning = false;
let resetTimer = 0;

export function allowPageLeave() {
    skipRefreshWarning = true;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
        skipRefreshWarning = false;
    }, 3000);
}

export function shouldConfirmPageLeave() {
    return !skipRefreshWarning;
}
