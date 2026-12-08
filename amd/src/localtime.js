// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Dates stay in the user's profile time zone, the one Moodle draws them in (Pierre, 2026-12-07: "All users, rely on
 * profile timezone"). In the student view only, where the device's clock shows another time, each row date gains
 * its zone ("BST (London)") and a globe hint giving the device's time, and a date inside a sentence gives the
 * device's time in its tooltip. Staff views are left as Moodle drew them. Without JavaScript nothing changes.
 *
 * @module     block_le_dashboard/localtime
 * @copyright  2026 Pierre Camaly de Brosses - University of Exeter, based on CoSector's my_assessment dashboard
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Pending from 'core/pending';
import Templates from 'core/templates';
import {getString, getStrings} from 'core/str';

/** The student view, the only one whose dates gain the zone and the device's time. */
const STUDENT = '[data-region="ma-view-root"][data-view="student"]';

/** The globe for each part of the world, by the device zone's first part; anything else gets fa-globe. */
const GLOBES = {
    America: 'fa-earth-americas',
    Europe: 'fa-earth-europe',
    Africa: 'fa-earth-africa',
    Asia: 'fa-earth-asia',
    Australia: 'fa-earth-oceania',
    Pacific: 'fa-earth-oceania',
};

/**
 * The browser's time zone, or null when it can't say.
 *
 * @returns {string|null}
 */
const browserZone = () => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch (e) {
        return null;
    }
};

/**
 * A time as the block's strftimedue draws it ("%d %b %Y, %H:%M"), in a time zone.
 *
 * @param {Date} date
 * @param {string} zone
 * @param {string} lang
 * @returns {string}
 */
const format = (date, zone, lang) => {
    const parts = {};
    new Intl.DateTimeFormat(lang, {
        timeZone: zone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date).forEach(part => {
        parts[part.type] = part.value;
    });
    return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute}`;
};

/**
 * A zone's short name on a date, as British English writes it ("GMT", "BST", "GMT+8"), and its city ("London").
 *
 * @param {Date} date
 * @param {string} zone
 * @returns {{abbr: string, city: string}}
 */
const zoneName = (date, zone) => {
    const part = new Intl.DateTimeFormat('en-GB', {timeZone: zone, timeZoneName: 'short'})
        .formatToParts(date).find(p => p.type === 'timeZoneName');
    return {abbr: part ? part.value : zone, city: zone.split('/').pop().replace(/_/g, ' ')};
};

/**
 * Notes the device's time on the student view's dates, where its clock differs from the profile zone's.
 *
 * @param {HTMLElement} root The dashboard, holding data-timezone (the profile zone Moodle drew dates in).
 */
export const localise = async(root) => {
    const local = browserZone();
    const moodle = root.dataset.timezone;
    if (!local || !moodle || local === moodle) {
        return;
    }
    const views = root.querySelectorAll(STUDENT);
    if (!views.length) {
        return;
    }
    const pending = new Pending('block_le_dashboard/localtime');
    try {
        await Promise.all([...views].flatMap(view => [dates(view, local, moodle), intext(view, local, moodle)]));
    } finally {
        pending.resolve();
    }
};

/**
 * The time elements under a root whose clock time differs on the device, with the device's time.
 *
 * @param {HTMLElement} root
 * @param {string} selector
 * @param {string} local The device's zone.
 * @param {string} moodle The profile zone.
 * @returns {Array} {time, date, ours}
 */
const differing = (root, selector, local, moodle) => {
    const lang = document.documentElement.lang || undefined;
    const found = [];
    root.querySelectorAll(selector).forEach(time => {
        const date = new Date(time.getAttribute('datetime'));
        if (isNaN(date.getTime())) {
            return;
        }
        try {
            const ours = format(date, local, lang);
            if (ours !== format(date, moodle, lang)) {
                found.push({time, date, ours});
            }
        } catch (e) {
            // A zone this browser doesn't know.
        }
    });
    return found;
};

/**
 * Dates inside sentences (a Mitigate reason, "Updated ..."): profile time, with the device's in their title.
 *
 * @param {HTMLElement} root
 * @param {string} local The device's zone.
 * @param {string} moodle The profile zone.
 */
const intext = async(root, local, moodle) => {
    const found = differing(root, 'time[data-intext][datetime]:not([data-localised])', local, moodle);
    if (!found.length) {
        return;
    }
    const titles = await getStrings(found.map(({ours}) => ({
        key: 'tz_device', component: 'block_le_dashboard', param: {zone: local, time: ours},
    })));
    found.forEach(({time}, i) => {
        time.dataset.localised = '1';
        time.title = titles[i];
    });
};

/**
 * The row dates: profile time, followed by the zone's name and a globe hint giving the device's time.
 *
 * @param {HTMLElement} root
 * @param {string} local The device's zone.
 * @param {string} moodle The profile zone.
 */
const dates = async(root, local, moodle) => {
    const found = differing(root, '[data-date] > time[datetime]:not([data-localised])', local, moodle);
    if (!found.length) {
        return;
    }
    const title = await getString('tz_hint', 'block_le_dashboard', local);
    const labels = await getStrings(found.map(({date}) => ({
        key: 'tz_label', component: 'block_le_dashboard', param: zoneName(date, moodle),
    })));
    const notes = await getStrings(found.map(({ours}) => ({
        key: 'tz_device', component: 'block_le_dashboard', param: {zone: local, time: ours},
    })));
    const icon = GLOBES[local.split('/')[0]] || 'fa-globe';
    await Promise.all(found.map(async({time}, i) => {
        const key = time.parentNode.dataset.date;
        const row = time.closest('[data-region="ma-row"]');
        const {html} = await Templates.renderForPromise('block_le_dashboard/hint', {
            id: `${row ? row.id : root.id}-tz-${key}`,
            key: 'timezone',
            icon,
            tone: 'grey',
            glyph: true,
            title,
            text: notes[i],
        });
        const label = document.createElement('span');
        label.className = 'ma-tz-label';
        label.dataset.region = 'ma-tz-label';
        label.textContent = labels[i];
        time.dataset.localised = '1';
        time.after(' ', label);
        label.insertAdjacentHTML('afterend', html);
    }));
};
