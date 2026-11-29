// GRIDWORKS build version: the one place to bump it for a new build.
// The main menu and pause-menu labels (.gw-version) are filled from it, and
// scripts/build.js / build_demo.js stamp it on the exe, so the number on
// screen always matches the build. Bump it in all four versions together
// (full game X.Y.Z, demos X.Y.Z-demo, mobile repo X.Y.Z).
const GW_VERSION = '0.9.16';
document.querySelectorAll('.gw-version').forEach(el => { el.textContent = 'v' + GW_VERSION; });
